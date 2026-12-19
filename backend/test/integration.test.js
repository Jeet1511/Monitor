const test=require('node:test');
const assert=require('node:assert/strict');
const mongoose=require('mongoose');
const {MongoMemoryReplSet}=require('mongodb-memory-server');
const Website=require('../models/Website');
const PingLog=require('../models/PingLog');
const IncidentEvent=require('../models/IncidentEvent');
const Delivery=require('../models/Delivery');
const User=require('../models/User');
const Admin=require('../models/Admin');
const TargetApproval=require('../models/TargetApproval');
const Audit=require('../models/AuditLog');
const worker=require('../services/pingService');
const app=require('../server');
const bcrypt=require('bcryptjs');
test('replica-set scheduler, tenant boundaries and deletion', {skip:process.env.RUN_MONGO_INTEGRATION!=='1',timeout:600000}, async()=>{
    const db=await MongoMemoryReplSet.create({replSet:{count:1,storageEngine:'wiredTiger'}});
    let server;
    try{
        process.env.JWT_SECRET='integration-only-secret';
        process.env.ALLOW_REGISTRATION='false';
        process.env.PILOT_INVITE_CODE='fixture-invite-code-not-secret';
        process.env.MONITOR_TARGETS='https://example.com/health';
        await mongoose.connect(db.getUri());
        await Promise.all([Website,PingLog,IncidentEvent,Delivery,User,Admin,TargetApproval,Audit].map(model=>model.init()));
        const password=await bcrypt.hash('integration-password',10);
        const owner=await User.create({name:'Test Owner',email:'owner@example.test',password});
        const other=await User.create({name:'Other Owner',email:'other@example.test',password});
        const site=await Website.create({name:'Checkout API',url:'https://example.com/health',userId:owner._id,scheduleSince:new Date(Date.now()-86400000)});
        const start=worker.currentSlot(site,new Date());
        let invoked=0;
        for(let i=0;i<5;i++){
            const now=new Date(start.getTime()+i*300000+1000);
            const observe=async()=>{invoked++;return {status:i<3?'down':'up',reason:i<3?'timeout':'passed',statusCode:i<3?null:200,responseTime:150};};
            await Promise.all([worker.tick({now,observe}),worker.tick({now,observe})]);
        }
        assert.equal(invoked,5);
        assert.equal(await PingLog.countDocuments({websiteId:site._id}),5);
        assert.deepEqual((await IncidentEvent.find({websiteId:site._id}).sort({observedAt:1})).map(event=>event.kind),['opened','recovered']);
        assert.equal((await Website.findById(site._id)).observedState,'up');
        server=app.listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));
        const base='http://127.0.0.1:'+server.address().port;
        const register=invite=>fetch(base+'/api/auth/register',{method:'POST',headers:{'content-type':'application/json'},
            body:JSON.stringify({name:'Invited user',email:'invited@example.test',password:'integration-password',invite})});
        assert.equal((await register('invalid')).status,403);
        assert.equal((await register(process.env.PILOT_INVITE_CODE)).status,201);
        async function login(email){
            const response=await fetch(base+'/api/auth/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email,password:'integration-password'})});
            assert.equal(response.status,200);const cookie=response.headers.get('set-cookie');assert.ok(cookie.includes('HttpOnly'));return cookie.split(';')[0];
        }
        const cookie=await login(owner.email),otherCookie=await login(other.email);
        const administrator=await Admin.create({name:'Fixture administrator',email:'administrator@example.test',password,role:'superadmin'});
        const limited=await Admin.create({name:'Fixture viewer',email:'viewer@example.test',password,role:'admin',permissions:['users.view']});
        async function adminLogin(email){
            const response=await fetch(base+'/api/admin/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email,password:'integration-password'})});
            assert.equal(response.status,200);const token=response.headers.get('set-cookie');
            assert.ok(token.includes('HttpOnly')&&token.includes('Path=/api/admin'));return token.split(';')[0];
        }
        const adminCookie=await adminLogin(administrator.email),limitedCookie=await adminLogin(limited.email);
        assert.equal((await fetch(base+'/api/admin/overview',{headers:{cookie}})).status,401);
        assert.equal((await fetch(base+'/api/auth/me',{headers:{cookie:adminCookie}})).status,401);
        assert.equal((await fetch(base+'/api/admin/overview',{headers:{cookie:limitedCookie}})).status,403);
        const overview=await fetch(base+'/api/admin/overview',{headers:{cookie:adminCookie}});
        assert.equal(overview.status,200);assert.equal((await overview.json()).data.users,3);
        const accounts=await fetch(base+'/api/admin/users?search=Other',{headers:{cookie:adminCookie}});
        const accountList=(await accounts.json()).data;assert.equal(accountList.total,1);
        assert.equal(accountList.items[0].password,undefined);
        const protectedSite=await Website.create({name:"Other monitor",url:"https://example.com/health",userId:other._id,publicSlug:"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"});
        const change=active=>fetch(base+'/api/admin/users/'+other._id,{method:'PATCH',headers:{cookie:adminCookie,'content-type':'application/json'},body:JSON.stringify({active})});
        assert.equal((await change(false)).status,200);
        assert.equal((await Website.findById(protectedSite._id)).isActive,false);
        assert.equal((await fetch(base+"/api/public/status/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaa")).status,404);
        assert.equal((await fetch(base+'/api/auth/me',{headers:{cookie:otherCookie}})).status,401);
        assert.equal((await change(true)).status,200);
        assert.ok((await User.findById(other._id)).isActive);
        assert.equal((await fetch(base+'/api/auth/me',{headers:{cookie:otherCookie}})).status,401);
        const reactivatedCookie=await login(other.email);
        const catalog=await fetch(base+'/api/websites/eligible-targets',{headers:{cookie}});
        assert.equal((await catalog.json()).data.items[0].url,'https://example.com/health');
        const target=await TargetApproval.create({url:'https://example.org/health',approvedBy:administrator._id});
        const newCatalog=await fetch(base+'/api/websites/eligible-targets',{headers:{cookie}});
        assert.equal((await newCatalog.json()).data.items.length,2);
        const revoke=await fetch(base+'/api/admin/targets/'+target._id,{method:'DELETE',headers:{cookie:adminCookie}});
        assert.equal(revoke.status,200);assert.equal((await TargetApproval.findById(target._id)).enabled,false);
        const audit=await fetch(base+'/api/admin/audit',{headers:{cookie:adminCookie}});
        assert.ok((await audit.json()).data.total>=4);
        assert.equal((await fetch(base+'/api/websites/'+site._id,{headers:{cookie:reactivatedCookie}})).status,404);
        const publish=await fetch(base+'/api/websites/'+site._id+'/public',{method:'POST',headers:{cookie,'content-type':'application/json'},body:JSON.stringify({enabled:true})});
        assert.equal(publish.status,200);const slug=(await publish.json()).data.slug;
        const publicData=(await (await fetch(base+'/api/public/status/'+slug)).json()).data;
        assert.equal(publicData.name,'Checkout API');assert.equal(publicData.url,undefined);assert.equal(publicData.userId,undefined);
        const del=await fetch(base+'/api/profile',{method:'DELETE',headers:{cookie,'content-type':'application/json'},body:JSON.stringify({password:'integration-password'})});
        assert.equal(del.status,200);assert.equal(await PingLog.countDocuments({websiteId:site._id}),0);assert.equal(await IncidentEvent.countDocuments({websiteId:site._id}),0);
        assert.ok(await User.findById(other._id));assert.equal((await fetch(base+'/api/public/status/'+slug)).status,404);
    }finally{if(server)await new Promise(resolve=>server.close(resolve));await mongoose.disconnect();await db.stop();}
});
