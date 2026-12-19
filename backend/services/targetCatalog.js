const TargetApproval = require('../models/TargetApproval');
const { approvedTarget } = require('./targetPolicy');
function configuredTargets() {
    return [...new Set(String(process.env.MONITOR_TARGETS || '').split(',').map(value => {
        try { return approvedTarget(value.trim(), value.trim()).href; }
        catch { return null; }
    }).filter(Boolean))];
}
async function catalog(session=null) {
    const stored = await TargetApproval.find({enabled:true}).select('url createdAt').session(session).lean();
    const configured = configuredTargets().map(url => ({url,source:'environment'}));
    return [...configured, ...stored.filter(item=>!configured.some(entry=>entry.url===item.url)).map(item=>({url:item.url,source:'admin',id:item._id}))];
}
async function allowlist(session) { return (await catalog(session)).map(item=>item.url).join(','); }
module.exports = { configuredTargets, catalog, allowlist };
