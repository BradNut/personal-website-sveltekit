// A dependency-free stand-in for the Wallabag API and a Bandcamp collection page, run by Playwright as a
// web server so e2e tests see a fixed set of favorite articles and albums. Both are fetched server-side,
// so `page.route` cannot mock them. Lighthouse runs also load a stub Umami script and post Sentry envelopes
// here (see `scripts/lighthouse.mjs`), so the browser logs no errors for analytics hosts that do not exist.
// Usage: node tests/helpers/fake-services/server.mjs <port>
import { createServer } from 'node:http';
import { BANDCAMP_USERNAME, collectionPage } from './albums.mjs';
import { entriesTagged } from './entries.mjs';

const ACCESS_TOKEN = 'fake-wallabag-access-token';

/** The preview server e2e and Lighthouse runs browse; the only origin allowed to post Sentry envelopes here. */
const APP_ORIGIN = 'http://localhost:4173';

/**
 * @param {import('node:http').ServerResponse} response
 * @param {number} status
 * @param {unknown} body
 */
function sendJson(response, status, body) {
  response.writeHead(status, { 'Content-Type': 'application/json' });
  response.end(JSON.stringify(body));
}

/**
 * One page of entries in Wallabag's HATEOAS shape; `tags`, `page` and `perPage` behave as Wallabag's do.
 * @param {URLSearchParams} searchParams
 */
function entriesPage(searchParams) {
  const items = entriesTagged(searchParams.get('tags'));
  const perPage = Number(searchParams.get('perPage')) || 30;
  const page = Number(searchParams.get('page')) || 1;
  const start = (page - 1) * perPage;
  return {
    page,
    limit: perPage,
    pages: Math.max(1, Math.ceil(items.length / perPage)),
    total: items.length,
    _embedded: { items: items.slice(start, start + perPage) },
  };
}

const server = createServer((request, response) => {
  const url = new URL(request.url ?? '/', 'http://localhost');

  if (request.method === 'POST' && url.pathname === '/oauth/v2/token') {
    request.resume();
    request.on('end', () => sendJson(response, 200, { access_token: ACCESS_TOKEN, expires_in: 3600, token_type: 'bearer' }));
    return;
  }

  if (request.method === 'GET' && url.pathname === '/api/entries.json') {
    if (request.headers.authorization !== `Bearer ${ACCESS_TOKEN}`) {
      sendJson(response, 401, { error: 'invalid_grant' });
      return;
    }
    sendJson(response, 200, entriesPage(url.searchParams));
    return;
  }

  if (request.method === 'GET' && url.pathname === `/${BANDCAMP_USERNAME}`) {
    response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    response.end(collectionPage());
    return;
  }

  if (request.method === 'GET' && url.pathname === '/umami/script.js') {
    response.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8' });
    response.end('');
    return;
  }

  // The browser Sentry SDK posts envelopes cross-origin from the app with a simple request, so it needs no preflight.
  if (request.method === 'POST' && /^\/api\/\d+\/envelope\/$/.test(url.pathname)) {
    request.resume();
    request.on('end', () => {
      response.writeHead(200, { 'Access-Control-Allow-Origin': APP_ORIGIN, 'Content-Type': 'application/json' });
      response.end('{}');
    });
    return;
  }

  // Playwright polls this to know the server is up
  if (request.method === 'GET' && url.pathname === '/healthz') {
    response.writeHead(204);
    response.end();
    return;
  }

  sendJson(response, 404, { error: 'not_found' });
});

const port = Number(process.argv[2]);
if (!Number.isInteger(port) || port < 1) {
  console.error('Usage: node tests/helpers/fake-services/server.mjs <port>');
  process.exit(1);
}
server.listen(port, '127.0.0.1', () => console.info(`Fake services listening on http://127.0.0.1:${port}`));
