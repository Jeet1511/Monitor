const express = require('express');
const mongoose = require('mongoose');
const { randomBytes } = require('node:crypto');
const Website = require('../models/Website');
const User = require('../models/User');
const PingLog = require('../models/PingLog');
const IncidentEvent = require('../models/IncidentEvent');
const Delivery = require('../models/Delivery');
const auth = require('../middleware/auth');
const service = require('../services/pingService');
const config = require('../services/monitorConfig');
const {catalog,allowlist}=require('../services/targetCatalog');
const { PolicyError } = require('../services/targetPolicy');
const router = express.Router();
const wrap = fn => async (req, res, next) => {
    try { await fn(req, res); } catch (error) {
        if (error instanceof PolicyError || error.name === 'ValidationError' || error.code === 11000)
            return res.status(400).json({ success: false, message: error instanceof PolicyError ? error.message : 'Invalid or duplicate monitor.' });
        next(error);
    }
};
function send(res, data, code=200) { res.status(code).json({ success: true, data }); }
async function view(site) {
    const h = await service.history(site);
    const value = site.toObject ? site.toObject() : { ...site };
    delete value.headers;
    delete value.leaseToken;
    delete value.leaseUntil;
    delete value.keepAlive;
    value.stats = { ...value.stats, uptimePercent24h: h.success, avgResponseTime24h: h.median, coverage: h.coverage };
    value.lastStatus = h.state;
    value.observations = {pass:h.pass,fail:h.fail,missing:h.missing,eligible:h.eligible,timeline:h.timeline.slice(-24).map(({scheduledAt,status})=>({scheduledAt,status}))};
    return value;
}
async function owned(req, res) {
    if (!mongoose.isValidObjectId(req.params.id)) { res.status(404).json({ success:false, message:'Monitor not found' }); return null; }
    const site = await Website.findOne({ _id:req.params.id, userId:req.user._id });
    if (!site) res.status(404).json({ success:false, message:'Monitor not found' });
    return site;
}
router.get('/', auth, wrap(async (req,res)=> {
    const sites = await Website.find({ userId:req.user._id }).sort({createdAt:-1});
    send(res, { websites: await Promise.all(sites.map(view)) });
}));
router.get('/eligible-targets',auth,wrap(async(_req,res)=>send(res,{items:(await catalog()).map(item=>({url:item.url}))})));
router.post('/', auth, wrap(async (req,res)=> {
    const session = await mongoose.startSession();
    let site;
    try {
        await session.withTransaction(async () => {
            await mongoose.connection.collection('monitorBudgets').updateOne({ _id:'pilot' }, { $inc:{revision:1} }, { upsert:true, session });
            const settings = config(req.body,undefined,await allowlist(session));
            if(!await User.exists({_id:req.user._id,isActive:true}).session(session))throw new PolicyError('Account is inactive.');
            if (await Website.countDocuments({userId:req.user._id}).session(session) >= Math.min(5,req.user.limits?.maxWebsites || 5) ||
                await Website.countDocuments({isActive:true}).session(session) >= 5)
                throw new PolicyError('Pilot monitor capacity is full.');
            if (await Website.exists({userId:req.user._id,url:settings.url}).session(session)) throw new PolicyError('Monitor already exists.');
            [site] = await Website.create([{...settings,userId:req.user._id,scheduleSince:new Date()}],{session});
        });
    } finally { await session.endSession(); }
    send(res,{website:await view(site)},201);
}));
router.get('/:id/history', auth, wrap(async(req,res)=>{
    const site=await owned(req,res); if(!site)return;
    const hours={ '24h':24,'7d':168,'30d':720 }[req.query.window || '24h'];
    if(!hours) return res.status(400).json({success:false,message:'Invalid time window'});
    const history=await service.history(site,hours);
    send(res,{history,incidents:await IncidentEvent.find({websiteId:site._id,userId:req.user._id}).sort({observedAt:-1}).limit(100)});
}));
router.get('/:id', auth, wrap(async(req,res)=>{
    const site=await owned(req,res); if(!site)return;
    const history=await service.history(site);
    send(res,{website:await view(site),logs:history.logs.slice(-50).reverse(),history,
        incidents:await IncidentEvent.find({websiteId:site._id,userId:req.user._id}).sort({observedAt:-1}).limit(100)});
}));
router.put('/:id', auth, wrap(async(req,res)=>{
    const site=await owned(req,res); if(!site)return;
    if (Object.keys(req.body).length === 1 && req.body.isActive === false) {
        await Website.updateOne({_id:site._id,userId:req.user._id},{$set:{isActive:false,leaseToken:null,leaseUntil:null}});
    } else {
        const session=await mongoose.startSession();
        try {
            await session.withTransaction(async()=>{
                await mongoose.connection.collection('monitorBudgets').updateOne({_id:'pilot'},{$inc:{revision:1}},{upsert:true,session});
                if(!await User.exists({_id:req.user._id,isActive:true}).session(session))throw new PolicyError('Account is inactive.');
                const current=await Website.findOne({_id:site._id,userId:req.user._id}).session(session);
                if(!current)throw new PolicyError('Monitor no longer exists.');
                const settings=config(req.body,current,await allowlist(session));
                const reset = settings.url!==current.url || settings.monitoring.interval!==current.monitoring.interval ||
                    settings.monitoring.method!==current.monitoring.method || settings.monitoring.timeout!==current.monitoring.timeout ||
                    JSON.stringify(settings.expected.statusCodes)!==JSON.stringify(current.expected.statusCodes) ||
                    settings.expected.contentMatch!==current.expected.contentMatch || settings.isActive!==current.isActive ||
                    settings.maintenance.enabled!==current.maintenance.enabled;
                const update={...settings,leaseToken:null,leaseUntil:null};
                if(reset)Object.assign(update,{scheduleSince:new Date(),lastScheduledAt:null,observedState:'pending',failureCount:0,successCount:0,lastStatus:'pending'});
                if(settings.isActive&&!current.isActive&&await Website.countDocuments({isActive:true}).session(session)>=5)
                    throw new PolicyError('Pilot monitor capacity is full.');
                await Website.updateOne({_id:current._id,userId:req.user._id},{$set:update,...(reset?{$inc:{scheduleVersion:1}}:{})},{runValidators:true,session});
            });
        } finally { await session.endSession(); }
    }
    send(res,{website:await view(await Website.findById(site._id))});
}));
router.post('/:id/ping', auth, require('express-rate-limit').rateLimit({windowMs:60000,limit:5,keyGenerator:req=>String(req.user._id),validate:{forwardedHeader:false}}), wrap(async(req,res)=>{
    const site=await owned(req,res); if(!site)return;
    const result=await service.pingWebsite(site);
    send(res,{website:await view(site),diagnostic:result});
}));
router.post('/:id/public', auth, wrap(async(req,res)=>{
    const site=await owned(req,res); if(!site)return;
    const session=await mongoose.startSession();
    let slug=null;
    try {
        await session.withTransaction(async()=>{
            await mongoose.connection.collection('monitorBudgets').updateOne({_id:'pilot'},{$inc:{revision:1}},{upsert:true,session});
            if(!await User.exists({_id:req.user._id,isActive:true}).session(session))throw new PolicyError('Account is inactive.');
            const current=await Website.findOne({_id:site._id,userId:req.user._id}).session(session);
            if(!current)throw new PolicyError('Monitor no longer exists.');
            if(req.body.enabled===true){
                slug=current.publicSlug || randomBytes(15).toString('hex');
                await Website.updateOne({_id:current._id},{$set:{publicSlug:slug}},{session});
            }else{
                await Website.updateOne({_id:current._id},{$unset:{publicSlug:1}},{session});
            }
        });
    }finally{await session.endSession();}
    send(res,{slug});
}));
router.delete('/:id', auth, wrap(async(req,res)=>{
    const site=await owned(req,res); if(!site)return;
    const session=await mongoose.startSession();
    try{await session.withTransaction(async()=>{
        await Website.deleteOne({_id:site._id,userId:req.user._id},{session});
        await PingLog.deleteMany({websiteId:site._id},{session});
        await IncidentEvent.deleteMany({websiteId:site._id},{session}); await Delivery.deleteMany({websiteId:site._id},{session});
    });}finally{await session.endSession();}
    send(res,{deleted:true});
}));
module.exports = router;
module.exports.view = view;
