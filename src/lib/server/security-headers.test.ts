import { describe, expect, it, vi } from 'vitest';
import { handleSecurityHeaders } from './security-headers';

type HandleInput = Parameters<typeof handleSecurityHeaders>[0];

// Literal on purpose: a change to the policy should have to change this test too.
const EXPECTED_BASELINE = {
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'permissions-policy':
    'camera=(), microphone=(), geolocation=(), payment=(), usb=(), serial=(), hid=(), bluetooth=(), midi=(), display-capture=(), accelerometer=(), gyroscope=(), magnetometer=()',
};
const EXPECTED_HSTS = 'max-age=31536000';

/** Runs the handle for `url`, with `resolve` answering `response`. */
async function handle(url: string, response: Response = new Response('ok')): Promise<Response> {
  const resolve = vi.fn(async () => response);
  return handleSecurityHeaders({ event: { url: new URL(url) } as HandleInput['event'], resolve });
}

function expectBaseline(response: Response) {
  for (const [name, value] of Object.entries(EXPECTED_BASELINE)) {
    expect(response.headers.get(name), name).toBe(value);
  }
}

describe('handleSecurityHeaders', () => {
  it('sets the baseline and HSTS over https', async () => {
    const response = await handle('https://example.com/about');

    expectBaseline(response);
    expect(response.headers.get('strict-transport-security')).toBe(EXPECTED_HSTS);
  });

  it('sets the baseline but strips HSTS over http, even when the response already carries it', async () => {
    const upstream = new Response('ok', { headers: { 'strict-transport-security': EXPECTED_HSTS } });

    const response = await handle('http://localhost:3000/about', upstream);

    expectBaseline(response);
    expect(response.headers.has('strict-transport-security')).toBe(false);
  });

  it('copies a response whose headers are immutable, keeping its status, headers and body', async () => {
    const immutable = await fetch('data:text/plain,ok');
    expect(() => immutable.headers.set('x-probe', '1')).toThrow();

    const response = await handle('https://example.com/og', immutable);

    expect(response).not.toBe(immutable);
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('text/plain');
    expectBaseline(response);
    expect(response.headers.get('strict-transport-security')).toBe(EXPECTED_HSTS);
    expect(await response.text()).toBe('ok');
  });
});
