const { approvedTarget, PolicyError } = require('./targetPolicy');
function config(body, existing, allowlist) {
    const allowed = ['name', 'url', 'description', 'monitoring', 'expected', 'headers', 'tags', 'category', 'priority',
        'alerting', 'maintenance', 'keepAlive', 'isActive', 'pingInterval'];
    if (Object.keys(body).some(key => !allowed.includes(key))) throw new PolicyError('Unknown monitor field.');
    const nested = (obj, keys) => {
        if (obj != null && (typeof obj !== 'object' || Array.isArray(obj) || Object.keys(obj).some(key => !keys.includes(key))))
            throw new PolicyError('Unsupported monitor setting.');
        return obj || {};
    };
    const monitoring = nested(body.monitoring, ['interval', 'timeout', 'method', 'followRedirects']);
    const expected = nested(body.expected, ['statusCodes', 'contentMatch', 'maxResponseTime']);
    const alerting = nested(body.alerting, ['enabled', 'consecutiveFailures']);
    const maintenance = nested(body.maintenance, ['enabled', 'reason', 'startTime', 'endTime']);
    if (body.keepAlive?.enabled || body.headers?.length) throw new PolicyError('Keep-awake and custom request headers are unavailable.');
    const name = String(body.name ?? existing?.name ?? '').trim();
    const url = approvedTarget(body.url ?? existing?.url,allowlist).href;
    if (!name || name.length > 100) throw new PolicyError('Enter a name of 1–100 characters.');
    const interval = monitoring.interval ?? body.pingInterval ?? existing?.monitoring?.interval ?? 5;
    const timeout = monitoring.timeout ?? existing?.monitoring?.timeout ?? 10;
    const method = monitoring.method ?? existing?.monitoring?.method ?? 'GET';
    const codes = expected.statusCodes ?? existing?.expected?.statusCodes ?? [200, 201, 204];
    const threshold = alerting.consecutiveFailures ?? existing?.alerting?.consecutiveFailures ?? 2;
    if (![5,15,30,60].includes(interval) || !Number.isInteger(timeout) || timeout < 5 || timeout > 10 ||
        !['GET','HEAD'].includes(method) || !Array.isArray(codes) || !codes.length ||
        codes.some(code => !Number.isInteger(code) || code < 100 || code > 599) ||
        !Number.isInteger(threshold) || threshold < 2 || threshold > 5) throw new PolicyError('Invalid interval, timeout, method, status or incident threshold.');
    if (body.isActive !== undefined && typeof body.isActive !== 'boolean') throw new PolicyError('Invalid active state.');
    return { name, url, description: body.description ?? existing?.description ?? '',
        monitoring: { interval, timeout, method, followRedirects: false }, expected: {
            statusCodes: codes, contentMatch: String(expected.contentMatch ?? existing?.expected?.contentMatch ?? '').slice(0,256) || null,
            maxResponseTime: Number(expected.maxResponseTime || 5000)
        }, headers: [], keepAlive: { enabled: false }, alerting: { enabled: alerting.enabled !== false, consecutiveFailures: threshold },
        maintenance: { enabled: maintenance.enabled ?? existing?.maintenance?.enabled ?? false,
            startTime: maintenance.startTime ?? existing?.maintenance?.startTime, endTime: maintenance.endTime ?? existing?.maintenance?.endTime,
            reason: String(maintenance.reason ?? existing?.maintenance?.reason ?? '').slice(0, 200) },
        tags: body.tags ?? existing?.tags ?? [], category: body.category ?? existing?.category ?? 'production',
        priority: body.priority ?? existing?.priority ?? 'medium', isActive: body.isActive ?? existing?.isActive ?? true };
}
module.exports = config;
