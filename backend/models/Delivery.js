const mongoose=require('mongoose');
const schema=new mongoose.Schema({
    websiteId:{type:mongoose.Schema.Types.ObjectId,required:true,index:true},
    userId:{type:mongoose.Schema.Types.ObjectId,required:true,index:true},
    incident:{type:String,required:true},kind:{type:String,enum:['opened','recovered'],required:true},
    observedAt:Date, state:{type:String,enum:['queued','sending','sent','failed'],default:'queued'},
    attempts:{type:Number,default:0},nextAttemptAt:{type:Date,default:Date.now},leaseUntil:Date,leaseToken:String,error:String
},{timestamps:true});
schema.index({websiteId:1,incident:1,kind:1},{unique:true});
schema.index({state:1,nextAttemptAt:1});
schema.index({createdAt:1},{expireAfterSeconds:14*86400});
module.exports=mongoose.model('Delivery',schema);
