import { type ParticleConfig, SEASONAL_EFFECTS } from './seasonal-effects.ts';

const { leaves } = SEASONAL_EFFECTS;

/** The push demo's leaves: the Autumn leaves without the acorns, with settings for a small box. */
export const PUSH_DEMO_PARTICLES = {
  ...leaves.particles,
  kinds: leaves.particles.kinds.filter(({ shape }) => shape === 'leaf'),
  // The box is a phone's width or the text column's, both narrow
  count: { wide: 12, narrow: 12 },
  // Fall speed is the box's height divided by this. At 28rem high, leaves fall at 31 to 56 px/s, as they do on a full screen.
  fallSeconds: { min: 5, max: 9 },
} as const satisfies ParticleConfig;

/** How far from the pointer (CSS px) the demo's leaves get pushed; the page-wide effect's radius would fill the box. */
export const PUSH_DEMO_RADIUS = 60;
