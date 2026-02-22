const cron = require('node-cron');
const axios = require('axios');
const https = require('https');
const Website = require('../models/Website');
const PingLog = require('../models/PingLog');

class PingService {
    constructor() {
        this.jobs = {};
        this.isRunning = false;
        this.concurrencyLimit = 10;
    }

    async pingWebsite(website) {
        const startTime = Date.now();
        const config = {
            method: website.monitoring?.method || 'GET',
            url: website.url,
            timeout: (website.monitoring?.timeout || 30) * 1000,
            headers: {
                'User-Agent': 'Hexatrix/1.0',
                ...Object.fromEntries(website.headers?.map(h => [h.key, h.value]) || [])
            },
            maxRedirects: website.monitoring?.followRedirects ? (website.monitoring?.maxRedirects || 5) : 0,
            validateStatus: () => true, // Catch status codes manually
            httpsAgent: new https.Agent({ rejectUnauthorized: false }) // Allow SSL check even if expired
        };

        try {
            const response = await axios(config);
            const responseTime = Date.now() - startTime;

            // 1. Status Check
            const expectedStatuses = website.expected?.statusCodes?.length > 0
                ? website.expected.statusCodes
                : [200, 201, 204, 301, 302];

            let isUp = expectedStatuses.includes(response.status);

            // 2. Content Matching
            if (isUp && website.expected?.contentMatch) {
                const body = typeof response.data === 'string' ? response.data : JSON.stringify(response.data);
                if (!body.includes(website.expected.contentMatch)) {
                    isUp = false;
                }
            }

            // 3. SSL Check
            if (website.url.startsWith('https') && website.ssl?.enabled) {
                await this.checkSSL(website);
            }

            // Update website
            website.lastChecked = new Date();
            website.lastStatus = isUp ? 'up' : 'down';
            website.lastResponseTime = responseTime;
            website.lastStatusCode = response.status;
            website.lastResponseSize = response.headers['content-length'] ? parseInt(response.headers['content-length']) : Buffer.byteLength(JSON.stringify(response.data));
            website.stats.totalChecks = (website.stats.totalChecks || 0) + 1;

            // Basic Uptime Calc (simplified - can be improved later)
            const successes = (website.stats.totalChecks * (website.stats.uptimePercent24h / 100)) + (isUp ? 1 : 0);
            website.stats.uptimePercent24h = Math.min(100, (successes / (website.stats.totalChecks + 1)) * 100);

            await website.save();

            // Create log
            await PingLog.create({
                websiteId: website._id,
                status: isUp ? 'up' : 'down',
                statusCode: response.status,
                responseTime
            });

            console.log(`✅ [Hexatrix] ${isUp ? 'UP' : 'DOWN'} - ${website.url} (${responseTime}ms)`);
            return { success: true, status: isUp ? 'up' : 'down', responseTime };
        } catch (error) {
            const responseTime = Date.now() - startTime;
            website.lastChecked = new Date();
            website.lastStatus = 'down';
            website.lastResponseTime = responseTime;
            website.stats.totalChecks = (website.stats.totalChecks || 0) + 1;

            await website.save();

            await PingLog.create({
                websiteId: website._id,
                status: 'down',
                responseTime,
                errorMessage: error.message
            });

            console.log(`❌ [Hexatrix] FAIL - ${website.url} - ${error.message}`);
            return { success: false, status: 'down', error: error.message };
        }
    }

    async checkSSL(website) {
        try {
            const url = new URL(website.url);
            const options = {
                hostname: url.hostname,
                port: 443,
                method: 'GET',
                agent: false,
                rejectUnauthorized: false
            };

            return new Promise((resolve) => {
                const req = https.request(options, (res) => {
                    const cert = res.socket.getPeerCertificate();
                    if (cert && cert.valid_to) {
                        website.ssl.expiryDate = new Date(cert.valid_to);
                        website.ssl.issuer = cert.issuer.O || cert.issuer.CN;
                        const now = new Date();
                        const expiry = new Date(cert.valid_to);
                        website.ssl.daysUntilExpiry = Math.ceil((expiry - now) / (1000 * 60 * 60 * 24));
                    }
                    resolve();
                });
                req.on('error', () => resolve());
                req.end();
            });
        } catch (err) {
            console.error(`SSL check error for ${website.url}:`, err.message);
        }
    }

    async pingAllWebsites(interval) {
        try {
            const websites = await Website.find({
                isActive: true,
                'monitoring.interval': interval
            });

            if (websites.length === 0) return;

            console.log(`🔄 [Hexatrix] Running ${interval}m cycle for ${websites.length} sites...`);

            // Concurrency control
            for (let i = 0; i < websites.length; i += this.concurrencyLimit) {
                const chunk = websites.slice(i, i + this.concurrencyLimit);
                await Promise.all(chunk.map(w => this.pingWebsite(w)));
            }
        } catch (error) {
            console.error(`Ping cycle error (${interval}min):`, error);
        }
    }

    start() {
        if (this.isRunning) return;

        console.log('🚀 [Hexatrix] Monitoring Service Starting...');

        // 1m interval (Most aggressive)
        this.jobs['1min'] = cron.schedule('*/1 * * * *', async () => {
            await this.pingAllWebsites(1);
            await this.pingKeepAliveWebsites();
        });

        // 5m, 15m, 30m, 60m
        [5, 15, 30, 60].forEach(min => {
            this.jobs[`${min}min`] = cron.schedule(`*/${min} * * * *`, async () => {
                await this.pingAllWebsites(min);
            });
        });

        this.isRunning = true;
        this.runInitialPing();
    }

    async pingKeepAliveWebsites() {
        try {
            const websites = await Website.find({
                isActive: true,
                'keepAlive.enabled': true,
                'keepAlive.aggressiveMode': true
            });

            for (const website of websites) {
                this.pingWebsite(website).catch(() => { }); // Fire and forget for keep-alive
            }
        } catch (error) {
            console.error('Keep-alive error:', error);
        }
    }

    async runInitialPing() {
        try {
            const websites = await Website.find({ isActive: true });
            for (let i = 0; i < websites.length; i += this.concurrencyLimit) {
                const chunk = websites.slice(i, i + this.concurrencyLimit);
                await Promise.all(chunk.map(w => this.pingWebsite(w)));
            }
            console.log('✅ [Hexatrix] Initial scan complete');
        } catch (error) {
            console.error('Initial ping error:', error);
        }
    }

    stop() {
        Object.values(this.jobs).forEach(job => job.stop());
        this.jobs = {};
        this.isRunning = false;
        console.log('🛑 [Hexatrix] Service Stopped');
    }
}

module.exports = new PingService();

