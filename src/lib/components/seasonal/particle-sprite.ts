import type { ParticleConfig, ParticleKind } from '#lib/constants/seasonal-effects.ts';
import { MAX_PIXEL_RATIO, type Particle } from './particle-physics.ts';

type Context = CanvasRenderingContext2D;

/** Draws one particle at its place, size and angle. */
export type Sprite = (ctx: Context, particle: Particle) => void;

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

/** A pumpkin about 2 units wide around the origin, stem up, with the grooves between its lobes cut out. */
function drawPumpkin(ctx: Context, color: string, stemColor: string): void {
  ctx.fillStyle = color;
  // The outer lobes, then the middle one that overlaps them
  for (const x of [-0.5, 0.5]) {
    ctx.beginPath();
    ctx.ellipse(x, 0.15, 0.48, 0.62, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.ellipse(0, 0.15, 0.42, 0.68, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.globalCompositeOperation = 'destination-out';
  ctx.lineCap = 'round';
  ctx.lineWidth = 0.07;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 0.16, -0.38);
    ctx.quadraticCurveTo(side * 0.5, 0.15, side * 0.16, 0.68);
    ctx.stroke();
  }
  ctx.globalCompositeOperation = 'source-over';

  ctx.strokeStyle = stemColor;
  ctx.lineWidth = 0.2;
  ctx.beginPath();
  ctx.moveTo(0, -0.45);
  ctx.quadraticCurveTo(0, -0.75, 0.18, -0.85);
  ctx.stroke();
}

/** Draws a shape once, onto a small offscreen canvas its sprite then copies every frame. */
function createStamp(maxRadius: number, drawShape: (ctx: Context) => void): HTMLCanvasElement {
  const stamp = document.createElement('canvas');
  // At the highest pixel ratio the field uses, so it stays sharp on every screen
  const unit = maxRadius * MAX_PIXEL_RATIO;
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

/** Draws a stamped kind's shape in the colors `readColor` gives its role tokens. */
function drawKind(ctx: Context, kind: Exclude<ParticleKind, { shape: 'circle' }>, readColor: (token: string) => string): void {
  const color = readColor(kind.color);
  if (kind.shape === 'acorn') drawAcorn(ctx, color, readColor(kind.capColor));
  else if (kind.shape === 'pumpkin') drawPumpkin(ctx, color, readColor(kind.stemColor));
  else drawLeaf(ctx, color);
}

/** The sprite for a kind of particle, in the colors `readColor` gives its role tokens. */
function createSprite(kind: ParticleKind, maxRadius: number, readColor: (token: string) => string): Sprite {
  if (kind.shape === 'circle') {
    const color = readColor(kind.color);
    // A filled circle is as cheap to draw as to copy, and stays round at half a pixel
    return (ctx, { x, y, r }) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    };
  }

  const stamp = createStamp(maxRadius, (ctx) => drawKind(ctx, kind, readColor));
  return (ctx, { x, y, r, angle }) => {
    const reach = r * STAMP_REACH;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.drawImage(stamp, -reach, -reach, 2 * reach, 2 * reach);
    ctx.restore();
  };
}

/** What a role token resolves to on the canvas right now. */
function readColor(canvas: HTMLCanvasElement, token: string): string {
  canvas.style.color = `var(${token})`;
  const { color } = getComputedStyle(canvas);
  canvas.style.removeProperty('color');
  return color;
}

/** One sprite per kind of particle, in the order of `kinds`, in the colors their role tokens have on the canvas right now. */
export function createSprites(canvas: HTMLCanvasElement, { kinds, radius }: ParticleConfig): Sprite[] {
  return kinds.map((kind) => createSprite(kind, radius.max, (token) => readColor(canvas, token)));
}
