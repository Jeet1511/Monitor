const test=require('node:test');
const assert=require('node:assert/strict');
const app=require('../server');
const {sendAlert}=require('../services/deliver');
test('liveness and readiness have independent outcomes without MongoDB',async()=>{
    const server=app.listen(0,'127.0.0.1');
    await new Promise(resolve=>server.once('listening',resolve));
    try{
        const base='http://127.0.0.1:'+server.address().port;
        assert.equal((await fetch(base+'/livez')).status,200);
        assert.equal((await fetch(base+'/readyz')).status,503);
        assert.equal((await fetch(base+'/api/websites')).status,503);
    }finally{await new Promise(resolve=>server.close(resolve));}
});
test('Discord delivery uses fixed safe content and bounds retries',async()=>{
    const event={websiteId:'test-monitor',kind:'opened',observedAt:new Date('2026-01-01')};
    const result=await sendAlert(new URL('https://discord.com/api/webhooks/1/test'),event,async(url,options)=>{
        assert.equal(options.redirect,'error');
        assert.deepEqual(JSON.parse(options.body).allowed_mentions,{parse:[]});
        return new Response(null,{status:429,headers:{'Retry-After':'12'}});
    });
    assert.deepEqual(result,{ok:false,retry:true,delay:12000});
});
