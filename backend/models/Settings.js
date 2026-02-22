const mongoose = require('mongoose');

const SettingsSchema = new mongoose.Schema({
    siteName: { type: String, default: 'Hexatrix' },
    siteUrl: { type: String, default: 'http://localhost:5173' },
    adminEmail: { type: String, default: 'admin@hexatrix.com' },
    maxWebsitesPerUser: { type: Number, default: 10 },
    defaultPingInterval: { type: Number, default: 5 },
    maintenanceMode: { type: Boolean, default: false },
    emailNotifications: { type: Boolean, default: true },
    slackNotifications: { type: Boolean, default: false },
    discordNotifications: { type: Boolean, default: false },
    darkModeDefault: { type: Boolean, default: true },
    allowRegistration: { type: Boolean, default: true },
    requireEmailVerification: { type: Boolean, default: false },
    maxLoginAttempts: { type: Number, default: 5 },
    sessionTimeout: { type: Number, default: 24 },
    apiRateLimit: { type: Number, default: 100 },
    dataRetentionDays: { type: Number, default: 90 },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin' }
}, { timestamps: true });

// Ensure only one settings document exists
SettingsSchema.statics.getSettings = async function () {
    let settings = await this.findOne();
    if (!settings) {
        settings = await this.create({});
    }
    return settings;
};

module.exports = mongoose.model('Settings', SettingsSchema);
