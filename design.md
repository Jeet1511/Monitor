# Hexatrix

Hexatrix retains the dark forest and lime palette, locally hosted DM Sans and Geist Mono fonts, and Activity wordmark. The landing page shows a labeled, interactive example. The monitor detail and dashboard organize actual operational data into aligned metrics, a measured latency line with gaps, check strip, and an incident timeline. The public page uses a warm paper palette and only a published monitor's display name and observed status.

Use text along with state colors, explicit timestamps, nullable measurements and reduced motion. Separate diagnostics from scheduled observations. The normal detail route supports 24-hour, seven-day and 30-day history. A public status page is opt-in and can be unpublished. The implementation uses React, CSS and SVG, and does not add a runtime animation dependency.

References and planning assets are in the earlier Hexatrix handoff ZIP. Production metrics come from the API, never those fixtures.

## Separated consoles

Concept: Operational signals and a separate administrative ledger.

The user workspace uses a forest navigation rail and precise light instrument panels, with an optional scoped dark appearance. The control room uses graphite blue surfaces, amber administrator chrome and dense access/operations tables. Separate authentication cookies and server authorization underpin the distinction. Both consoles use locally licensed DM Sans and Geist Mono; Lucide icons are the only navigation imagery. Animations respond to navigation, visible observation bars, chart selection, refresh, modal arrival and value changes, with reduced motion support. Real check data drives charts, and no synthetic monitoring or administrator records appear in either panel.
