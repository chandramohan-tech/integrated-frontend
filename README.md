# Vercel deployment

This directory is the root of the frontend Git repository. In Vercel, use
project root `.`, Node.js 22.x, install command `npm ci`, build command
`npm run build`, and output directory `dist`. The checked-in `vercel.json`
contains these build settings and the SPA rewrite for React Router.

Set `VITE_API_BASE_URL` in Vercel's environment variables for every environment
that will build or deploy the app. It must be the public Railway API HTTPS
origin only, for example `https://your-api.example.com`, with no path or
trailing slash. The build intentionally fails if this value is missing or not
an HTTPS origin; the actual Railway domain must be supplied in Vercel rather
than hardcoded in source.

In Railway, set `FRONTEND_URLS` to the exact Vercel origin(s), comma-separated.
The backend uses these values for credentialed CORS and CSRF trusted origins.
Production session cookies require HTTPS; custom frontend/API domains under the
same registrable domain are preferable where cross-site cookie restrictions
apply.

For local development, leave `VITE_API_BASE_URL` empty so Vite proxies `/api`
to `http://127.0.0.1:8000`. Do not use this local proxy as the production API
configuration.
