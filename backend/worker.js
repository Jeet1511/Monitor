require('dotenv').config();
const mongoose = require('mongoose');
const connect = require('./config/db');
const service = require('./services/pingService');
const models = [require('./models/Website'), require('./models/PingLog'), require('./models/IncidentEvent'), require('./models/Delivery'),require('./models/TargetApproval')];
async function start() {
    await connect();
    await Promise.all(models.map(model => model.init()));
    service.start();
    console.log('Hexatrix worker started with approved-target pilot policy');
}
async function stop() {
    service.stop();
    await mongoose.disconnect();
    process.exit(0);
}
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
start().catch(error => { console.error('Worker startup failed:', error.name); process.exitCode = 1; });
