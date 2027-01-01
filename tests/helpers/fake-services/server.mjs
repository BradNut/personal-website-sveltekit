// A dependency-free stand-in for the Wallabag and Jelu APIs and a Bandcamp collection page, run by Playwright as a
// web server so e2e tests see a fixed set of favorite articles, books and albums. All are fetched server-side,
// so `page.route` cannot mock them. Lighthouse runs also load a stub Umami script and post Sentry envelopes
// here (see `scripts/lighthouse.mjs`), so the browser logs no errors for analytics hosts that do not exist.
// Usage: node tests/helpers/fake-services/server.mjs <port>
import { createServer } from 'node:http';
import { APP_ORIGIN, BANDCAMP_USERNAME, collectionPage } from './albums.mjs';
import { coverImage, JELU_TOKEN, jeluPage, readingEvents, userBooks } from './books.mjs';
import { entriesTagged } from './entries.mjs';

const ACCESS_TOKEN = 'fake-wallabag-access-token';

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

/**
 * Jelu's API answers only with the right token. Its covers are public, and an unknown one gets its HTML page.
 * @param {import('node:http').IncomingMessage} request
 * @param {import('node:http').ServerResponse} response
 * @param {URL} url
 * @returns {boolean} whether it was a request for Jelu
 */
function answerAsJelu(request, response, url) {
  if (url.pathname.startsWith('/files/')) {
    const cover = coverImage(decodeURIComponent(url.pathname.slice('/files/'.length)));
    response.writeHead(200, { 'Content-Type': cover ? 'image/png' : 'text/html' });
    response.end(cover ?? '<!DOCTYPE html><title>Jelu</title>');
    return true;
  }

  const isUserBooks = url.pathname === '/api/v1/userbooks';
  if (!isUserBooks && url.pathname !== '/api/v1/reading-events/me') return false;
  if (request.headers.authorization !== `Bearer ${JELU_TOKEN}`) {
    sendJson(response, 401, { message: 'Invalid or expired API token' });
    return true;
  }
  const eventTypes = url.searchParams.getAll('eventTypes').flatMap((types) => types.split(','));
  const events = readingEvents.filter(({ eventType }) => eventTypes.length === 0 || eventTypes.includes(eventType));
  sendJson(response, 200, isUserBooks ? jeluPage(userBooks, url.searchParams) : jeluPage(events, url.searchParams));
  return true;
}

/**
 * Answers a Wallabag request: a login, or a page of entries for its token. Returns whether it was one.
 * @param {import('node:http').IncomingMessage} request
 * @param {import('node:http').ServerResponse} response
 * @param {URL} url
 */
function answerAsWallabag(request, response, url) {
  if (request.method === 'POST' && url.pathname === '/oauth/v2/token') {
    request.resume();
    request.on('end', () => sendJson(response, 200, { access_token: ACCESS_TOKEN, expires_in: 3600, token_type: 'bearer' }));
    return true;
  }
  if (request.method !== 'GET' || url.pathname !== '/api/entries.json') return false;

  if (request.headers.authorization === `Bearer ${ACCESS_TOKEN}`) sendJson(response, 200, entriesPage(url.searchParams));
  else sendJson(response, 401, { error: 'invalid_grant' });
  return true;
}

const server = createServer((request, response) => {
  const url = new URL(request.url ?? '/', 'http://localhost');

  if (answerAsWallabag(request, response, url)) return;
  if (request.method === 'GET' && answerAsJelu(request, response, url)) return;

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
