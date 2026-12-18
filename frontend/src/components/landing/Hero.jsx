import { useState, useEffect } from 'react';
import {
  ArrowDown,
  ArrowUpRight,
  CheckCircle2,
  Clock3,
  AlertTriangle,
} from 'lucide-react';
import { Link } from 'react-router-dom';

const successfulChecks = [
  184, 216, 204, 193, 227, 214, 259, 237, 198, 182, 176, 207, 196, 219, 203,
  235, 226, 255, 285, 324, 239, 216, 201, 192,
];

const scenarios = [
  {
    id: 'healthy',
    name: 'Healthy',
    status: 'Operational',
    description:
      'The endpoint returned HTTP 200. Recent checks are responding normally.',
    checks: successfulChecks.slice(0,19),
  },
  {
    id: 'outage',
    name: 'Timeout',
    status: 'Endpoint down',
    description:
      'Three checks timed out. The red marks show failed requests without a response time.',
    checks: [...successfulChecks.slice(0, 19), null, null, null],
  },
  {
    id: 'recovery',
    name: 'Recovered',
    status: 'Back online',
    description:
      'The last two checks returned HTTP 200. The failed checks remain in the history.',
    checks: [...successfulChecks.slice(0, 19), null, null, null, 282, 207],
  },
];

function TraceField({ checks }) {
  // The same time positions persist through the simulated outage and recovery.
  return <svg className="hex-trace" viewBox="0 0 480 210" aria-hidden="true">
    {Array.from({length:21},(_,line)=>{
      const segments=[];let path='';
      checks.forEach((value,index)=>{
        if(value===null){if(path)segments.push(path);path='';return;}
        const x=12+index*17+line*3.2;
        const y=188-line*5.7-value*.17+Math.sin(index*.85+line*.42)*3;
        path+=path?' L'+x+' '+y:'M'+x+' '+y;
      });if(path)segments.push(path);
      return segments.map((d,index)=><path key={line+'-'+index} d={d} fill="none" stroke="#c1fc48" strokeWidth=".8" opacity={.34+line*.028}/>);
    })}
    {checks.some(value=>value===null)&&<g stroke="#ff8069" strokeWidth="1.4" opacity=".9"><path d="M333 153l64-114"/><path d="M367 155l64-114" strokeDasharray="3 5"/></g>}
  </svg>;
}
function MonitorDemo() {
  const [scenarioId, setScenarioId] = useState('healthy');
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    if (!playing) return;
    const ids = [setTimeout(() => setScenarioId('outage'), 2300), setTimeout(() => { setScenarioId('recovery'); setPlaying(false); }, 4600)];
    const stop = () => { if (document.hidden) setPlaying(false); };
    document.addEventListener('visibilitychange', stop);
    return () => { ids.forEach(clearTimeout); document.removeEventListener('visibilitychange', stop); };
  }, [playing]);
  const sample = scenarios.find(({ id }) => id === scenarioId);
  const successes = sample.checks.filter((time) => time !== null);
  const meanTime = Math.round(
    successes.reduce((total, time) => total + time, 0) / successes.length,
  );
  const StatusIcon = scenarioId === 'outage' ? AlertTriangle : CheckCircle2;

  return (
    <section
      className="hex-monitor"
      id="sample"
      aria-labelledby="monitor-title"
      data-scenario={scenarioId}
    >
      <header className="hex-monitor-head">
        <div>
          <p className="hex-mono">SIMULATED DATA</p>
          <h2 id="monitor-title">Endpoint monitor</h2>
        </div>
        <div className="hex-state" role="status">
          <StatusIcon size={17} aria-hidden="true" />
          {sample.status}
        </div>
      </header>
      <div className="hex-endpoint">
        <span className="hex-address">status.example</span>
        <span>
          <Clock3 size={14} aria-hidden="true" /> 5 min checks
        </span>
      </div>

      <div className="hex-metrics">
        <div>
          <span>Successful checks</span>
          <strong>
            {successes.length}
            <small> / {sample.checks.length}</small>
          </strong>
        </div>
        <div>
          <span>Avg. response</span>
          <strong>
            {meanTime}
            <small> ms</small>
          </strong>
        </div>
      </div>

      <figure
        className="hex-chart"
        aria-label="Sample check history, in chronological order"
      >
        <TraceField checks={sample.checks}/><div key={sample.id} className="hex-bars" aria-hidden="true">
          {Array.from({length:24},(_,index)=>sample.checks[index]).map((time, index) => (
            <i
              key={index}
              className={time === null ? 'hex-missed' : time === undefined ? 'hex-future' : ''}
              style={{
                '--height': time == null ? '12%' : `${(time / 360) * 100}%`,
                '--delay': `${index * 11}ms`,
              }}
            />
          ))}
        </div>
        <figcaption>
          <span>Earlier checks</span>
          <span>Latest check</span>
        </figcaption>
      </figure>

      <div className="hex-demo-controls">
        <div
          className="hex-scenarios"
          role="group"
          aria-label="Simulate endpoint state"
        >
          {scenarios.map(({ id, name }) => (
            <button
              type="button"
              key={id}
              aria-pressed={id === scenarioId}
              onClick={() => { setPlaying(false); setScenarioId(id); }}
            >
              {name}
            </button>
          ))}
        </div>
        <button className="hex-replay" type="button" onClick={() => { if(playing) setPlaying(false); else { setScenarioId("healthy"); setPlaying(true); } }}>{playing?"Pause replay":"▶ Replay incident"}</button><p className="hex-event" aria-live="polite">
          {sample.description}
        </p>
      </div>
    </section>
  );
}

export default function Hero({ startPath, startLabel }) {
  return (
    <section className="hex-hero" aria-labelledby="headline">
      <div className="hex-intro">
        <h1 id="headline">
          See when your
          <br /> site <em>goes down.</em>
        </h1>
        <p>
          Hexatrix checks your endpoints on a schedule and records failed
          requests, uptime, and response times in one dashboard.
        </p>
        <div className="hex-actions">
          <Link to={startPath} className="hex-primary">
            {startLabel}
            <ArrowUpRight size={19} aria-hidden="true" />
          </Link>
          <a className="hex-secondary" href="#sample">
            Try the sample
            <ArrowDown size={17} aria-hidden="true" />
          </a>
        </div>
      </div>
      <MonitorDemo />
    </section>
  );
}
