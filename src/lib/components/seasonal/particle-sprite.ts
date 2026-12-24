import type { ParticleKind } from '#lib/constants/seasonal-effects.ts';
import type { Particle } from './particle-physics.ts';

type Context = CanvasRenderingContext2D;

/** Draws one particle at its place, size and angle. */
export type Sprite = (ctx: Context, particle: Particle) => void;

/** Stamps are drawn at the highest pixel ratio the field uses, so they stay sharp on every screen. */
const STAMP_SCALE = 2;
/** Room around the shape (in radii), so its soft edge isn't cut off. */
const STAMP_REACH = 1.1;

/** A leaf 2 units long around the origin, tip up, with its veins cut out. */
function drawLeaf(ctx: Context, color: string): void {
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, -1);
  ctx.bezierCurveTo(0.75, -0.55, 0.7, 0.35, 0, 0.65);
  ctx.bezierCurveTo(-0.7, 0.35, -0.75, -0.55, 0, -1);
  ctx.fill();

  // The stalk
  ctx.lineWidth = 0.1;
  ctx.beginPath();
  ctx.moveTo(0, 0.6);
  ctx.quadraticCurveTo(0.02, 0.8, 0.14, 0.95);
  ctx.stroke();

  ctx.globalCompositeOperation = 'destination-out';
  ctx.lineWidth = 0.06;
  ctx.beginPath();
  ctx.moveTo(0, -0.7);
  ctx.lineTo(0, 0.55);
  for (const y of [-0.3, 0, 0.3]) {
    ctx.moveTo(-0.3, y - 0.2);
    ctx.lineTo(0, y);
    ctx.lineTo(0.3, y - 0.2);
  }
  ctx.stroke();
}

/** An acorn 2 units long around the origin, cap up. */
function drawAcorn(ctx: Context, color: string, capColor: string): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-0.52, -0.2);
  ctx.bezierCurveTo(-0.55, 0.45, -0.2, 0.75, 0, 1);
  ctx.bezierCurveTo(0.2, 0.75, 0.55, 0.45, 0.52, -0.2);
  ctx.fill();

  ctx.fillStyle = capColor;
  ctx.strokeStyle = capColor;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-0.65, -0.12);
  ctx.bezierCurveTo(-0.65, -0.8, 0.65, -0.8, 0.65, -0.12);
  ctx.closePath();
  ctx.fill();
  ctx.lineWidth = 0.14;
  ctx.beginPath();
  ctx.moveTo(0, -0.55);
  ctx.lineTo(0.08, -0.9);
  ctx.stroke();
}

/** Draws a shape once, onto a small offscreen canvas its sprite then copies every frame. */
function createStamp(maxRadius: number, drawShape: (ctx: Context) => void): HTMLCanvasElement {
  const stamp = document.createElement('canvas');
  const unit = maxRadius * STAMP_SCALE;
  stamp.width = Math.ceil(2 * STAMP_REACH * unit);
  stamp.height = stamp.width;
  const ctx = stamp.getContext('2d');
  if (ctx) {
    ctx.translate(stamp.width / 2, stamp.height / 2);
    ctx.scale(unit, unit);
    drawShape(ctx);
  }
  return stamp;
}

/** The sprite for a kind of particle, in the colors `readColor` gives its role tokens. */
export function createSprite(kind: ParticleKind, maxRadius: number, readColor: (token: string) => string): Sprite {
  const color = readColor(kind.color);
  if (kind.shape === 'circle') {
    // A filled circle is as cheap to draw as to copy, and stays round at half a pixel
    return (ctx, { x, y, r }) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    };
  }

  const stamp =
    kind.shape === 'acorn'
      ? createStamp(maxRadius, (ctx) => drawAcorn(ctx, color, readColor(kind.capColor)))
      : createStamp(maxRadius, (ctx) => drawLeaf(ctx, color));
  return (ctx, { x, y, r, angle }) => {
    const reach = r * STAMP_REACH;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.drawImage(stamp, -reach, -reach, 2 * reach, 2 * reach);
    ctx.restore();
  };
}
