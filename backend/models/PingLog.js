const mongoose = require('mongoose');

const pingLogSchema = new mongoose.Schema({
    websiteId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Website',
        required: true
    },
    status: {
        type: String,
        enum: ['up', 'down', 'unknown'],
        required: true
    },
    trigger: { type: String, enum: ['scheduled', 'manual'] },
    scheduleVersion: Number,
    scheduledAt: Date,
    reason: String,
    statusCode: {
        type: Number,
        default: null
    },
    responseTime: {
        type: Number, // milliseconds
        default: null
    },
    errorMessage: {
        type: String,
        default: null
    }
}, {
    timestamps: true
});

// Index for efficient queries
pingLogSchema.index({ websiteId: 1, createdAt: -1 });

pingLogSchema.index({ websiteId: 1, scheduleVersion: 1, scheduledAt: 1 }, {
    unique: true, partialFilterExpression: { trigger: 'scheduled' }
});
// Auto-delete logs older than 30 days
pingLogSchema.index({ createdAt: 1 }, { expireAfterSeconds: 30 * 24 * 60 * 60 });

module.exports = mongoose.model('PingLog', pingLogSchema);
