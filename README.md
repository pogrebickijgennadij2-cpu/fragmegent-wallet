# Fragmegent Wallet

Responsive wallet sandbox built with Vite and a dependency-free Node.js test
API. Telegram profile details are shown when opened inside Telegram.

## Run locally

Install dependencies once:

```sh
npm ci
```

Start the API and frontend in separate terminals:

```sh
npm run api
npm run dev
```

Open the local Vite URL printed by the dev server. The API listens only on
`127.0.0.1:3001`; Vite proxies `/api` requests to it.

## Sandbox operations

The in-memory test wallet starts with 1,000 `TEST-USDT`. Test deposits add
test units and test transfers send them to fixed test accounts. The API
validates amounts, rejects unknown recipients and insufficient balances, and
keeps a transaction history until the API process restarts. These units have
no monetary value and cannot be exchanged or withdrawn.

Run the API tests with:

```sh
npm test
```

## Important limitations

This is not an official payment service and does not handle real funds. It has
no production authentication, blockchain integration, payment provider, or
KYC provider. The profile camera screen is only a local preview; it does not
capture, transmit, or verify identity documents. Never enter real financial
or identity data in this sandbox.

GitHub Pages hosts only the frontend. The local sandbox API is not deployed
there; a separately secured server and authorized providers are required for
any production integration.

## Deployment

Pushing to `main` builds and deploys the frontend to GitHub Pages using the
workflow in `.github/workflows/deploy.yml`.
