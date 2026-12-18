const {randomUUID}=require('node:crypto');
const Delivery=require('../models/Delivery');
const Website=require('../models/Website');
function channel() {
    const url=process.env.ALERT_DISCORD_WEBHOOK;
    if(!url||!process.env.ALERT_OWNER_ID)return null;
    try{
        const value=new URL(url);
        if(value.origin!=='https://discord.com'||!/^\/api\/webhooks\/\d+\/[\w-]+$/.test(value.pathname)||value.search||value.hash||value.username||value.password)return null;
        return value;
    }catch{return null;}
}
async function sendAlert(destination, event, fetcher=fetch){
    const body={content:'Hexatrix · Monitor '+event.websiteId+' · '+(event.kind==='opened'?'Incident confirmed':'Recovery confirmed')+' at '+new Date(event.observedAt).toISOString(),allowed_mentions:{parse:[]}};
    const response=await fetcher(destination,{method:'POST',redirect:'error',signal:AbortSignal.timeout(8000),headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
    if(response.ok)return {ok:true};
    const delay=Number(response.headers.get('retry-after'));
    return {ok:false,retry:response.status===429||response.status>=500,delay:delay>0?Math.min(delay*1000,3600000):0};
}
async function drain(){
    const destination=channel();if(!destination)return;
    const now=new Date(),token=randomUUID();
    const event=await Delivery.findOneAndUpdate({userId:process.env.ALERT_OWNER_ID,nextAttemptAt:{$lte:now},
        $or:[{state:'queued'},{state:'sending',leaseUntil:{$lte:now}}]},{$set:{state:'sending',leaseUntil:new Date(now.getTime()+30000),leaseToken:token},$inc:{attempts:1}},{sort:{createdAt:1},new:true});
    if(!event)return;
    const site=await Website.findOne({_id:event.websiteId,userId:event.userId});
    let result={ok:false,retry:false};
    if(site&&site.alerting?.enabled){
        if(event.kind==='recovered'&&await Delivery.exists({websiteId:event.websiteId,incident:event.incident,kind:'opened',state:{$in:['queued','sending']}})){
            await Delivery.updateOne({_id:event._id,leaseToken:token},{$set:{state:'queued',nextAttemptAt:new Date(now.getTime()+60000),leaseUntil:null},$inc:{attempts:-1}});
            return;
        }
        try{result=await sendAlert(destination,event);}catch{result={ok:false,retry:true};}
    }
    const retry=!result.ok&&result.retry&&event.attempts<4;
    const delay=Math.max(result.delay||0,[60000,300000,1200000][event.attempts-1]||1200000);
    await Delivery.updateOne({_id:event._id,leaseToken:token},{$set:{state:result.ok?'sent':retry?'queued':'failed',
        error:result.ok?null:'Delivery unavailable',nextAttemptAt:new Date(now.getTime()+delay),leaseUntil:null,leaseToken:null}});
}
module.exports={channel,sendAlert,drain};
