import { canvasScale, type Field, type Particle, rescaleParticles } from './particle-physics.ts';

/**
 * Matches the field and the canvas's resolution to the canvas's size on the page, and moves the particles along.
 * Resizing clears the canvas. Returns whether the size changed: mobile address bars fire resize while scrolling
 * without changing it.
 */
export function fitCanvas(ctx: CanvasRenderingContext2D, field: Field, particles: Particle[]): boolean {
  const { canvas } = ctx;
  const next = { width: canvas.clientWidth, height: canvas.clientHeight };
  if (next.width === field.width && next.height === field.height) return false;
  rescaleParticles(particles, field, next);
  Object.assign(field, next);
  const scale = canvasScale(field, devicePixelRatio);
  canvas.width = Math.round(field.width * scale);
  canvas.height = Math.round(field.height * scale);
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  return true;
}
