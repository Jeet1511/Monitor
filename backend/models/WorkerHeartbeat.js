const mongoose=require('mongoose');
const schema=new mongoose.Schema({
    _id:String, lastTick:Date, lastCompleted:Date, mode:String
},{versionKey:false});
module.exports=mongoose.model('WorkerHeartbeat',schema);
