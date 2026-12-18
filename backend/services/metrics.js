function percent(part, whole) {
    return whole ? Math.round(part / whole * 10000) / 100 : null;
}
function summarize(results, eligible) {
    const pass = results.filter(row => row.status === 'up');
    const fail = results.filter(row => row.status === 'down');
    const times = pass.map(row => row.responseTime).filter(Number.isFinite).sort((a, b) => a - b);
    const middle = Math.floor(times.length / 2);
    return { pass: pass.length, fail: fail.length, eligible,
        missing: Math.max(0, eligible - pass.length - fail.length),
        success: percent(pass.length, pass.length + fail.length),
        coverage: percent(pass.length + fail.length, eligible),
        median: times.length ? (times[Math.floor((times.length - 1) / 2)] + times[middle]) / 2 : null,
        p95: times.length ? times[Math.ceil(times.length * .95) - 1] : null };
}
function transition(previous, observation, adjacent, threshold = 2) {
    let failures = adjacent ? previous.failures || 0 : 0;
    let successes = adjacent ? previous.successes || 0 : 0;
    let incident = previous.incident || null;
    let event = null;
    if (observation.status === 'unknown') return { failures: 0, successes: 0, incident, state: 'unknown', event };
    if (observation.status === 'down') {
        failures++; successes = 0;
        if (!incident && failures >= threshold) {
            incident = observation.scheduledAt.toISOString();
            event = 'opened';
        }
    } else {
        successes++; failures = 0;
        if (incident && successes >= 2) { event = 'recovered'; incident = null; }
    }
    return { failures, successes, incident, event,
        state: incident ? (successes ? 'recovering' : 'down') : failures ? 'suspect' : 'up' };
}
module.exports = { summarize, transition };
