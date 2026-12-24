<script lang="ts">
	import { ExternalLink as ExternalLinkIcon } from '@lucide/svelte';
	import { Tabs } from 'bits-ui';
	import type { Picture } from 'vite-imagetools';

	import ExternalLink from '#lib/components/external-link.svelte';
	import type { ProjectLink } from '#lib/types/external-link-type.ts';
	import type { LinkIconType } from '#lib/types/external-link-types.ts';
	import { gitHubIcon } from '#lib/util/logo-icons.svelte';

	import personalSiteImg from '../../lib/assets/images/portfolio/Bradley_Shellnut_New_Site.png?w=1280;960;640;400&enhanced';
	import shellnutArchitectWebsiteImg from '../../lib/assets/images/portfolio/Mark_Shellnut_Architect.png?w=1280;960;640;400&enhanced';
	import oldSiteImg from '../../lib/assets/images/portfolio/Old_Website_Bradley_Shellnut.png?w=1280;960;640;400&enhanced';
	import weddingWebsiteImg from '../../lib/assets/images/portfolio/Wedding_Website.png?w=1280;960;640;400&enhanced';
	import type { PageData } from './$types';
	import Portfolio from './portfolio.svelte';
	import type { PortfolioImageKey, PortfolioProject, PortfolioProjectLink } from './portfolio-projects';

	const { data }: { data: PageData } = $props();

	const categories: PortfolioProject['category'][] = ['personal', 'professional'];

	// Imported (not literal) sources only get width variants listed in the query; `Portfolio` sets the matching sizes.
	const imageMap: Record<PortfolioImageKey, Picture> = {
		personalSite: personalSiteImg,
		weddingWebsite: weddingWebsiteImg,
		oldSite: oldSiteImg,
		shellnutArchitectWebsite: shellnutArchitectWebsiteImg,
	};

	function resolveIcon(iconKey: PortfolioProjectLink['iconKey']): LinkIconType | undefined {
		if (iconKey === 'github') {
			return { type: 'svg', icon: gitHubIcon };
		}
		if (iconKey === 'external') {
			return { type: 'icon', icon: ExternalLinkIcon };
		}
		return undefined;
	}

	function resolveLinks(links: PageData['projects'][number]['externalLinks']): ProjectLink[] {
		return links.map((link) => ({
			ariaLabel: link.ariaLabel,
			href: link.href,
			showIcon: link.showIcon,
			text: link.text,
			icon: resolveIcon(link.iconKey),
		}));
	}
</script>

<h1>Portfolio!</h1>
<Tabs.Root value="personal">
	<Tabs.List>
		<Tabs.Trigger value="personal"><span>Personal</span></Tabs.Trigger>
		<Tabs.Trigger value="professional"><span>Professional</span></Tabs.Trigger>
	</Tabs.List>
	{#each categories as category (category)}
		<Tabs.Content value={category}>
			{#each data.projects.filter((p) => p.category === category) as project (project.name)}
				<Portfolio
					name={project.name}
					maxHeight={project.maxHeight}
					src={imageMap[project.imageKey]}
					alt={project.alt}
					loading={project.loading ?? 'lazy'}
					externalLinks={resolveLinks(project.externalLinks)}
				>
					<section>
						<h3>Tech stack:</h3>
						<ul>
							{#each project.techStack as item (item.label)}
								<li>
									{#if item.href}
										<ExternalLink
											linkData={{ href: item.href, ariaLabel: item.label }}
											textData={{ text: item.label, showIcon: true, location: 'left' }}
										/>
									{:else}
										{item.label}
									{/if}
								</li>
							{/each}
						</ul>
					</section>
					<section class="portfolio-details">
						{#each project.description as paragraph, i (i)}
							<p>{paragraph}</p>
						{/each}
					</section>
					{#if project.credits}
						<section>
							<h3>Credits:</h3>
							<ul>
								{#each project.credits as credit (credit.text)}
									<li>
										{credit.text}
										{#each credit.sources as source, i (source.href)}
											{#if i > 0}{' from '}{/if}<ExternalLink
												linkData={{ href: source.href, ariaLabel: source.label }}
												textData={{ text: source.label, showIcon: true, location: 'left' }}
											/>
										{/each}
									</li>
								{/each}
							</ul>
						</section>
					{/if}
				</Portfolio>
			{/each}
		</Tabs.Content>
	{/each}
</Tabs.Root>

<style lang="postcss">
	:global([data-tabs-root]) {
		display: flex;
		flex-direction: column;

		@media (min-width: 1000px) {
			max-width: 50vw;
		}
	}

	:global([data-tabs-root][data-orientation="vertical"]) {
		flex-direction: row;
	}

	:global([data-tabs-list]) {
		display: grid;
		gap: 1rem;
		grid-template-columns: auto auto;
		place-content: start;
		place-items: center;
		margin-bottom: 1.5rem;
		cursor: default;
		user-select: none;
	}

	:global([data-tabs-trigger]) {
		font-size: var(--h2);
	}

	:global([data-state="active"]) {
		span {
			border-bottom: 2px solid var(--accentStroke);
		}
	}

	:global([data-state="inactive"]) {
		span {
			border-bottom: 2px solid var(--headingColor);
		}
	}

	:global(.portfolio-details section) {
		margin-bottom: 2rem;
	}

	:global(.portfolio-details h3) {
		margin-bottom: 0.75rem;
		color: var(--accentStroke);
	}

	:global(.portfolio-details ul) {
		display: flex;
		flex-direction: column;
	}

	:global(.portfolio-details ul li) {
		line-height: 1.6;
	}
</style>
