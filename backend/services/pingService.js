const mongoose = require('mongoose');
const Website = require('../models/Website');
const User=require('../models/User');
const PingLog = require('../models/PingLog');
const IncidentEvent = require('../models/IncidentEvent');
const Delivery = require('../models/Delivery');
const delivery = require('./deliver');
const Heartbeat = require('../models/WorkerHeartbeat');
const probe = require('./probe');
const { approvedTarget } = require('./targetPolicy');
const {allowlist}=require('./targetCatalog');
const { transition, summarize } = require('./metrics');
const { randomUUID } = require('node:crypto');

const MINUTE = 60000;
const intervalMs = site => Math.max(5, site.monitoring?.interval || 5) * MINUTE;
function maintenance(site, time) {
    const value = site.maintenance;
    return value?.enabled && (!value.startTime || value.startTime <= time) && (!value.endTime || value.endTime > time);
}
function currentSlot(site, now) {
    const cadence = intervalMs(site);
    const offset = (parseInt(String(site._id).slice(-4), 16) % (cadence / MINUTE)) * MINUTE;
    return new Date(Math.floor((now.getTime() - offset) / cadence) * cadence + offset);
}
async function history(site, hours = 24, now = new Date()) {
    const from = new Date(Math.max(now - hours * 3600000, new Date(site.scheduleSince || now).getTime()));
    const expiredSlot = currentSlot(site, new Date(now.getTime()-90000));
    const rows = await PingLog.find({ websiteId: site._id, scheduleVersion: site.scheduleVersion || 0,
        trigger: 'scheduled', scheduledAt: { $gte: from, $lte: now } }).sort({ scheduledAt: 1 }).lean();
    const completed = rows.at(-1)?.scheduledAt;
    const end = site.isActive && !maintenance(site,now) ? new Date(Math.max(expiredSlot, completed || 0)) : completed;
    const eligible = end && end >= from ? Math.floor((end-from)/intervalMs(site))+1 : 0;
    const summary = summarize(rows, Math.max(eligible, rows.length));
    const fresh = site.lastScheduledAt ? now - site.lastScheduledAt : Infinity;
    let approved=true;try{approvedTarget(site.url,await allowlist());}catch{approved=false;}
    const state = !site.isActive ? 'paused' : maintenance(site, now) ? 'maintenance' : !approved ? 'unknown' :
        fresh > intervalMs(site) * 2 ? (!site.lastScheduledAt && now - new Date(site.scheduleSince || now) < intervalMs(site)*2 ? 'pending' : 'unknown') :
        fresh > intervalMs(site) + 90000 ? 'delayed' : site.observedState || 'pending';
    const byTime = new Map(rows.map(row=>[row.scheduledAt.getTime(),row]));
    const timeline = end ? Array.from({length:Math.min(60,eligible)},(_,index)=>{
        const scheduledAt=new Date(end.getTime()-(Math.min(60,eligible)-1-index)*intervalMs(site));
        return byTime.get(scheduledAt.getTime()) || {scheduledAt,status:'unknown',reason:'missing'};
    }) : [];
    return { from, to: now, ...summary, state, logs: rows, timeline };
}

async function commit(site, token, slot, result) {
    const session = await mongoose.startSession();
    try {
        await session.withTransaction(async () => {
            const current = await Website.findOne({ _id: site._id, leaseToken: token, scheduleVersion: site.scheduleVersion,
                isActive: true }).session(session);
            if (!current || maintenance(current, new Date())) return;
            const adjacent = current.lastScheduledAt && slot - current.lastScheduledAt === intervalMs(current);
            const next = transition({ failures: current.failureCount, successes: current.successCount, incident: current.activeIncident },
                { ...result, scheduledAt: slot }, adjacent, current.alerting?.consecutiveFailures || 2);
            await PingLog.create([{ websiteId: site._id, scheduleVersion: site.scheduleVersion, trigger: 'scheduled',
                scheduledAt: slot, ...result }], { session });
            if (next.event) {
                await IncidentEvent.create([{ websiteId: site._id, userId: site.userId,
                    incident: next.incident || current.activeIncident, kind: next.event, observedAt: slot, reason: result.reason }], { session });
                if (current.alerting?.enabled && delivery.channel() && String(current.userId) === process.env.ALERT_OWNER_ID) {
                    await Delivery.create([{ websiteId: site._id, userId: site.userId, incident: next.incident || current.activeIncident,
                        kind: next.event, observedAt: slot }], { session });
                }
            }
            const update = { lastScheduledAt: slot, lastChecked: new Date(), lastResponseTime: result.responseTime,
                lastStatusCode: result.statusCode, observedState: next.state, failureCount: next.failures,
                successCount: next.successes, activeIncident: next.incident, leaseUntil: null, leaseToken: null,
                lastStatus: next.state === 'up' ? 'up' : ['down', 'recovering'].includes(next.state) ? 'down' : 'pending' };
            await Website.updateOne({ _id: site._id, leaseToken: token }, { $set: update }, { session });
        });
    } finally { await session.endSession(); }
}

class PingService {
    async tick({now = new Date(), observe = probe} = {}) {
        await Website.updateMany({ scheduleVersion: { $exists: false } }, { $set: { scheduleVersion: 0, scheduleSince: now } });
        const allowedTargets=await allowlist();
        const targets = allowedTargets.split(',').flatMap(value => {
            try { return [approvedTarget(value.trim(),allowedTargets).href]; } catch { return []; }
        });
        const candidates = await Website.find({ isActive: true, url: { $in: targets } }).sort({ _id: 1 }).limit(5).lean();
        const allowed = candidates.filter(site => {
            try { approvedTarget(site.url,allowedTargets); return true; } catch { return false; }
        }).slice(0, 5);
        for (const candidate of allowed) {
            if (maintenance(candidate, now) || !await User.exists({_id:candidate.userId,isActive:true})) continue;
            const slot = currentSlot(candidate, now);
            if (slot < new Date(candidate.scheduleSince || now) || now - slot > 90000 || candidate.lastScheduledAt >= slot) continue;
            const token = randomUUID();
            const site = await Website.findOneAndUpdate({
                _id: candidate._id, isActive: true,
                $and: [{ $or: [{ leaseUntil: null }, { leaseUntil: { $lt: now } }] },
                    { $or: [{ lastScheduledAt: null }, { lastScheduledAt: { $lt: slot } }] }]
            }, { $set: { leaseToken: token, leaseUntil: new Date(now.getTime() + 45000) } }, { new: true });
            if (!site) continue;
            try { await commit(site, token, slot, await observe(site,{allowlist:await allowlist()})); }
            catch (error) { console.error('Observation persistence failed', error.name, error.code || ''); }
        }
    }
    start() {
        if (this.timer) return;
        let busy = false;
        const tick = async () => {
            if (busy) return;
            busy = true;
            try {
                await Heartbeat.updateOne({_id:'scheduler'},{$set:{lastTick:new Date(),mode:process.env.MONITOR_IN_WEB==='true'?'web':'worker'}},{upsert:true});
                await this.tick(); await delivery.drain();
                await Heartbeat.updateOne({_id:'scheduler'},{$set:{lastCompleted:new Date()}});
            } catch (error) { console.error('Monitoring tick failed', error.name); }
            finally { busy = false; }
        };
        this.timer = setInterval(tick, 15000);
        tick();
    }
    stop() { clearInterval(this.timer); this.timer = null; }
    async pingWebsite(site) {
        const result = await probe(site,{allowlist:await allowlist()});
        return { ...result, success: result.status === 'up' };
    }
}
module.exports = Object.assign(new PingService(), { history, currentSlot, maintenance });
