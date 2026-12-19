const router = require('express').Router();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const Admin = require('../models/Admin');
const User = require('../models/User');
const Website = require('../models/Website');
const PingLog = require('../models/PingLog');
const IncidentEvent = require('../models/IncidentEvent');
const Delivery = require('../models/Delivery');
const Heartbeat = require('../models/WorkerHeartbeat');
const Audit = require('../models/AuditLog');
const TargetApproval = require('../models/TargetApproval');
const service = require('../services/pingService');
const { view } = require('./websites');
const { catalog, configuredTargets, allowlist } = require('../services/targetCatalog');
const { approvedTarget, resolveTarget, PolicyError } = require('../services/targetPolicy');

const COOKIE = 'hexAdminSession';
const cookieOptions = req => ({httpOnly:true,secure:process.env.NODE_ENV==='production'||req.get('origin')?.startsWith('https://'),
    sameSite:'strict',path:'/api/admin',maxAge:8*3600000});
const publicAdmin = admin => ({id:admin._id,name:admin.name,email:admin.email,role:admin.role,permissions:admin.getAllPermissions(),type:'admin'});
const wrap = fn => async (req,res,next) => { try { await fn(req,res,next); } catch(error) {
    if(error instanceof PolicyError || error.name==='ValidationError')return res.status(400).json({success:false,message:error instanceof PolicyError?error.message:'Invalid input'});
    next(error);
}};
const send = (res,data,code=200) => res.status(code).json({success:true,data});
const denied = (res,code=403,message='Access denied') => res.status(code).json({success:false,message});
async function audit(req,action,resourceType,resourceId,details={},session) {
    await Audit.create([{action,resourceType,resourceId,actorType:'admin',actorId:req.admin?._id,
        actorName:req.admin?.name,ipAddress:req.clientIp||'unknown',method:req.method,endpoint:req.baseUrl+req.path,
        details,status:'success'}],session?{session}:{});
}
async function transaction(fn) { const session=await mongoose.startSession();try { await session.withTransaction(()=>fn(session)); } finally { await session.endSession(); } }

router.post('/login',wrap(async(req,res)=>{
    const email=typeof req.body.email==='string'?req.body.email.trim().toLowerCase():'';
    const password=typeof req.body.password==='string'?req.body.password:'';
    if(!email||!password||password.length>256)return denied(res,401,'Invalid administrator credentials.');
    const admin=await Admin.findOne({email});
    if(!admin||!admin.isActive||!await bcrypt.compare(password,admin.password))return denied(res,401,'Invalid administrator credentials.');
    admin.lastLogin=new Date();
    await admin.save();
    req.admin=admin;
    await audit(req,'LOGIN','admin',admin._id);
    const token=jwt.sign({adminId:String(admin._id),type:'admin',version:admin.sessionVersion||0},process.env.JWT_SECRET,{expiresIn:'8h'});
    res.cookie(COOKIE,token,cookieOptions(req));send(res,{user:publicAdmin(admin)});
}));
router.use(wrap(async(req,res,next)=>{
    const token=(req.headers.cookie||'').split(';').map(value=>value.trim()).find(value=>value.startsWith(COOKIE+'='))?.slice(COOKIE.length+1);
    if(!token)return denied(res,401,'Administrator session required.');
    let decoded;
    try { decoded=jwt.verify(token,process.env.JWT_SECRET); } catch { return denied(res,401,'Administrator session expired.'); }
    if(decoded.type!=='admin'||!mongoose.isValidObjectId(decoded.adminId))return denied(res,401);
    const admin=await Admin.findById(decoded.adminId);
    if(!admin?.isActive||admin.sessionVersion!==decoded.version)return denied(res,401,'Administrator session expired.');
    req.admin=admin;next();
}));
const permission = key => (req,res,next)=> req.admin.hasPermission(key)?next():denied(res);
router.get('/me',(req,res)=>send(res,{user:publicAdmin(req.admin)}));
router.post('/logout',wrap(async(req,res)=>{
    await Admin.updateOne({_id:req.admin._id},{$inc:{sessionVersion:1}});
    await audit(req,'LOGOUT','admin',req.admin._id);
    const {maxAge,...options}=cookieOptions(req);res.clearCookie(COOKIE,options);send(res,{signedOut:true});
}));

router.get('/overview',permission('system.view'),wrap(async(req,res)=>{
    const ago=new Date(Date.now()-86400000);
    const [userCount,activeUsers,total,active,checks,events,heartbeat,delivery,latest]=await Promise.all([
        User.countDocuments(),User.countDocuments({isActive:true}),Website.countDocuments(),Website.countDocuments({isActive:true}),
        PingLog.aggregate([{$match:{trigger:'scheduled',scheduledAt:{$gte:ago}}},{$group:{_id:'$status',count:{$sum:1}}}]),
        IncidentEvent.countDocuments({kind:'opened',observedAt:{$gte:ago}}),Heartbeat.findById('scheduler').lean(),
        Delivery.aggregate([{$group:{_id:'$state',count:{$sum:1}}}]),PingLog.findOne({trigger:'scheduled'}).sort({scheduledAt:-1}).select('scheduledAt').lean()
    ]);
    const tally=Object.fromEntries(checks.map(item=>[item._id,item.count]));const outcomes=Object.fromEntries(delivery.map(item=>[item._id,item.count]));
    const byHour=await PingLog.aggregate([{$match:{trigger:'scheduled',scheduledAt:{$gte:ago}}},{$group:{_id:{$dateTrunc:{date:'$scheduledAt',unit:'hour'}},passed:{$sum:{$cond:[{$eq:['$status','up']},1,0]}},failed:{$sum:{$cond:[{$eq:['$status','down']},1,0]}}}},{$sort:{_id:1}}]);
    send(res,{users:userCount,activeUsers,monitors:total,activeMonitors:active,capacity:5,
        pass:tally.up||0,fail:tally.down||0,unknown:tally.unknown||0,incidents:events,delivery:outcomes,
        worker:{mode:heartbeat?.mode||null,lastCompleted:heartbeat?.lastCompleted||null,recent:!!heartbeat?.lastCompleted&&Date.now()-heartbeat.lastCompleted.getTime()<120000},
        lastCheck:latest?.scheduledAt||null,hours:byHour.map(({_id,passed,failed})=>({hour:_id,passed,failed}))});
}));
function queryPage(req){const page=Math.max(1,Math.min(1000,Number.parseInt(req.query.page)||1));return {page,limit:25,skip:(page-1)*25};}
const search = value => new RegExp(String(value||'').slice(0,100).replace(/[.*+?^$(){}|[\]\\]/g,'\\$&'),'i');
router.get('/users',permission('users.view'),wrap(async(req,res)=>{
    const {page,limit,skip}=queryPage(req),term=search(req.query.search);
    const filter={...(req.query.search?{$or:[{name:term},{email:term}]}:{}),...(req.query.state==='active'?{isActive:true}:req.query.state==='suspended'?{isActive:false}:{})};
    const [users,total]=await Promise.all([User.find(filter).select('name email isActive createdAt lastLogin').sort({createdAt:-1}).skip(skip).limit(limit).lean(),User.countDocuments(filter)]);
    const counts=await Website.aggregate([{$match:{userId:{$in:users.map(user=>user._id)}}},{$group:{_id:'$userId',count:{$sum:1}}}]);
    const countMap=Object.fromEntries(counts.map(item=>[String(item._id),item.count]));
    send(res,{items:users.map(user=>({...user,monitors:countMap[String(user._id)]||0})),total,page,limit});
}));
router.patch('/users/:id',permission('users.manage'),wrap(async(req,res)=>{
    if(typeof req.body.active!=='boolean'||!mongoose.isValidObjectId(req.params.id))return denied(res,400,'Invalid account state.');
    let found=false;
    await transaction(async session=>{
        await mongoose.connection.collection("monitorBudgets").updateOne({_id:"pilot"},{$inc:{revision:1}},{upsert:true,session});
        const user=await User.findById(req.params.id).session(session);
        if(!user)return;
        found=true; user.isActive=req.body.active;user.sessionVersion=(user.sessionVersion||0)+1;await user.save({session});
        if(!req.body.active)await Website.updateMany({userId:user._id},{$set:{isActive:false,leaseToken:null,leaseUntil:null},$unset:{publicSlug:1}},{session});
        await audit(req,req.body.active?'ACTIVATE_USER':'SUSPEND_USER','user',user._id,{active:req.body.active},session);
    });
    if(!found)return denied(res,404,'Account not found.');send(res,{updated:true});
}));
router.get('/monitors',permission('websites.view'),wrap(async(req,res)=>{
    const {page,limit,skip}=queryPage(req),term=search(req.query.search);
    const filter=req.query.search?{$or:[{name:term},{url:term}]}:{};
    const [sites,total]=await Promise.all([Website.find(filter).sort({createdAt:-1}).skip(skip).limit(limit).populate('userId','name').exec(),Website.countDocuments(filter)]);
    const items=await Promise.all(sites.map(async site=>{
        const item=await view(site);
        return {_id:item._id,name:item.name,url:item.url,isActive:item.isActive,lastStatus:item.lastStatus,lastScheduledAt:item.lastScheduledAt,
            stats:item.stats,owner:site.userId?.name||'Deleted account',public:!!site.publicSlug};
    }));
    send(res,{items,total,page,limit});
}));
router.patch('/monitors/:id',permission('websites.manage'),wrap(async(req,res)=>{
    if(!mongoose.isValidObjectId(req.params.id)||!['pause','unpublish'].includes(req.body.action))return denied(res,400,'Unsupported monitor action.');
    let found=false;
    await transaction(async session=>{
        const site=await Website.findById(req.params.id).session(session);if(!site)return;found=true;
        const update=req.body.action==='pause'?{$set:{isActive:false,leaseToken:null,leaseUntil:null}}:{$unset:{publicSlug:1}};
        await Website.updateOne({_id:site._id},update,{session});
        await audit(req,'UPDATE_WEBSITE','website',site._id,{action:req.body.action},session);
    });if(!found)return denied(res,404,'Monitor not found.');send(res,{updated:true});
}));
router.get('/targets',permission('settings.view'),wrap(async(_req,res)=>send(res,{items:await catalog()})));
router.post('/targets',permission('settings.manage'),wrap(async(req,res)=>{
    if(req.body.confirmed!==true)return denied(res,400,'Confirm permission to monitor this endpoint.');
    const target=approvedTarget(String(req.body.url||''),String(req.body.url||''));
    if(configuredTargets().includes(target.href))return denied(res,409,'This endpoint is already configured.');
    let timeout;
    try { await Promise.race([resolveTarget(target),new Promise((_,reject)=>{timeout=setTimeout(()=>reject(new PolicyError('DNS lookup timed out.')),5000);})]); }
    catch(error){throw error instanceof PolicyError?error:new PolicyError('The public hostname could not be resolved.');}
    finally{clearTimeout(timeout);}
    await transaction(async session=>{
        await TargetApproval.updateOne({url:target.href},{$set:{enabled:true,approvedBy:req.admin._id}},{upsert:true,session});
        await audit(req,'SYSTEM_ACTION','system',undefined,{action:'approve-target',url:target.href},session);
    });send(res,{items:await catalog()},201);
}));
router.delete('/targets/:id',permission('settings.manage'),wrap(async(req,res)=>{
    if(!mongoose.isValidObjectId(req.params.id))return denied(res,400);
    let found=false;
    await transaction(async session=>{
        await mongoose.connection.collection("monitorBudgets").updateOne({_id:"pilot"},{$inc:{revision:1}},{upsert:true,session});
        const target=await TargetApproval.findById(req.params.id).session(session);
        if(!target||!target.enabled)return;found=true;target.enabled=false;await target.save({session});
        if(!configuredTargets().includes(target.url))await Website.updateMany({url:target.url},{$set:{isActive:false,leaseToken:null,leaseUntil:null}},{session});
        await audit(req,'SYSTEM_ACTION','system',undefined,{action:'revoke-target',url:target.url},session);
    });if(!found)return denied(res,404,'Target not found.');send(res,{items:await catalog()});
}));
router.get('/audit',permission('reports.view'),wrap(async(req,res)=>{
    const {page,limit,skip}=queryPage(req);const [items,total]=await Promise.all([Audit.find().select('action timestamp actorName resourceType resourceId status').sort({timestamp:-1}).skip(skip).limit(limit).lean(),Audit.countDocuments()]);
    send(res,{items,total,page,limit});
}));
router.get('/administrators',permission('admins.view'),wrap(async(req,res)=>{
    const items=await Admin.find().select('name email role isActive lastLogin permissions').sort({createdAt:-1}).limit(100).lean();
    send(res,{items});
}));
router.use((_req,res)=>denied(res,404,'Administrative operation unavailable.'));
module.exports=router;
