/**
 * Cloudflare Worker — API Proxy for PlayZone Uganda
 *
 * Routes:
 *   /api/*        → playnova-api.onrender.com/api/*  (REST)
 *   /socket.io/*  → playnova-api.onrender.com/socket.io/*  (WebSocket)
 *
 * This worker sits in front of the Render backend so Ugandan players
 * never connect to .onrender.com directly (which is blocked by some ISPs).
 *
 * Deploy: wrangler deploy  OR  paste into Cloudflare Workers dashboard
 */

const BACKEND = 'https://playnova-api.onrender.com';

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    // Health check for the worker itself
    if (url.pathname === '/worker-health') {
      return new Response(JSON.stringify({ status: 'ok', worker: true }), {
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // Build target URL
    const targetUrl = BACKEND + url.pathname + url.search;

    // Handle WebSocket upgrade
    if (request.headers.get('Upgrade') === 'websocket') {
      return handleWebSocket(request, targetUrl);
    }

    // Handle regular HTTP requests
    const newRequest = new Request(targetUrl, {
      method:  request.method,
      headers: addCorsHeaders(request.headers, request),
      body:    request.method !== 'GET' && request.method !== 'HEAD' ? request.body : undefined,
      redirect: 'follow',
    });

    try {
      const response = await fetch(newRequest);
      return addCors(response, request);
    } catch (err) {
      return new Response(JSON.stringify({ error: 'Backend unreachable', detail: err.message }), {
        status: 503,
        headers: corsHeaders(request),
      });
    }
  },
};

async function handleWebSocket(request, targetUrl) {
  // Cloudflare Workers support WebSocket proxying
  const wsUrl = targetUrl.replace('https://', 'wss://').replace('http://', 'ws://');
  const [client, server] = Object.values(new WebSocketPair());

  // Connect to backend WebSocket
  const backendWs = new WebSocket(wsUrl, {
    headers: {
      'Origin': request.headers.get('Origin') || '',
      'Cookie': request.headers.get('Cookie') || '',
    },
  });

  // Bridge client ↔ backend
  server.accept();

  server.addEventListener('message', e => {
    if (backendWs.readyState === WebSocket.OPEN) backendWs.send(e.data);
  });
  server.addEventListener('close', e => backendWs.close(e.code, e.reason));
  server.addEventListener('error', () => backendWs.close());

  backendWs.addEventListener('message', e => {
    if (server.readyState === WebSocket.OPEN) server.send(e.data);
  });
  backendWs.addEventListener('close', e => server.close(e.code, e.reason));
  backendWs.addEventListener('error', () => server.close());

  return new Response(null, { status: 101, webSocket: client });
}

function corsHeaders(request) {
  const origin = request.headers.get('Origin') || '*';
  return {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Credentials': 'true',
  };
}

function addCorsHeaders(headers, request) {
  const newHeaders = new Headers(headers);
  newHeaders.set('Origin', BACKEND);
  newHeaders.delete('Host');
  return newHeaders;
}

function addCors(response, request) {
  const origin = request.headers.get('Origin') || '*';
  const newResponse = new Response(response.body, response);
  newResponse.headers.set('Access-Control-Allow-Origin', origin);
  newResponse.headers.set('Access-Control-Allow-Credentials', 'true');
  return newResponse;
}
