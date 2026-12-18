# Hexatrix

Hexatrix is a website monitoring pilot for approved HTTPS endpoints. Explore a simulated outage and recovery at [hexatrix.vercel.app](https://hexatrix.vercel.app/).

## Product

- Five-minute or longer scheduled checks with a separate Node worker, bounded network requests and strict TLS.
- Check success, coverage, median and p95 latency calculated from scheduled observations.
- Incident confirmation, recovery history, in-app inbox, and optional operator-configured Discord delivery.
- Responsive monitor dashboard, historical check ledger, opt-in public status page and account data export.
- Privacy, terms, security and browser storage pages.

Pilot registration and target capacity are configurable. Availability depends on the deployed API, database and worker; free web instances can sleep.

## Run locally

Use Node 22+, a MongoDB replica set, and npm. Copy backend/.env.example to backend/.env and supply the environment values privately. Approve only endpoints you own or have permission to monitor.

    cd backend
    npm ci
    npm start

In a separate terminal in backend:

    npm run worker

In frontend:

    npm ci
    npm run dev

The Vite development proxy sends API requests to localhost:5000. The public preview uses fixed sample data. Authenticated pages use API data.

## Verification

Run npm test in backend and npm run build in frontend. Set RUN_MONGO_INTEGRATION=1 to run the isolated replica-set tests, which download a matching MongoDB test binary when needed. GitHub Actions runs the checks on feature and main branches.

## Deployment

See [pilot operations](docs/operations.md) for free deployment limits, environment configuration, database recovery, worker operation and release gates. The existing public UI and API targets are Vercel and Render. The independent worker needs an always-on host for continuous monitoring. No paid service is necessary for local development.
