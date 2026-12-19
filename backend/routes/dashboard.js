const router=require('express').Router();
const Website=require('../models/Website');
const IncidentEvent=require('../models/IncidentEvent');
const auth=require('../middleware/auth');
const { view }=require('./websites');
router.get('/stats',auth,async(req,res,next)=>{
    try{
        const sites=await Website.find({userId:req.user._id}).sort({createdAt:-1});
        const websites=await Promise.all(sites.map(view));
        const measured=websites.filter(site=>site.stats.uptimePercent24h!==null);
        const totals=websites.reduce((sum,site)=>({pass:sum.pass+site.observations.pass,fail:sum.fail+site.observations.fail,missing:sum.missing+site.observations.missing,eligible:sum.eligible+site.observations.eligible}),{pass:0,fail:0,missing:0,eligible:0});
        const averageUptime=measured.length?Math.round(measured.reduce((sum,site)=>sum+site.stats.uptimePercent24h,0)/measured.length*100)/100:null;
        res.json({success:true,data:{stats:{totalWebsites:websites.length,activeWebsites:websites.filter(site=>site.isActive).length,
            upWebsites:websites.filter(site=>site.lastStatus==='up').length,downWebsites:websites.filter(site=>['down','recovering'].includes(site.lastStatus)).length,
            averageUptime,recentPings:totals.pass+totals.fail,totals},recentWebsites:websites}});
    }catch(error){next(error);}
});
router.get('/activity',auth,async(req,res,next)=>{
    try{
        const events=await IncidentEvent.find({userId:req.user._id}).sort({observedAt:-1}).limit(50).populate('websiteId','name');
        res.json({success:true,data:{activity:events.map(event=>({ ...event.toObject(), status:event.kind==='opened'?'down':'up',createdAt:event.observedAt }))}});
    }catch(error){next(error);}
});
module.exports=router;
