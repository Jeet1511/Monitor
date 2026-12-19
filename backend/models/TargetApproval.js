const mongoose = require('mongoose');
const schema = new mongoose.Schema({
    url: { type: String, required: true, unique: true },
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin' },
    enabled: { type: Boolean, default: true },
}, { timestamps: true });
module.exports = mongoose.model('TargetApproval', schema);
