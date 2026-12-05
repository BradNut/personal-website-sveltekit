import { describe, expect, it } from 'vitest';
import { shouldAnimateNavigation } from './view-transition';

const LINK = { shallow: false, type: 'link' } as const;
const CAN_ANIMATE = { supported: true, reducedMotion: false };

describe('shouldAnimateNavigation', () => {
  it('animates a regular navigation when the browser supports it', () => {
    expect(shouldAnimateNavigation(LINK, CAN_ANIMATE)).toBe(true);
    expect(shouldAnimateNavigation({ shallow: false, type: 'goto' }, CAN_ANIMATE)).toBe(true);
  });

  it('animates a shallow navigation that is not a goto', () => {
    expect(shouldAnimateNavigation({ shallow: true, type: 'popstate' }, CAN_ANIMATE)).toBe(true);
  });

  it('skips a shallow goto', () => {
    expect(shouldAnimateNavigation({ shallow: true, type: 'goto' }, CAN_ANIMATE)).toBe(false);
  });

  it('skips when the browser has no View Transitions', () => {
    expect(shouldAnimateNavigation(LINK, { supported: false, reducedMotion: false })).toBe(false);
  });

  it('skips when the reader prefers reduced motion', () => {
    expect(shouldAnimateNavigation(LINK, { supported: true, reducedMotion: true })).toBe(false);
  });
});
