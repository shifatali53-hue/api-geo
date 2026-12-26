# Device & Connection Info Page

A lightweight web app that displays a visitor's connection, geolocation, and browser/device details on a single page. Nothing is persisted beyond a transient server log entry.

## Files

- `index.html` — Responsive page with a key/value results list, a "Resolved at" timestamp, and a **Copy JSON** button.
- `info.js` — External vanilla JavaScript module that runs browser-side collectors in staggered parallel groups and posts the combined JSON payload to `/api/geo` for logging.
- `api/geo.js` — Vercel serverless function that reads the client IP from request headers, queries `ip-api.com` for geo/ISP details on `GET`, and logs submitted payloads on `POST`.
- `favicon.svg` — Vector favicon for the page.

## Run Locally

### Option 1: Vercel CLI (recommended, runs both frontend and `/api/geo`)

1. Install the Vercel CLI if you do not already have it:
   ```bash
   npm install -g vercel
   ```
2. From the project directory, start the local dev server:
   ```bash
   vercel dev
   ```
3. Open the URL printed in your terminal (usually `http://localhost:3000`).

> Note: When running locally, your IP is a loopback address (`127.0.0.1` / `::1`), so `api/geo.js` queries `ip-api.com` without an IP parameter to resolve your machine's public IP instead.

## Deploy to Vercel

1. Log in to Vercel (first time only):
   ```bash
   vercel login
   ```
2. Deploy from the project directory:
   ```bash
   vercel
   ```
3. Follow the prompts to link or create a project. Once satisfied, deploy to production:
   ```bash
   vercel --prod
   ```

Alternatively, push this directory to a GitHub/GitLab/Bitbucket repository and import it in the Vercel dashboard with the **Other** (static + serverless `api/` directory) preset—no build command is required.
