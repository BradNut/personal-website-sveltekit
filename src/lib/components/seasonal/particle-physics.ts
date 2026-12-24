/*
 * The particles' physics, kept apart from the canvas so it can be tested. Adapted from the canvas snow on Synology's
 * DSM 7.4 software spec pages (see particle-field.svelte).
 */
import type { ParticleConfig } from '#lib/constants/seasonal-effects.ts';

export interface Particle {
  x: number;
  y: number;
  /** The radius: half the particle's length. */
  r: number;
  alpha: number;
  fall: number;
  drift: number;
  /** The push's speed. */
  vx: number;
  vy: number;
  /** The index of its kind in the effect's `kinds`. */
  kind: number;
  /** The sway's top speed, and where in its swing the particle is (radians). */
  sway: number;
  phase: number;
  /** Its rotation (radians), and how fast that changes. */
  angle: number;
  spin: number;
}
export type Point = { x: number; y: number };
/** The size of the area the particles fall in (CSS px). */
export type Field = { width: number; height: number };
/** A source of random numbers in [0, 1), like Math.random; injectable for tests. */
export type Random = () => number;

/** Screens at least this wide get the larger particle count and push radius. */
const WIDE_SCREEN = 1024;
/** How far from the pointer (px) particles get pushed. */
const PUSH_RADIUS = { wide: 120, narrow: 90 } as const;
/** How strongly particles follow the pointer's movement, and how strongly they're pushed away from it. */
const DRAG = 3;
const REPEL = 10;
/** The fastest (px/s) a push can send a particle, so a quick swipe doesn't fling particles off screen. */
const MAX_PUSH_SPEED = 250;
/** The share of its push speed a particle keeps after one second: it glides, then falls again. */
const PUSH_KEPT_PER_SECOND = 0.2;
/** The longest frame step (s), so a particle doesn't jump after the tab was in the background. */
export const MAX_FRAME_STEP = 0.05;
/** The most canvas pixels drawn (about 16 MB); larger screens get a lower resolution. */
const MAX_CANVAS_PIXELS = 4_000_000;
/** The highest device pixel ratio drawn at. */
export const MAX_PIXEL_RATIO = 2;

const FULL_TURN = Math.PI * 2;

/** How many particles fall, and how far the pointer pushes them, for a field of this width. */
export function fieldSettings(width: number, { count }: ParticleConfig): { count: number; pushRadius: number } {
  const size = width >= WIDE_SCREEN ? 'wide' : 'narrow';
  return { count: count[size], pushRadius: PUSH_RADIUS[size] };
}

/** How far (px) past an edge a particle may go before it wraps or starts over: enough to be fully out of sight. */
function edgeOf({ radius }: ParticleConfig): number {
  return 2 * radius.max;
}

/** The index of a random kind, each as likely as its weight. */
function pickKind(kinds: ParticleConfig['kinds'], random: Random): number {
  let left = random() * kinds.reduce((total, kind) => total + kind.weight, 0);
  for (const [index, kind] of kinds.entries()) {
    left -= kind.weight;
    if (left < 0) return index;
  }
  return 0;
}

/** A new particle at height `y`, somewhere across the field, not yet pushed. */
export function createParticle(field: Field, config: ParticleConfig, y: number, random: Random = Math.random): Particle {
  const between = ({ min, max }: { min: number; max: number }) => min + random() * (max - min);
  const eitherWay = (max: number) => (random() - 0.5) * 2 * max;
  return {
    fall: field.height / between(config.fallSeconds),
    x: random() * field.width,
    y,
    r: between(config.radius),
    alpha: between(config.alpha),
    drift: eitherWay(config.maxDrift),
    vx: 0,
    vy: 0,
    sway: between(config.sway.speed),
    phase: random() * FULL_TURN,
    angle: random() * FULL_TURN,
    spin: eitherWay(config.maxSpin),
    kind: pickKind(config.kinds, random),
  };
}

/** Moves the particles to the same relative spots in a resized field, keeping their fall time. */
export function rescaleParticles(particles: Particle[], from: Field, to: Field): void {
  if (from.width <= 0 || from.height <= 0) return;
  const scaleX = to.width / from.width;
  const scaleY = to.height / from.height;
  for (const particle of particles) {
    particle.x *= scaleX;
    particle.y *= scaleY;
    particle.fall *= scaleY;
  }
}

/** The canvas pixels per CSS px: the device's ratio, at most 2, and lower when the field would exceed the pixel cap. */
export function canvasScale(field: Field, devicePixelRatio: number): number {
  const area = Math.max(field.width * field.height, 1);
  return Math.min(devicePixelRatio || 1, MAX_PIXEL_RATIO, Math.sqrt(MAX_CANVAS_PIXELS / area));
}

/** Seconds since the last frame, capped so a particle doesn't jump after the tab was in the background. */
export function frameStep(now: number, lastTime: number): number {
  return Math.min((now - lastTime) / 1000, MAX_FRAME_STEP);
}

/** How far the pointer moved since the last frame, or null when it didn't move or isn't over the page. */
function pointerMovement(pointer: Point | null, lastPointer: Point | null): Point | null {
  if (!pointer || !lastPointer) return null;
  const movement = { x: pointer.x - lastPointer.x, y: pointer.y - lastPointer.y };
  return Math.hypot(movement.x, movement.y) > 0 ? movement : null;
}

/** Slows a particle's push to MAX_PUSH_SPEED, keeping its direction. */
function capPushSpeed(particle: Particle): void {
  const speed = Math.hypot(particle.vx, particle.vy);
  if (speed <= MAX_PUSH_SPEED) return;
  particle.vx *= MAX_PUSH_SPEED / speed;
  particle.vy *= MAX_PUSH_SPEED / speed;
}

/**
 * Pushes one particle within `radius` of the pointer: along with the pointer's movement and away from the pointer,
 * both stronger the closer it is.
 */
function pushParticle(particle: Particle, pointer: Point, movement: Point, radius: number): void {
  const offsetX = particle.x - pointer.x;
  const offsetY = particle.y - pointer.y;
  const distance = Math.hypot(offsetX, offsetY);
  if (distance > radius) return;
  const power = 1 - distance / radius;
  // A particle right under the pointer has no direction away from it, so it only follows the movement
  const away = distance || 1;
  particle.vx += movement.x * power * DRAG + (offsetX / away) * power * REPEL;
  particle.vy += movement.y * power * DRAG + (offsetY / away) * power * REPEL;
  capPushSpeed(particle);
}

/** Pushes the particles near the pointer if it moved since the last frame. */
export function pushParticles(particles: Particle[], pointer: Point | null, lastPointer: Point | null, radius: number): void {
  const movement = pointerMovement(pointer, lastPointer);
  if (!pointer || !movement) return;
  for (const particle of particles) pushParticle(particle, pointer, movement, radius);
}

/** The share of push speed a particle keeps over a step of `step` seconds. */
export function pushKept(step: number): number {
  return PUSH_KEPT_PER_SECOND ** step;
}

/** Whether a particle has fallen past the bottom, or been pushed more than a field height above the top. */
function leftField(particle: Particle, field: Field, edge: number): boolean {
  return particle.y > field.height + edge || particle.y < -field.height;
}

/** The x of a particle that went past a side, moved in from the other side; any other x unchanged. */
function wrapAcross(x: number, width: number, edge: number): number {
  if (x < -edge) return x + width + 2 * edge;
  if (x > width + edge) return x - (width + 2 * edge);
  return x;
}

/** Moves a particle one step and keeps it in the field: it wraps across the sides and starts over above the top. */
export function advanceParticle(
  particle: Particle,
  field: Field,
  config: ParticleConfig,
  step: number,
  kept: number,
  random: Random = Math.random,
): void {
  const edge = edgeOf(config);
  particle.vx *= kept;
  particle.vy *= kept;
  particle.phase += (step / config.sway.seconds) * FULL_TURN;
  particle.angle += particle.spin * step;
  particle.x += (particle.drift + particle.vx + particle.sway * Math.cos(particle.phase)) * step;
  particle.y += (particle.fall + particle.vy) * step;
  if (leftField(particle, field, edge)) Object.assign(particle, createParticle(field, config, -edge, random));
  particle.x = wrapAcross(particle.x, field.width, edge);
}
