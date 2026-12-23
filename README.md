# Fragmegent Wallet

Responsive demo wallet interface built with Vite. Telegram profile details are
shown when opened inside Telegram; otherwise the app uses a guest profile.

## Run locally

```sh
npm ci
npm run dev
```

## Demo limitations

This project is a frontend demo only. It has no payment provider, wallet
backend, authentication, or real transaction processing. The displayed
balance is stored in the browser's local storage.

## Deployment

Pushing to `main` builds the site and deploys it to GitHub Pages using the
workflow in `.github/workflows/deploy.yml`.
