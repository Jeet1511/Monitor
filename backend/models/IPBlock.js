const mongoose = require('mongoose');

const IPBlockSchema = new mongoose.Schema({
    ip: { type: String, required: true, unique: true },
    reason: { type: String, default: 'Security risk detected' },
    blockedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin' },
    expiresAt: { type: Date }, // Optional: null for permanent block
    isActive: { type: Boolean, default: true }
}, { timestamps: true });

module.exports = mongoose.model('IPBlock', IPBlockSchema);
