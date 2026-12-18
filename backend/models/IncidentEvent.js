const mongoose = require('mongoose');
const schema = new mongoose.Schema({
    websiteId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
    incident: { type: String, required: true },
    kind: { type: String, enum: ['opened', 'recovered'], required: true },
    observedAt: { type: Date, required: true },
    reason: String
}, { timestamps: true });
schema.index({ websiteId: 1, incident: 1, kind: 1 }, { unique: true });
schema.index({ createdAt: 1 }, { expireAfterSeconds: 90 * 86400 });
module.exports = mongoose.model('IncidentEvent', schema);
