const mongoose = require('mongoose');
async function connectDB() {
    if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is required');
    await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 8000, socketTimeoutMS: 20000 });
    console.log('MongoDB connected');
}
module.exports = connectDB;
