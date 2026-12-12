# PlayZone Uganda — Cloudflare Worker API Proxy

This Worker proxies all API and WebSocket traffic through Cloudflare,
making PlayZone accessible in Uganda without a VPN.

## Why this is needed

Ugandan ISPs (MTN Uganda, Airtel Uganda) block `.onrender.com` domains.
Cloudflare's network is NOT blocked. This Worker sits in between.

```
Player (Uganda) → worker.playnova.workers.dev → playnova-api.onrender.com
```

## Deploy via Cloudflare Dashboard (no CLI needed)

1. Go to https://dash.cloudflare.com
2. Click "Workers & Pages" → "Create" → "Worker"
3. Click "Edit Code"
4. Paste the contents of `worker.js`
5. Click "Deploy"
6. Note the worker URL: `playnova-api-proxy.YOUR_SUBDOMAIN.workers.dev`

## Update the frontend

After deploying the worker, go to Cloudflare Pages → playnova → Settings → Environment Variables:
- Change `VITE_API_URL` from `playnova-api.onrender.com` to your worker URL
  e.g. `playnova-api-proxy.edrinehero.workers.dev`

Then redeploy the frontend — all traffic now goes through Cloudflare.

## Update backend CORS

Go to Render → playnova-api → Environment:
- Update `CLIENT_ORIGIN` to your Cloudflare Pages URL
  e.g. `https://playnova-ugf3.pages.dev`
