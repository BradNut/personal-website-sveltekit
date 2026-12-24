import { describe, expect, it } from 'vitest';
import { SEASONAL_EFFECTS } from '#lib/constants/seasonal-effects.ts';
import {
  advanceParticle,
  canvasScale,
  createParticle,
  fieldSettings,
  frameStep,
  type Particle,
  pushKept,
  pushParticles,
  rescaleParticles,
} from './particle-physics.ts';

const snow = SEASONAL_EFFECTS.snow.particles;
const leaves = SEASONAL_EFFECTS.leaves.particles;
const field = { width: 1000, height: 800 };
const MAX_PUSH_SPEED = 250;
const RADIUS = 120;

/** A still flake at (x, y) that neither falls nor drifts, unless overridden. */
const particleAt = (x: number, y: number, overrides: Partial<Particle> = {}): Particle => ({
  x,
  y,
  r: 2,
  alpha: 1,
  fall: 0,
  drift: 0,
  vx: 0,
  vy: 0,
  kind: 0,
  sway: 0,
  phase: 0,
  angle: 0,
  spin: 0,
  ...overrides,
});

/** A Random that returns these values in turn. */
const sequence = (...values: number[]) => {
  let index = 0;
  return () => values[index++ % values.length];
};

describe('fieldSettings', () => {
  it('gives screens from 1024px wide more flakes and a larger push radius', () => {
    expect(fieldSettings(1024, snow)).toEqual({ count: 100, pushRadius: 120 });
    expect(fieldSettings(1920, snow)).toEqual({ count: 100, pushRadius: 120 });
  });

  it('gives narrower screens fewer flakes and a smaller push radius', () => {
    expect(fieldSettings(1023, snow)).toEqual({ count: 50, pushRadius: 90 });
    expect(fieldSettings(0, snow)).toEqual({ count: 50, pushRadius: 90 });
  });
});

describe('createParticle', () => {
  it('takes 15 s to fall the field at the slowest random draw and 40 s at the fastest', () => {
    expect(createParticle(field, snow, 0, () => 0).fall).toBeCloseTo(800 / 15);
    expect(createParticle(field, snow, 0, () => 0.999_999).fall).toBeCloseTo(800 / 40);
  });

  it('places the flake across the field at the given height, unpushed', () => {
    const flake = createParticle(field, snow, -10, sequence(0.5, 0.25, 0.5, 0.75, 1));
    expect(flake).toMatchObject({ x: 250, y: -10, r: 2.75, alpha: 0.75, vx: 0, vy: 0 });
    expect(flake.drift).toBeCloseTo(4);
  });

  it('keeps size, opacity and drift in range', () => {
    for (const value of [0, 0.999_999]) {
      const flake = createParticle(field, snow, 0, () => value);
      expect(flake.r).toBeGreaterThanOrEqual(0.5);
      expect(flake.r).toBeLessThan(5);
      expect(flake.alpha).toBeLessThan(1);
      expect(Math.abs(flake.drift)).toBeLessThanOrEqual(4);
    }
  });
});

describe('createParticle for the leaves', () => {
  it('picks each kind as often as its weight', () => {
    // The kind is the last random draw: three leaf colors weigh 3 each, the acorn 1
    const kindFor = (draw: number) => createParticle(field, leaves, 0, sequence(0, 0, 0, 0, 0, 0, 0, 0, 0, draw)).kind;
    expect([0, 0.29, 0.31, 0.59, 0.61, 0.89, 0.91, 0.999_999].map(kindFor)).toEqual([0, 0, 1, 1, 2, 2, 3, 3]);
  });

  it('spins either way and always sways', () => {
    const slow = createParticle(field, leaves, 0, () => 0);
    const fast = createParticle(field, leaves, 0, () => 0.999_999);
    expect(slow.spin).toBeLessThan(0);
    expect(fast.spin).toBeGreaterThan(0);
    expect(slow.sway).toBeGreaterThan(0);
  });

  it('never sways or spins the snow', () => {
    for (const value of [0, 0.999_999]) {
      const flake = createParticle(field, snow, 0, () => value);
      expect(flake.sway).toBe(0);
      expect(Math.abs(flake.spin)).toBe(0);
    }
  });
});

describe('rescaleParticles', () => {
  it('keeps each flake at the same relative spot and fall time', () => {
    const flake = particleAt(500, 400, { fall: 40 });
    rescaleParticles([flake], field, { width: 500, height: 1600 });
    expect(flake).toMatchObject({ x: 250, y: 800, fall: 80 });
  });

  it('leaves flakes alone when the old field had no size', () => {
    const flake = particleAt(500, 400, { fall: 40 });
    rescaleParticles([flake], { width: 0, height: 0 }, field);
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

describe('pushParticles', () => {
  const pointer = { x: 100, y: 100 };
  /** Pushes the flakes as if the pointer just moved by `movement` to `pointer`. */
  const pushAfterMoving = (flakes: Particle[], movement: { x: number; y: number }) =>
    pushParticles(flakes, pointer, { x: pointer.x - movement.x, y: pointer.y - movement.y }, RADIUS);

  it('pushes a nearby flake away from the pointer and along with its movement', () => {
    const flake = particleAt(130, 100);
    pushAfterMoving([flake], { x: 0, y: 4 });
    expect(flake.vx).toBeGreaterThan(0); // away: the flake is to the right
    expect(flake.vy).toBeGreaterThan(0); // along: the pointer moved down
  });

  it('pushes closer flakes harder', () => {
    const near = particleAt(110, 100);
    const far = particleAt(200, 100);
    pushAfterMoving([near, far], { x: 0, y: 1 });
    expect(near.vx).toBeGreaterThan(far.vx);
  });

  it('leaves flakes beyond the radius alone', () => {
    const flake = particleAt(221, 100);
    pushAfterMoving([flake], { x: 50, y: 50 });
    expect(flake).toMatchObject({ vx: 0, vy: 0 });
  });

  it('only drags a flake right under the pointer along with the movement', () => {
    const flake = particleAt(100, 100);
    pushAfterMoving([flake], { x: 2, y: 0 });
    expect(flake.vx).toBe(6);
    expect(flake.vy).toBe(0);
  });

  it('caps a fast push at the maximum speed, keeping its direction', () => {
    const flake = particleAt(100, 100);
    pushAfterMoving([flake], { x: 300, y: 400 });
    expect(Math.hypot(flake.vx, flake.vy)).toBeCloseTo(MAX_PUSH_SPEED);
    expect(flake.vx / flake.vy).toBeCloseTo(300 / 400);
  });

  it('leaves a push under the maximum speed as it is', () => {
    const flake = particleAt(100, 100);
    pushAfterMoving([flake], { x: 30, y: 40 });
    expect(flake).toMatchObject({ vx: 90, vy: 120 });
  });

  it('pushes nothing when the pointer is still or not over the page', () => {
    const flake = particleAt(110, 100);
    pushParticles([flake], pointer, pointer, RADIUS);
    pushParticles([flake], null, pointer, RADIUS);
    pushParticles([flake], pointer, null, RADIUS);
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

describe('advanceParticle', () => {
  it('falls, drifts and glides on its decaying push', () => {
    const flake = particleAt(500, 400, { fall: 20, drift: 4, vx: 10, vy: -10 });
    advanceParticle(flake, field, snow, 0.5, 0.5);
    expect(flake).toMatchObject({ vx: 5, vy: -5, x: 504.5, y: 407.5 });
  });

  it('starts over above the top once it falls past the bottom', () => {
    const flake = particleAt(500, 811, { vx: 30 });
    advanceParticle(flake, field, snow, 0, 1, () => 0.5);
    expect(flake).toMatchObject({ y: -10, x: 500, vx: 0, vy: 0 });
  });

  it('starts over when pushed more than a field height above the top', () => {
    const flake = particleAt(500, -801);
    advanceParticle(flake, field, snow, 0, 1, () => 0.5);
    expect(flake.y).toBe(-10);
  });

  it('stays put just inside the vertical limits', () => {
    const low = particleAt(500, 810);
    const high = particleAt(500, -800);
    advanceParticle(low, field, snow, 0, 1);
    advanceParticle(high, field, snow, 0, 1);
    expect([low.y, high.y]).toEqual([810, -800]);
  });

  it('wraps across the sides', () => {
    const left = particleAt(-11, 400);
    const right = particleAt(1011, 400);
    advanceParticle(left, field, snow, 0, 1);
    advanceParticle(right, field, snow, 0, 1);
    expect([left.x, right.x]).toEqual([1009, -9]);
  });

  it('stays put just inside the side limits', () => {
    const left = particleAt(-10, 400);
    const right = particleAt(1010, 400);
    advanceParticle(left, field, snow, 0, 1);
    advanceParticle(right, field, snow, 0, 1);
    expect([left.x, right.x]).toEqual([-10, 1010]);
  });

  it('turns by its spin', () => {
    const leaf = particleAt(500, 400, { angle: 1, spin: -2 });
    advanceParticle(leaf, field, leaves, 0.25, 1);
    expect(leaf.angle).toBeCloseTo(0.5);
  });

  it('sways to one side, then back to where it was after a full swing', () => {
    const leaf = particleAt(500, 400, { sway: 30 });
    const xs: number[] = [];
    for (let i = 0; i < leaves.sway.seconds * 100; i++) {
      advanceParticle(leaf, field, leaves, 0.01, 1);
      xs.push(leaf.x);
    }
    expect(Math.max(...xs)).toBeGreaterThan(510);
    expect(Math.min(...xs)).toBeLessThan(490);
    expect(leaf.x).toBeCloseTo(500, 0);
  });

  it('keeps a large particle until all of it has left the field', () => {
    const leaf = particleAt(500, 800 + 2 * leaves.radius.max);
    advanceParticle(leaf, field, leaves, 0, 1);
    expect(leaf.y).toBeGreaterThan(800);
    leaf.y += 1;
    advanceParticle(leaf, field, leaves, 0, 1);
    expect(leaf.y).toBe(-2 * leaves.radius.max);
  });
});
