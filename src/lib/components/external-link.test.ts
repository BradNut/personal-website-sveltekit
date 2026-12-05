import { ExternalLink as ExternalLinkIcon } from '@lucide/svelte';
import type { ComponentProps, Snippet } from 'svelte';
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import type { ProjectLink } from '#lib/types/external-link-type.ts';
import type { ExternalLinkType } from '#lib/types/external-link-types.ts';
import ExternalLink from './external-link.svelte';

function renderWithLocation(location?: 'top' | 'bottom' | 'left' | 'right') {
  const props: ExternalLinkType & { iconSize?: number } = {
    linkData: { href: 'https://example.com', ariaLabel: 'Test' },
    textData: { showIcon: false, text: 'Link', location },
  };
  const { body } = render(ExternalLink, { props });
  return body;
}

const svgSnippet = (() => {}) as unknown as Snippet;

/**
 * `render()` types props as `Omit<Props, ...>`, which collapses this component's union props to their
 * shared keys, so an inline `{ projectLink }` is rejected. Annotating with the component's own props keeps it type-checked.
 */
function renderProjectLink(projectLink: ProjectLink) {
  const props: ComponentProps<typeof ExternalLink> = { projectLink };
  return render(ExternalLink, { props });
}

describe('ExternalLink textLocationClass', () => {
  it('applies text-top class for top location', () => {
    const html = renderWithLocation('top');
    expect(html).toContain('text-top');
  });

  it('applies text-bottom class for bottom location', () => {
    const html = renderWithLocation('bottom');
    expect(html).toContain('text-bottom');
  });

  it('applies text-left class for left location', () => {
    const html = renderWithLocation('left');
    expect(html).toContain('text-left');
  });

  it('applies text-right class for right location', () => {
    const html = renderWithLocation('right');
    expect(html).toContain('text-right');
  });

  it('defaults to text-left when no location provided', () => {
    const html = renderWithLocation();
    expect(html).toContain('text-left');
  });
});

describe('ExternalLink title attribute', () => {
  it('omits title when it matches the link name before the new-tab announcement', () => {
    const props: ExternalLinkType & { iconSize?: number } = {
      linkData: {
        href: 'https://example.com',
        ariaLabel: 'Contact through LinkedIn',
        title: 'Open Contact through LinkedIn externally',
      },
      textData: { showIcon: true },
    };
    const { body } = render(ExternalLink, { props });
    expect(body).toContain('aria-label="Open Contact through LinkedIn externally (opens in a new tab)"');
    expect(body).not.toContain('title=');
  });

  it('keeps title when it differs from the aria-label', () => {
    const props: ExternalLinkType & { iconSize?: number } = {
      linkData: {
        href: 'https://example.com',
        ariaLabel: 'Example',
        title: 'A different title',
      },
      textData: { showIcon: true },
    };
    const { body } = render(ExternalLink, { props });
    expect(body).toContain('title="A different title"');
  });
});

describe('ExternalLink with ProjectLink prop', () => {
  it('renders an inline svg for a snippet icon', () => {
    const projectLink: ProjectLink = {
      ariaLabel: 'GitHub repo',
      href: 'https://github.com/example/repo',
      icon: { type: 'svg', icon: svgSnippet },
      showIcon: true,
      text: 'GitHub repository',
    };
    const { body } = renderProjectLink(projectLink);
    expect(body).toContain('<svg');
  });

  it('renders a Lucide component icon without treating it as a snippet', () => {
    const projectLink: ProjectLink = {
      ariaLabel: 'View live site',
      href: 'https://example.com',
      icon: { type: 'icon', icon: ExternalLinkIcon },
      showIcon: true,
      text: 'View Site',
    };
    const { body } = renderProjectLink(projectLink);
    expect(body).toContain('lucide-icon');
    expect(body).not.toContain('viewBox="0 0 24 24" xmlns=');
  });

  it('renders default ExternalLink icon when no icon provided', () => {
    const projectLink: ProjectLink = {
      ariaLabel: 'Link',
      href: 'https://example.com',
      showIcon: true,
      text: 'Link',
    };
    const { body } = renderProjectLink(projectLink);
    expect(body).toContain('href="https://example.com"');
    expect(body).toContain('aria-label');
  });
});

describe('ExternalLink new-tab hint', () => {
  function renderLink(linkData: ExternalLinkType['linkData']) {
    const props: ExternalLinkType & { iconSize?: number } = {
      linkData,
      textData: { showIcon: false, text: 'Example', location: 'left' },
    };
    return render(ExternalLink, { props }).body;
  }

  it('shows a hidden-from-AT indicator and announces the new tab for target="_blank"', () => {
    const body = renderLink({ href: 'https://example.com', ariaLabel: 'Example', target: '_blank' });
    expect(body).toContain('aria-label="Open Example externally (opens in a new tab)"');
    expect(body).toContain('new-tab-indicator');
  });

  it('shows no indicator or announcement for a same-tab link', () => {
    const body = renderLink({ href: '/about', ariaLabel: 'About', target: '_self' });
    expect(body).toContain('aria-label="Open About externally"');
    expect(body).toContain('target="_self"');
    expect(body).not.toContain('new-tab-indicator');
    expect(body).not.toContain('opens in a new tab');
  });

  it('treats a link with no target as opening in a new tab', () => {
    const body = renderLink({ href: 'https://example.com', ariaLabel: 'Example' });
    expect(body).toContain('target="_blank"');
    expect(body).toContain('(opens in a new tab)');
    expect(body).toContain('new-tab-indicator');
  });

  it('adds noreferrer to a new-tab link whose rel omits it', () => {
    const body = renderLink({ href: 'https://example.com', ariaLabel: 'Example', target: '_blank', rel: 'me' });
    expect(body).toContain('rel="me noopener noreferrer"');
  });

  it("keeps a same-tab link's rel as given", () => {
    const body = renderLink({ href: '/about', ariaLabel: 'About', target: '_self', rel: 'me' });
    expect(body).toContain('rel="me"');
  });

  it('gives project links noreferrer and the new-tab hint', () => {
    const { body } = renderProjectLink({ ariaLabel: 'Repo', href: 'https://github.com/x/y', showIcon: true, text: 'Repo' });
    expect(body).toContain('rel="noopener noreferrer"');
    expect(body).toContain('(opens in a new tab)');
  });

  it('renders the text when no location is given', () => {
    const props: ExternalLinkType & { iconSize?: number } = {
      linkData: { href: 'https://example.com', ariaLabel: 'Example' },
      textData: { text: 'cocktails', showIcon: false },
    };
    const { body } = render(ExternalLink, { props });
    expect(body).toMatch(/>\s*cocktails/);
  });

  it('skips the arrow when the default external-link icon already shows, but still announces', () => {
    const props: ExternalLinkType & { iconSize?: number } = {
      linkData: { href: 'https://example.com', ariaLabel: 'Example' },
      textData: { text: 'Example', showIcon: true, location: 'left' },
    };
    const { body } = render(ExternalLink, { props });
    expect(body).not.toContain('new-tab-indicator');
    expect(body).toContain('(opens in a new tab)');
  });

  it('keeps the arrow beside a custom icon', () => {
    const props: ExternalLinkType & { iconSize?: number } = {
      linkData: { href: 'https://example.com', ariaLabel: 'Example' },
      textData: { showIcon: true },
      iconData: { type: 'svg', icon: svgSnippet },
    };
    const { body } = render(ExternalLink, { props });
    expect(body).toContain('new-tab-indicator');
  });
});
