import { type APIResponse, expect, test } from '@playwright/test';

// Literal on purpose: a change to the policy should have to change this test too.
const EXPECTED_BASELINE = {
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'permissions-policy':
    'camera=(), microphone=(), geolocation=(), payment=(), usb=(), serial=(), hid=(), bluetooth=(), midi=(), display-capture=(), accelerometer=(), gyroscope=(), magnetometer=()',
};

/** One of each kind of response with a fixed address: a page, an API route, a refused social image, an error page and a Probe Request 404. */
const RESPONSES = [
  { path: '/about', status: 200 },
  { path: '/healthz', status: 200 },
  { path: '/og?header=Unsigned', status: 404 },
  { path: '/this-page-does-not-exist', status: 404 },
  { path: '/wp-login.php', status: 404 },
];

function expectBaseline(response: APIResponse) {
  const headers = response.headers();
  for (const [name, value] of Object.entries(EXPECTED_BASELINE)) {
    expect(headers[name], name).toBe(value);
  }
}

test.describe('security headers', () => {
  for (const { path, status } of RESPONSES) {
    test(`${path} carries the baseline and no HSTS over plain http`, async ({ request }) => {
      const response = await request.get(path);

      expect(response.status()).toBe(status);
      expectBaseline(response);
      expect(response.headers()['strict-transport-security']).toBeUndefined();
    });
  }

  test('a social image carries the baseline', async ({ page, request }) => {
    await page.goto('/about');
    // Only addresses the site signs itself get an image, so use the page's own
    const image = await page.locator('meta[property="og:image"]').getAttribute('content');
    const { pathname, search } = new URL(image ?? '');

    const response = await request.get(`${pathname}${search}`);

    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toBe('image/png');
    expectBaseline(response);
  });

  test('a page keeps its Content Security Policy', async ({ request }) => {
    const response = await request.get('/about');

    expect(response.headers()['content-security-policy-report-only']).toContain("default-src 'self'");
  });
});
