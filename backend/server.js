require('dotenv').config();
const express=require('express');
const cors=require('cors');
const helmet=require('helmet');
const {rateLimit,ipKeyGenerator}=require('express-rate-limit');
const mongoose=require('mongoose');
const connect=require('./config/db');
const service=require('./services/pingService');
const Heartbeat=require('./models/WorkerHeartbeat');
let initialized=false;
const app=express();
// Render places this HTTP listener behind its ingress proxy. Trust only the last hop.
if (process.env.RENDER==='true') app.set('trust proxy',1);
const rateLimitOptions={keyGenerator:req=>ipKeyGenerator(req.ip),validate:{forwardedHeader:false}};
const origins=(process.env.FRONTEND_URL || 'https://hexatrix.vercel.app,http://localhost:5173').split(',').map(value=>value.trim().replace(/\/$/,''));
app.use(helmet());
app.use(cors({origin:(origin,done)=>done(null,!origin||origins.includes(origin)),credentials:true}));
app.use(express.json({limit:'128kb'}));
app.get('/livez',(_req,res)=>res.json({status:'alive'}));
async function ready(_req,res){
    try{
        if(!initialized||mongoose.connection.readyState!==1||!process.env.JWT_SECRET)throw new Error();
        await mongoose.connection.db.admin().ping();
        const worker=await Heartbeat.findById('scheduler').lean();
        res.json({status:'ready',worker:worker?.lastCompleted&&Date.now()-worker.lastCompleted.getTime()<120000?'recent':'missing-or-delayed'});
    }catch{res.status(503).json({status:'unavailable'});}
}
app.get(['/','/health','/readyz'],ready);
app.use('/api',rateLimit({...rateLimitOptions,windowMs:60000,limit:120}));
app.use('/api', (req,res,next)=>{
    res.set('Cache-Control','no-store');
    if(mongoose.connection.readyState!==1||(require.main===module&&!initialized))return res.status(503).json({success:false,message:'Database is temporarily unavailable.'});
    if(!['GET','HEAD','OPTIONS'].includes(req.method) && req.headers.origin && !origins.includes(req.headers.origin))
        return res.status(403).json({success:false,message:'Origin not allowed'});
    next();
});
const loginLimiter=rateLimit({...rateLimitOptions,windowMs:15*60000,limit:30});
app.use(['/api/auth/login','/api/auth/register','/api/admin/login'],loginLimiter);
app.use(require('./middleware/ipTracker'));
app.use('/api/auth',require('./routes/auth'));
app.use('/api/profile',require('./routes/profile'));
app.use('/api/websites',require('./routes/websites'));
app.use('/api/dashboard',require('./routes/dashboard'));
app.use('/api/public',require('./routes/publicStatus'));
app.use('/api/admin',(req,res,next)=>{
    // Retire duplicate or unfinished administrative mutations until they have explicit permissions and real persistence.
    if(req.method!=='GET' && req.path!=='/login')return res.status(503).json({success:false,message:'Administrative maintenance operations are temporarily unavailable.'});
    next();
});
app.use('/api/admin',require('./middleware/auditLogger'),require('./routes/admin'));
app.use('/api/admin',require('./routes/adminStats'));
app.use('/api/admin/settings',require('./routes/adminSettings'));
app.use((_req,res)=>res.status(404).json({success:false,message:'Endpoint not found'}));
app.use((err,_req,res,_next)=>{
    console.error('Request failed:',err.name);
    res.status(500).json({success:false,message:'Request failed. Please retry.'});
});
if(require.main===module){
    const server=app.listen(process.env.PORT||5000,()=>console.log('Hexatrix HTTP listener ready'));
    const initialize=async()=>{
        try{
            await connect();
            await Promise.all(['Website','PingLog','IncidentEvent','Delivery'].map(name=>require('./models/'+name).init()));
            initialized=true;
            if(process.env.MONITOR_IN_WEB==='true')service.start();
        }catch(error){console.error('Database initialization failed:',error.name);setTimeout(initialize,15000).unref();}
    };
    initialize();
    const stop=()=>{service.stop();server.close(async()=>{await mongoose.disconnect();process.exit(0);});};
    process.on('SIGTERM',stop);process.on('SIGINT',stop);
}
module.exports=app;
