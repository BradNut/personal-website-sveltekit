import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import NewTabIndicator from './new-tab-indicator.svelte';

describe('NewTabIndicator', () => {
  it('renders a hidden-from-AT arrow and visually hidden announcement by default', () => {
    const { body } = render(NewTabIndicator, { props: {} });
    expect(body).toContain('aria-hidden="true"');
    expect(body).toContain('(opens in a new tab)');
  });

  it('renders only the arrow when announce is off', () => {
    const { body } = render(NewTabIndicator, { props: { announce: false } });
    expect(body).toContain('aria-hidden="true"');
    expect(body).not.toContain('(opens in a new tab)');
  });
});
