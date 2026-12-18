const test=require('node:test');
const assert=require('node:assert/strict');
const {summarize,transition}=require('../services/metrics');
const {approvedTarget,publicAddress,resolveTarget}=require('../services/targetPolicy');
const config=require('../services/monitorConfig');
const probe=require('../services/probe');
test('timeout sequence creates exactly one incident and recovery',()=>{
    let state={},events=[];
    const sequence=[...Array(19).fill('up'),...Array(3).fill('down'),'up','up'];
    sequence.forEach((status,i)=>{
        state=transition(state,{status,scheduledAt:new Date(Date.UTC(2026,0,1,12,30+i*5))},true);
        if(state.event)events.push([state.event,i]);
    });
    assert.deepEqual(events,[['opened',20],['recovered',23]]);
    assert.equal(state.state,'up');
    const totals=summarize(sequence.map(status=>({status,responseTime:150})),24);
    assert.equal(totals.success,87.5);assert.equal(totals.coverage,100);
});
test('gaps, first failure, missing and zero percentages are distinct',()=>{
    const slot=new Date();
    const first=transition({}, {status:'down',scheduledAt:slot},true);
    assert.equal(transition(first,{status:'down',scheduledAt:slot},false).event,null);
    assert.equal(summarize([{status:'down'}],2).success,0);
    assert.equal(summarize([],0).success,null);
    assert.equal(summarize([],2).coverage,0);
    const rows=Array(280).fill({status:'up'}).concat(Array(4).fill({status:'down'}));
    assert.deepEqual([summarize(rows,288).success,summarize(rows,288).coverage],[98.59,98.61]);
});
test('reject private, unapproved and redirect-like addresses',async()=>{
    const allow='https://example.com/health';
    for(const value of ['http://example.com/health','https://127.0.0.1','https://example.com/health?token=x','https://evil.example/health']){
        assert.throws(()=>approvedTarget(value,allow));
    }
    for(const value of ['127.0.0.1','10.1.2.3','169.254.169.254','::1','::ffff:10.0.0.1','fc00::1','0.0.0.0','192.168.0.1']){
        assert.equal(publicAddress(value),false,value);
    }
    assert.equal(publicAddress('1.1.1.1'),true);
    await assert.rejects(resolveTarget(new URL(allow),async()=>[{address:'1.1.1.1',family:4},{address:'127.0.0.1',family:4}]));
    const denied=await probe({url:'https://localhost',monitoring:{method:'GET'}},{allowlist:allow});
    assert.equal(denied.status,'unknown');
});
test('monitor schema rejects mass assignment and unsupported options',()=>{
    process.env.MONITOR_TARGETS='https://example.com/health';
    const body={name:'Example',url:'https://example.com/health'};
    assert.throws(()=>config({...body,userId:'injected'}));
    assert.throws(()=>config({...body,monitoring:{interval:1}}));
    assert.throws(()=>config({...body,headers:[{key:'Authorization',value:'example'}]}));
    assert.equal(config(body).monitoring.followRedirects,false);
});
