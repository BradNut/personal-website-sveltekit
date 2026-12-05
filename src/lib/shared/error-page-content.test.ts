import { describe, expect, it } from 'vitest';
import { getErrorPageContent } from './error-page-content.ts';

describe('getErrorPageContent', () => {
  it('explains a missing page', () => {
    expect(getErrorPageContent(404, 'Not Found')).toEqual({
      heading: 'Sorry page not found! 🤷🏼',
      message: "You just hit a route that doesn't exist.",
    });
  });

  it('asks the reader to try again after an unexpected error', () => {
    expect(getErrorPageContent(500, 'Internal Error')).toEqual({
      heading: 'Sorry an unexpected error occurred! 😿',
      message: 'Please try again later.',
    });
  });

  it('asks the reader to slow down when rate limited', () => {
    expect(getErrorPageContent(429, 'Too Many Requests')).toEqual({
      heading: 'Too many requests! 🐢',
      message: 'Please wait a moment and try again.',
    });
  });

  it('shows the status and error message for any other status', () => {
    expect(getErrorPageContent(403, 'Forbidden')).toEqual({
      heading: 'Sorry, something went wrong (403)',
      message: 'Forbidden',
    });
  });

  it('falls back to a generic message when the error has none', () => {
    expect(getErrorPageContent(503, undefined)).toEqual({
      heading: 'Sorry, something went wrong (503)',
      message: 'Please try again later.',
    });
    expect(getErrorPageContent(503, '  ')).toEqual({
      heading: 'Sorry, something went wrong (503)',
      message: 'Please try again later.',
    });
  });
});
