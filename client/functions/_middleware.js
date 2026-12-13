/**
 * Cloudflare Pages middleware — SPA routing fix.
 * Serves index.html for all non-asset routes so React Router works.
 */
export async function onRequest({ request, next, env }) {
  const url = new URL(request.url);
  const { pathname } = url;

  // Let asset requests pass through (JS, CSS, images, etc.)
  if (
    pathname.startsWith('/assets/') ||
    pathname.startsWith('/icons/') ||
    pathname === '/favicon.svg' ||
    pathname === '/manifest.json' ||
    pathname === '/sw.js' ||
    pathname === '/_redirects' ||
    pathname === '/_headers' ||
    pathname.includes('.')
  ) {
    return next();
  }

  // For all other routes, serve index.html (SPA routing)
  const indexUrl = new URL('/', url.origin);
  const indexRequest = new Request(indexUrl.toString(), request);
  return next(indexRequest);
}
