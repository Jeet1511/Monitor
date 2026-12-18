const https = require('node:https');
const { performance } = require('node:perf_hooks');
const { approvedTarget, resolveTarget, PolicyError } = require('./targetPolicy');

async function probe(website, options = {}) {
    const started = performance.now();
    const deadline = Math.min(10000, Math.max(1000, (website.monitoring?.timeout || 10) * 1000));
    const controller = new AbortController();
    let timeout;
    try {
        const target = approvedTarget(website.url, options.allowlist);
        const method = website.monitoring?.method || 'GET';
        if (!['GET', 'HEAD'].includes(method) || website.headers?.length) throw new PolicyError('Unsupported probe settings.');
        const address = await Promise.race([
            resolveTarget(target, options.lookup),
            new Promise((_, reject) => { timeout = setTimeout(() => reject(Object.assign(new Error(), { code: 'ETIMEDOUT' })), deadline); })
        ]);
        clearTimeout(timeout);
        const remaining = deadline - (performance.now() - started);
        if (remaining <= 0) throw Object.assign(new Error(), { code: 'ETIMEDOUT' });
        timeout = setTimeout(() => controller.abort(), remaining);
        const observation = await new Promise((resolve, reject) => {
            const request = https.request(target, {
                method, signal: controller.signal, agent: false, rejectUnauthorized: true,
                servername: target.hostname, headers: { 'User-Agent': 'Hexatrix/2.0', 'Accept-Encoding': 'identity' },
                lookup: (_host, opts, done) => opts.all ? done(null, [address]) : done(null, address.address, address.family)
            }, response => {
                let length = 0;
                const chunks = [];
                const match = website.expected?.contentMatch;
                response.on('data', chunk => {
                    length += chunk.length;
                    if (length > 262144) {
                        request.destroy(Object.assign(new Error(), { code: 'BODY_LIMIT' }));
                        return;
                    }
                    if (match) chunks.push(chunk);
                });
                response.on('error', reject);
                response.on('end', () => {
                    const expected = website.expected?.statusCodes || [200, 201, 204];
                    const success = expected.includes(response.statusCode) && (!match || Buffer.concat(chunks).toString('utf8').includes(match));
                    resolve({ status: success ? 'up' : 'down', statusCode: response.statusCode,
                        reason: success ? 'passed' : expected.includes(response.statusCode) ? 'content_mismatch' : 'http_status' });
                });
            });
            request.on('error', reject);
            request.end();
        });
        return { ...observation, responseTime: Math.round(performance.now() - started) };
    } catch (error) {
        let reason = 'network';
        if (error instanceof PolicyError) reason = 'policy_blocked';
        else if (controller.signal.aborted || error.code === 'ETIMEDOUT') reason = 'timeout';
        else if (error.code === 'ENOTFOUND' || error.code === 'EAI_AGAIN') reason = 'dns';
        else if (/CERT|TLS|SSL/.test(error.code || '')) reason = 'tls';
        else if (error.code === 'BODY_LIMIT') reason = 'body_limit';
        return { status: reason === 'policy_blocked' || reason === 'body_limit' ? 'unknown' : 'down',
            reason, statusCode: null, responseTime: Math.round(performance.now() - started) };
    } finally { clearTimeout(timeout); }
}
module.exports = probe;
