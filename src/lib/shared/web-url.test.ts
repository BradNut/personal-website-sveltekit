import { describe, expect, it } from 'vitest';
import { parseWebUrl } from './web-url.ts';

describe('parseWebUrl', () => {
  it.each(['http://example.com/post', 'https://example.com/post?a=1#top'])('parses %s', (value) => {
    expect(parseWebUrl(value)?.href).toBe(value);
  });

  it.each(['javascript:alert(1)', 'data:text/html,hi', 'ftp://example.com/', 'mailto:me@example.com', 'https://', '//example.com/post', '/post', ''])(
    'rejects "%s"',
    (value) => {
      expect(parseWebUrl(value)).toBeNull();
    },
  );
});
