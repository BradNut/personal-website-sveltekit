import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { POST } from './+server.js';

function report(body: string) {
  const request = new Request('http://localhost/api/csp-report', {
    method: 'POST',
    headers: { 'content-type': 'application/csp-report' },
    body,
  });
  return POST({ request } as unknown as Parameters<typeof POST>[0]);
}

const violation = {
  'csp-report': {
    'document-uri': 'https://bradleyshellnut.com/articles/2?ref=feed',
    'effective-directive': 'img-src',
    'violated-directive': 'img-src',
    'blocked-uri': 'https://f9.bcbits.com/img/a1.jpg',
    disposition: 'report',
  },
};

let warn: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  vi.useFakeTimers();
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  // Ends the current logging minute, so no test starts with some of the cap used up
  vi.runAllTimers();
  vi.useRealTimers();
});

describe('POST /api/csp-report', () => {
  it('logs the directive, blocked URI and page path, and answers 204', async () => {
    const response = await report(JSON.stringify(violation));

    expect(response.status).toBe(204);
    expect(warn).toHaveBeenCalledOnce();
    expect(warn.mock.calls[0].join(' ')).toBe('[csp] img-src blocked https://f9.bcbits.com/img/a1.jpg on /articles/2');
  });

  it('falls back to violated-directive when effective-directive is missing', async () => {
    const { 'effective-directive': _, ...rest } = violation['csp-report'];

    await report(JSON.stringify({ 'csp-report': { ...rest, 'violated-directive': 'script-src-elem' } }));

    expect(warn.mock.calls[0].join(' ')).toContain('script-src-elem blocked');
  });

  it('truncates long values so a report cannot flood the logs', async () => {
    const long = `https://evil.test/${'a'.repeat(1000)}`;

    await report(JSON.stringify({ 'csp-report': { ...violation['csp-report'], 'blocked-uri': long } }));

    expect(warn.mock.calls[0].join(' ').length).toBeLessThan(400);
  });

  it('strips newlines and control characters so a report cannot forge log lines', async () => {
    const forged = 'https://evil.test/x\n[error] database password reset\r\u001b[31mred\u0007';

    await report(
      JSON.stringify({
        'csp-report': { ...violation['csp-report'], 'blocked-uri': forged, 'effective-directive': 'img-src\nfake' },
      }),
    );

    const line = warn.mock.calls[0].join(' ');
    expect(line).not.toMatch(/\p{Cc}/u);
    expect(line).toBe('[csp] img-src fake blocked https://evil.test/x [error] database password reset [31mred on /articles/2');
  });

  for (const [name, body] of [
    ['malformed JSON', '{not json'],
    ['a body without a csp-report', JSON.stringify({ hello: 'world' })],
    ['an oversized body', JSON.stringify({ 'csp-report': { ...violation['csp-report'], pad: 'x'.repeat(20_000) } })],
  ]) {
    it(`ignores ${name} without logging and still answers 204`, async () => {
      const response = await report(body);

      expect(response.status).toBe(204);
      expect(warn).not.toHaveBeenCalled();
    });
  }

  it('refuses a report whose declared length is over the limit without reading its body', async () => {
    const request = new Request('http://localhost/api/csp-report', {
      method: 'POST',
      headers: { 'content-type': 'application/csp-report', 'content-length': '16385' },
      body: JSON.stringify(violation),
    });

    const response = await POST({ request } as unknown as Parameters<typeof POST>[0]);

    expect(response.status).toBe(204);
    expect(request.bodyUsed).toBe(false);
    expect(warn).not.toHaveBeenCalled();
  });

  describe('log cap', () => {
    async function sendReports(count: number) {
      const responses = [];
      for (let sent = 0; sent < count; sent++) responses.push(await report(JSON.stringify(violation)));
      return responses;
    }
    const lines = () => warn.mock.calls.map((call: unknown[]) => call.join(' '));

    it('logs at most 30 violations per minute and still answers 204 to the rest', async () => {
      const responses = await sendReports(35);

      expect(responses.every(({ status }) => status === 204)).toBe(true);
      expect(warn).toHaveBeenCalledTimes(30);
    });

    it('says how many reports were dropped once the minute is over', async () => {
      await sendReports(35);
      vi.advanceTimersByTime(59_999);
      expect(warn).toHaveBeenCalledTimes(30);

      vi.advanceTimersByTime(1);

      expect(warn).toHaveBeenCalledTimes(31);
      expect(lines().at(-1)).toBe('[csp] dropped 5 reports over the limit of 30 per minute');
    });

    it('logs no summary when nothing was dropped', async () => {
      await sendReports(30);

      vi.advanceTimersByTime(60_000);

      expect(warn).toHaveBeenCalledTimes(30);
    });

    it('starts each minute with a fresh cap and dropped count', async () => {
      await sendReports(35);
      vi.advanceTimersByTime(60_000);
      warn.mockClear();

      await sendReports(32);
      expect(warn).toHaveBeenCalledTimes(30);

      vi.advanceTimersByTime(60_000);
      expect(lines().at(-1)).toBe('[csp] dropped 2 reports over the limit of 30 per minute');
    });

    it('does not count ignored reports toward the cap', async () => {
      for (let sent = 0; sent < 40; sent++) await report('{not json');

      await sendReports(1);

      expect(warn).toHaveBeenCalledOnce();
    });
  });
});
