/*
 * The snow's physics, kept apart from the canvas so it can be tested. Adapted from the canvas snow on Synology's
 * DSM 7.4 software spec pages (see snow-field.svelte).
 */

export type Flake = { x: number; y: number; r: number; alpha: number; fall: number; drift: number; vx: number; vy: number };
export type Point = { x: number; y: number };
/** The size of the area the snow falls in (CSS px). */
export type Field = { width: number; height: number };
/** A source of random numbers in [0, 1), like Math.random; injectable for tests. */
export type Random = () => number;

/** Screens at least this wide get the larger flake count and push radius. */
const WIDE_SCREEN = 1024;
const FLAKES = { wide: 100, narrow: 50 } as const;
/** How far from the pointer (px) flakes get pushed. */
const PUSH_RADIUS = { wide: 120, narrow: 90 } as const;
/** How strongly flakes follow the pointer's movement, and how strongly they're pushed away from it. */
const DRAG = 3;
const REPEL = 10;
/** The fastest (px/s) a push can send a flake, so a quick swipe doesn't fling the snow off screen. */
const MAX_PUSH_SPEED = 250;
/** The share of its push speed a flake keeps after one second: it glides, then falls again. */
const PUSH_KEPT_PER_SECOND = 0.2;
/** Seconds a flake takes to fall one screen height, at random between these. */
const FALL_SECONDS = { min: 15, max: 40 } as const;
/** The longest frame step (s), so a flake doesn't jump after the tab was in the background. */
const MAX_FRAME_STEP = 0.05;
/** The most canvas pixels drawn (about 16 MB); larger screens get a lower resolution. */
const MAX_CANVAS_PIXELS = 4_000_000;
/** The highest device pixel ratio drawn at. */
const MAX_PIXEL_RATIO = 2;
/** How far (px) past an edge a flake may go before it wraps or starts over. */
const EDGE = 10;

/** How many flakes fall, and how far the pointer pushes them, for a field of this width. */
export function fieldSettings(width: number): { count: number; pushRadius: number } {
  const wide = width >= WIDE_SCREEN;
  return { count: wide ? FLAKES.wide : FLAKES.narrow, pushRadius: wide ? PUSH_RADIUS.wide : PUSH_RADIUS.narrow };
}

/** A new flake at height `y`, somewhere across the field, not yet pushed. */
export function createFlake(field: Field, y: number, random: Random = Math.random): Flake {
  const fallSeconds = FALL_SECONDS.min + random() * (FALL_SECONDS.max - FALL_SECONDS.min);
  return {
    x: random() * field.width,
    y,
    r: 0.5 + random() * 4.5,
    alpha: random(),
    fall: field.height / fallSeconds,
    drift: (random() - 0.5) * 8,
    vx: 0,
    vy: 0,
  };
}

/** Moves the flakes to the same relative spots in a resized field, keeping their fall time. */
export function rescaleFlakes(flakes: Flake[], from: Field, to: Field): void {
  if (from.width <= 0 || from.height <= 0) return;
  const scaleX = to.width / from.width;
  const scaleY = to.height / from.height;
  for (const flake of flakes) {
    flake.x *= scaleX;
    flake.y *= scaleY;
    flake.fall *= scaleY;
  }
}

/** The canvas pixels per CSS px: the device's ratio, at most 2, and lower when the field would exceed the pixel cap. */
export function canvasScale(field: Field, devicePixelRatio: number): number {
  const area = Math.max(field.width * field.height, 1);
  return Math.min(devicePixelRatio || 1, MAX_PIXEL_RATIO, Math.sqrt(MAX_CANVAS_PIXELS / area));
}

/** Seconds since the last frame, capped so a flake doesn't jump after the tab was in the background. */
export function frameStep(now: number, lastTime: number): number {
  return Math.min((now - lastTime) / 1000, MAX_FRAME_STEP);
}

/** How far the pointer moved since the last frame, or null when it didn't move or isn't over the page. */
function pointerMovement(pointer: Point | null, lastPointer: Point | null): Point | null {
  if (!pointer || !lastPointer) return null;
  const movement = { x: pointer.x - lastPointer.x, y: pointer.y - lastPointer.y };
  return Math.hypot(movement.x, movement.y) > 0 ? movement : null;
}

/** Slows a flake's push to MAX_PUSH_SPEED, keeping its direction. */
function capPushSpeed(flake: Flake): void {
  const speed = Math.hypot(flake.vx, flake.vy);
  if (speed <= MAX_PUSH_SPEED) return;
  flake.vx *= MAX_PUSH_SPEED / speed;
  flake.vy *= MAX_PUSH_SPEED / speed;
}

/**
 * Pushes one flake within `radius` of the pointer: along with the pointer's movement and away from the pointer,
 * both stronger the closer it is.
 */
function pushFlake(flake: Flake, pointer: Point, movement: Point, radius: number): void {
  const offsetX = flake.x - pointer.x;
  const offsetY = flake.y - pointer.y;
  const distance = Math.hypot(offsetX, offsetY);
  if (distance > radius) return;
  const power = 1 - distance / radius;
  // A flake right under the pointer has no direction away from it, so it only follows the movement
  const away = distance || 1;
  flake.vx += movement.x * power * DRAG + (offsetX / away) * power * REPEL;
  flake.vy += movement.y * power * DRAG + (offsetY / away) * power * REPEL;
  capPushSpeed(flake);
}

/** Pushes the flakes near the pointer if it moved since the last frame. */
export function pushFlakes(flakes: Flake[], pointer: Point | null, lastPointer: Point | null, radius: number): void {
  const movement = pointerMovement(pointer, lastPointer);
  if (!pointer || !movement) return;
  for (const flake of flakes) pushFlake(flake, pointer, movement, radius);
}

/** The share of push speed a flake keeps over a step of `step` seconds. */
export function pushKept(step: number): number {
  return PUSH_KEPT_PER_SECOND ** step;
}

/** Whether a flake has fallen past the bottom, or been pushed more than a field height above the top. */
function leftField(flake: Flake, field: Field): boolean {
  return flake.y > field.height + EDGE || flake.y < -field.height;
}

/** The x of a flake that went past a side, moved in from the other side; any other x unchanged. */
function wrapAcross(x: number, width: number): number {
  if (x < -EDGE) return x + width + 2 * EDGE;
  if (x > width + EDGE) return x - (width + 2 * EDGE);
  return x;
}

/** Moves a flake one step and keeps it in the field: it wraps across the sides and starts over above the top. */
export function advanceFlake(flake: Flake, field: Field, step: number, kept: number, random: Random = Math.random): void {
  flake.vx *= kept;
  flake.vy *= kept;
  flake.x += (flake.drift + flake.vx) * step;
  flake.y += (flake.fall + flake.vy) * step;
  if (leftField(flake, field)) Object.assign(flake, createFlake(field, -EDGE, random));
  flake.x = wrapAcross(flake.x, field.width);
}
