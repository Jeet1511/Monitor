// Accept the connection address selected by Express's configured trusted proxy chain.
module.exports = function ipTracker(req, _res, next) {
    req.clientIp = (req.ip || req.socket.remoteAddress || 'unknown').replace(/^::ffff:/,'');
    next();
};
