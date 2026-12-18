const router = require('express').Router();
const Website = require('../models/Website');
const { history } = require('../services/pingService');
router.get('/status/:slug',async(req,res,next)=>{
    try{
        res.set('Cache-Control','no-store');
        if(!/^[a-f0-9]{30}$/.test(req.params.slug))return res.sendStatus(404);
        const site=await Website.findOne({publicSlug:req.params.slug});
        if(!site)return res.status(404).json({success:false,message:'Status page not found'});
        const data=await history(site);
        res.json({success:true,data:{name:site.name,state:data.state,lastObserved:site.lastScheduledAt,
            history:data.timeline.slice(-24).map(({scheduledAt,status})=>({scheduledAt,status})),
            success:data.success,coverage:data.coverage}});
    }catch(error){next(error);}
});
module.exports=router;
