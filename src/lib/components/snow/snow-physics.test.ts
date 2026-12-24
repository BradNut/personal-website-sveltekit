import { describe, expect, it } from 'vitest';
import { advanceFlake, canvasScale, createFlake, type Flake, fieldSettings, frameStep, pushFlakes, pushKept, rescaleFlakes } from './snow-physics.ts';

const field = { width: 1000, height: 800 };
const MAX_PUSH_SPEED = 250;
const RADIUS = 120;

/** A still flake at (x, y) that neither falls nor drifts, unless overridden. */
const flakeAt = (x: number, y: number, overrides: Partial<Flake> = {}): Flake => ({
  x,
  y,
  r: 2,
  alpha: 1,
  fall: 0,
  drift: 0,
  vx: 0,
  vy: 0,
  ...overrides,
});

/** A Random that returns these values in turn. */
const sequence = (...values: number[]) => {
  let index = 0;
  return () => values[index++ % values.length];
};

describe('fieldSettings', () => {
  it('gives screens from 1024px wide more flakes and a larger push radius', () => {
    expect(fieldSettings(1024)).toEqual({ count: 100, pushRadius: 120 });
    expect(fieldSettings(1920)).toEqual({ count: 100, pushRadius: 120 });
  });

  it('gives narrower screens fewer flakes and a smaller push radius', () => {
    expect(fieldSettings(1023)).toEqual({ count: 50, pushRadius: 90 });
    expect(fieldSettings(0)).toEqual({ count: 50, pushRadius: 90 });
  });
});

describe('createFlake', () => {
  it('takes 15 s to fall the field at the slowest random draw and 40 s at the fastest', () => {
    expect(createFlake(field, 0, () => 0).fall).toBeCloseTo(800 / 15);
    expect(createFlake(field, 0, () => 0.999_999).fall).toBeCloseTo(800 / 40);
  });

  it('places the flake across the field at the given height, unpushed', () => {
    const flake = createFlake(field, -10, sequence(0.5, 0.25, 0.5, 0.75, 1));
    expect(flake).toMatchObject({ x: 250, y: -10, r: 2.75, alpha: 0.75, vx: 0, vy: 0 });
    expect(flake.drift).toBeCloseTo(4);
  });

  it('keeps size, opacity and drift in range', () => {
    for (const value of [0, 0.999_999]) {
      const flake = createFlake(field, 0, () => value);
      expect(flake.r).toBeGreaterThanOrEqual(0.5);
      expect(flake.r).toBeLessThan(5);
      expect(flake.alpha).toBeLessThan(1);
      expect(Math.abs(flake.drift)).toBeLessThanOrEqual(4);
    }
  });
});

describe('rescaleFlakes', () => {
  it('keeps each flake at the same relative spot and fall time', () => {
    const flake = flakeAt(500, 400, { fall: 40 });
    rescaleFlakes([flake], field, { width: 500, height: 1600 });
    expect(flake).toMatchObject({ x: 250, y: 800, fall: 80 });
  });

  it('leaves flakes alone when the old field had no size', () => {
    const flake = flakeAt(500, 400, { fall: 40 });
    rescaleFlakes([flake], { width: 0, height: 0 }, field);
    expect(flake).toMatchObject({ x: 500, y: 400, fall: 40 });
  });
});

describe('canvasScale', () => {
  it('uses the device pixel ratio, at most 2', () => {
    expect(canvasScale(field, 1)).toBe(1);
    expect(canvasScale(field, 1.5)).toBe(1.5);
    expect(canvasScale(field, 3)).toBe(2);
  });

  it('treats a missing ratio as 1', () => {
    expect(canvasScale(field, 0)).toBe(1);
  });

  it('lowers the scale so a huge field stays under 4 million canvas pixels', () => {
    const huge = { width: 5000, height: 4000 };
    const scale = canvasScale(huge, 2);
    expect(scale).toBeLessThan(1);
    expect(huge.width * scale * huge.height * scale).toBeCloseTo(4_000_000);
  });

  it('copes with an empty field', () => {
    expect(canvasScale({ width: 0, height: 0 }, 2)).toBe(2);
  });
});

describe('frameStep', () => {
  it('is the time since the last frame in seconds', () => {
    expect(frameStep(1016, 1000)).toBeCloseTo(0.016);
  });

  it('is capped at 50 ms after a long pause', () => {
    expect(frameStep(61_000, 1000)).toBe(0.05);
  });
});

describe('pushFlakes', () => {
  const pointer = { x: 100, y: 100 };
  /** Pushes the flakes as if the pointer just moved by `movement` to `pointer`. */
  const pushAfterMoving = (flakes: Flake[], movement: { x: number; y: number }) =>
    pushFlakes(flakes, pointer, { x: pointer.x - movement.x, y: pointer.y - movement.y }, RADIUS);

  it('pushes a nearby flake away from the pointer and along with its movement', () => {
    const flake = flakeAt(130, 100);
    pushAfterMoving([flake], { x: 0, y: 4 });
    expect(flake.vx).toBeGreaterThan(0); // away: the flake is to the right
    expect(flake.vy).toBeGreaterThan(0); // along: the pointer moved down
  });

  it('pushes closer flakes harder', () => {
    const near = flakeAt(110, 100);
    const far = flakeAt(200, 100);
    pushAfterMoving([near, far], { x: 0, y: 1 });
    expect(near.vx).toBeGreaterThan(far.vx);
  });

  it('leaves flakes beyond the radius alone', () => {
    const flake = flakeAt(221, 100);
    pushAfterMoving([flake], { x: 50, y: 50 });
    expect(flake).toMatchObject({ vx: 0, vy: 0 });
  });

  it('only drags a flake right under the pointer along with the movement', () => {
    const flake = flakeAt(100, 100);
    pushAfterMoving([flake], { x: 2, y: 0 });
    expect(flake.vx).toBe(6);
    expect(flake.vy).toBe(0);
  });

  it('caps a fast push at the maximum speed, keeping its direction', () => {
    const flake = flakeAt(100, 100);
    pushAfterMoving([flake], { x: 300, y: 400 });
    expect(Math.hypot(flake.vx, flake.vy)).toBeCloseTo(MAX_PUSH_SPEED);
    expect(flake.vx / flake.vy).toBeCloseTo(300 / 400);
  });

  it('leaves a push under the maximum speed as it is', () => {
    const flake = flakeAt(100, 100);
    pushAfterMoving([flake], { x: 30, y: 40 });
    expect(flake).toMatchObject({ vx: 90, vy: 120 });
  });

  it('pushes nothing when the pointer is still or not over the page', () => {
    const flake = flakeAt(110, 100);
    pushFlakes([flake], pointer, pointer, RADIUS);
    pushFlakes([flake], null, pointer, RADIUS);
    pushFlakes([flake], pointer, null, RADIUS);
    expect(flake).toMatchObject({ vx: 0, vy: 0 });
  });
});

describe('pushKept', () => {
  it('keeps 20% of the push after one second and all of it after none', () => {
    expect(pushKept(1)).toBeCloseTo(0.2);
    expect(pushKept(0)).toBe(1);
    expect(pushKept(0.5)).toBeCloseTo(Math.sqrt(0.2));
  });
});

describe('advanceFlake', () => {
  it('falls, drifts and glides on its decaying push', () => {
    const flake = flakeAt(500, 400, { fall: 20, drift: 4, vx: 10, vy: -10 });
    advanceFlake(flake, field, 0.5, 0.5);
    expect(flake).toMatchObject({ vx: 5, vy: -5, x: 504.5, y: 407.5 });
  });

  it('starts over above the top once it falls past the bottom', () => {
    const flake = flakeAt(500, 811, { vx: 30 });
    advanceFlake(flake, field, 0, 1, () => 0.5);
    expect(flake).toMatchObject({ y: -10, x: 500, vx: 0, vy: 0 });
  });

  it('starts over when pushed more than a field height above the top', () => {
    const flake = flakeAt(500, -801);
    advanceFlake(flake, field, 0, 1, () => 0.5);
    expect(flake.y).toBe(-10);
  });

  it('stays put just inside the vertical limits', () => {
    const low = flakeAt(500, 810);
    const high = flakeAt(500, -800);
    advanceFlake(low, field, 0, 1);
    advanceFlake(high, field, 0, 1);
    expect([low.y, high.y]).toEqual([810, -800]);
  });

  it('wraps across the sides', () => {
    const left = flakeAt(-11, 400);
    const right = flakeAt(1011, 400);
    advanceFlake(left, field, 0, 1);
    advanceFlake(right, field, 0, 1);
    expect([left.x, right.x]).toEqual([1009, -9]);
  });

  it('stays put just inside the side limits', () => {
    const left = flakeAt(-10, 400);
    const right = flakeAt(1010, 400);
    advanceFlake(left, field, 0, 1);
    advanceFlake(right, field, 0, 1);
    expect([left.x, right.x]).toEqual([-10, 1010]);
  });
});
