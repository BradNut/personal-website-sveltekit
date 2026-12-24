import { afterEach, describe, expect, it, vi } from 'vitest';
import { whenIdle } from './when-idle.ts';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('whenIdle', () => {
  it('waits for an idle period, at most the timeout', () => {
    const requestIdleCallback = vi.fn().mockReturnValue(7);
    vi.stubGlobal('requestIdleCallback', requestIdleCallback);
    vi.stubGlobal('cancelIdleCallback', vi.fn());
    const callback = vi.fn();

    whenIdle(callback, 2000);

    expect(requestIdleCallback).toHaveBeenCalledWith(callback, { timeout: 2000 });
    expect(callback).not.toHaveBeenCalled();
  });

  it('cancels the idle callback', () => {
    const cancelIdleCallback = vi.fn();
    vi.stubGlobal('requestIdleCallback', vi.fn().mockReturnValue(7));
    vi.stubGlobal('cancelIdleCallback', cancelIdleCallback);

    whenIdle(vi.fn(), 2000)();

    expect(cancelIdleCallback).toHaveBeenCalledWith(7);
  });

  describe('without requestIdleCallback', () => {
    it('runs on the next task', () => {
      vi.useFakeTimers();
      const callback = vi.fn();

      whenIdle(callback, 2000);
      expect(callback).not.toHaveBeenCalled();
      vi.runAllTimers();

      expect(callback).toHaveBeenCalledOnce();
    });

    it('can be cancelled before it runs', () => {
      vi.useFakeTimers();
      const callback = vi.fn();

      whenIdle(callback, 2000)();
      vi.runAllTimers();

      expect(callback).not.toHaveBeenCalled();
    });
  });
});
