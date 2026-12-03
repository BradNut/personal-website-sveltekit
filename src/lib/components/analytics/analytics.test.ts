import { render } from 'svelte/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const env = vi.hoisted(() => ({ dev: false }));

vi.mock('$app/env', () => ({
  get dev() {
    return env.dev;
  },
}));

async function renderHead(dev: boolean) {
  env.dev = dev;
  const { default: Analytics } = await import('./index.svelte');
  return render(Analytics).head;
}

describe('Analytics', () => {
  beforeEach(() => {
    vi.resetModules();
  });

  it('loads the Umami script in production', async () => {
    const head = await renderHead(false);
    // Env values are inlined by the varlock plugin at build time; the e2e suite checks them.
    expect(head).toMatch(/<script[^>]*data-website-id=/);
  });

  it('does not load the Umami script in dev', async () => {
    const head = await renderHead(true);
    expect(head).not.toContain('<script');
  });
});
