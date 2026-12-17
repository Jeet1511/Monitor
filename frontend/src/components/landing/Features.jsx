const capabilities = [
  ['Schedule checks', 'Set how often Hexatrix checks a URL you manage.'],
  [
    'Read failed requests',
    'See whether a check succeeded and inspect its HTTP status or response time.',
  ],
  [
    'Track uptime',
    'Look back at uptime and response trends for each monitored site.',
  ],
];

export default function Features() {
  return (
    <section
      className="hex-capabilities"
      id="features"
      aria-labelledby="features-title"
    >
      <h2 id="features-title">What you can monitor</h2>
      <dl>
        {capabilities.map(([title, detail]) => (
          <div key={title}>
            <dt>{title}</dt>
            <dd>{detail}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
