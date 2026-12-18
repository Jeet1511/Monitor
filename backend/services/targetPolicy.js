const dns = require('node:dns').promises;
const net = require('node:net');
const ipaddr = require('ipaddr.js');

class PolicyError extends Error {}
function approvedTarget(input, allowlist = process.env.MONITOR_TARGETS || '') {
    let target;
    try { target = new URL(input); } catch { throw new PolicyError('Enter a valid HTTPS address.'); }
    if (target.protocol !== 'https:' || target.port || target.username || target.password ||
        target.search || target.hash || net.isIP(target.hostname) || target.hostname.startsWith('[')) {
        throw new PolicyError('Use a public HTTPS hostname and path without credentials, query or fragment.');
    }
    const allowed = allowlist.split(',').map(value => {
        try { return new URL(value.trim()).href; } catch { return null; }
    });
    if (!allowed.includes(target.href)) throw new PolicyError('This endpoint needs operator approval before checks can run.');
    return target;
}

function publicAddress(address) {
    try { return ipaddr.process(address).range() === 'unicast'; } catch { return false; }
}

async function resolveTarget(target, lookup = dns.lookup) {
    const addresses = await lookup(target.hostname, { all: true, verbatim: true });
    if (!addresses.length || addresses.some(entry => !publicAddress(entry.address))) {
        throw new PolicyError('Endpoint resolves to a restricted address.');
    }
    return addresses[0];
}
module.exports = { approvedTarget, resolveTarget, publicAddress, PolicyError };
