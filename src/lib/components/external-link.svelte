<script lang="ts">
	import { ExternalLink } from "@lucide/svelte";
	import NewTabIndicator from "#lib/components/new-tab-indicator.svelte";
	import {
		NEW_TAB_ANNOUNCEMENT,
		NEW_TAB_TARGET,
		newTabRel,
		opensInNewTab,
	} from "#lib/shared/new-tab.ts";
	import type { ProjectLink } from "#lib/types/external-link-type.ts";
	import type {
		ExternalLinkType,
		LinkIconType,
	} from "#lib/types/external-link-types.ts";

	type Props = (ExternalLinkType | { projectLink: ProjectLink }) & { iconSize?: number };

	const rawProps: Props = $props();

	const isProjectLink = (p: Props): p is { projectLink: ProjectLink; iconSize?: number } =>
		"projectLink" in p;

	const defaultIconData: LinkIconType = { type: "icon", icon: ExternalLink };

	const iconData = $derived(
		isProjectLink(rawProps)
			? (rawProps.projectLink.icon ?? defaultIconData)
			: (rawProps.iconData ?? defaultIconData),
	);
	const linkData = $derived(
		isProjectLink(rawProps)
			? {
					href: rawProps.projectLink.href,
					ariaLabel: rawProps.projectLink.ariaLabel,
					target: NEW_TAB_TARGET,
				}
			: rawProps.linkData,
	);
	const textData = $derived(
		isProjectLink(rawProps)
			? {
					text: rawProps.projectLink.text,
					showIcon: rawProps.projectLink.showIcon,
					location: "left" as const,
				}
			: rawProps.textData,
	);
	const iconSize = $derived(rawProps.iconSize ?? 20);
	// Guarantee non-optional icon data for linkIcon()
	const safeIconData: LinkIconType = $derived(
		iconData ?? {
			type: "icon",
			icon: ExternalLink,
		},
	);

	const location = $derived(textData?.location ?? "left");
	const textLocationClass = $derived(`text-${location}`);

	const linkDecoration = $derived(
		linkData?.textDecoration && linkData?.textDecoration === "none"
			? `text-decoration-${linkData?.textDecoration}`
			: "text-decoration-underline",
	);
	const linkClass = $derived(
		`${linkData?.clazz || ""} ${textLocationClass} ${linkDecoration}`.trim(),
	);
	const target = $derived(linkData.target ?? NEW_TAB_TARGET);
	const opensNewTab = $derived(opensInNewTab(target));
	const rel = $derived(opensNewTab ? newTabRel(linkData.rel) : (linkData.rel ?? "noreferrer"));
	/** The link's name without the new-tab announcement; also the analytics label, so events stay comparable. */
	const baseLabel = $derived(
		`Open ${linkData?.ariaLabel ?? linkData?.title ?? linkData?.href} externally`,
	);
	const ariaLabel = $derived(opensNewTab ? `${baseLabel} ${NEW_TAB_ANNOUNCEMENT}` : baseLabel);
	const trackingEvent = $derived(linkData.trackingEvent ?? "External Link Click");
	/** Text rendered before the icon (`top`, `left`) or after it (`bottom`, `right`). */
	const textBefore = $derived(location === "top" || location === "left" ? textData?.text : undefined);
	const textAfter = $derived(location === "bottom" || location === "right" ? textData?.text : undefined);
	/** The default icon already reads as "opens elsewhere", so a second arrow beside it adds nothing. */
	const showsDefaultIcon = $derived(
		Boolean(textData?.showIcon) && safeIconData.type === "icon" && safeIconData.icon === ExternalLink,
	);
	const showNewTabIndicator = $derived(opensNewTab && !showsDefaultIcon);
	const titleAttribute = $derived(
		linkData?.title && linkData.title !== baseLabel ? linkData.title : undefined,
	);
</script>


{#snippet linkIcon({ type, icon, iconClass }: LinkIconType, size = 20)}
	{#if type === "svg" && icon && typeof icon === "function"}
		<svg
			style="width: {size}px; height: {size}px;"
			class={iconClass ?? ""}
			aria-hidden="true"
			viewBox="0 0 24 24"
			xmlns="http://www.w3.org/2000/svg"
		>
			{@render icon()}
		</svg>
	{:else if type === "icon" && icon}
		{const Icon = $derived(icon)}
		<Icon {size} strokeWidth={2} aria-hidden="true" />
	{:else}
		{const Icon = $derived(ExternalLink)}
		<Icon {size} strokeWidth={2} aria-hidden="true" />
	{/if}
{/snippet}

<a
	class={linkClass}
	aria-label={ariaLabel}
	title={titleAttribute}
	href={linkData.href}
	{rel}
	{target}
	data-umami-event={trackingEvent}
	data-umami-event-url={linkData.href}
	data-umami-event-label={baseLabel}
>
	{#if textBefore}
		{textBefore}
	{/if}
	{#if textData?.showIcon}
		{@render linkIcon(safeIconData, iconSize)}
	{/if}
	{#if textAfter}
		{textAfter}
	{/if}
	{#if showNewTabIndicator}
		<NewTabIndicator announce={false} />
	{/if}
</a>

<style lang="postcss">
	a {
		display: grid;
		place-items: center;
	}

	.text-top {
		padding-bottom: 0.3rem;
	}

	.text-bottom {
		padding-top: 0.3rem;
	}

	.text-left,
	.text-right {
		display: inline-flex;
		flex-direction: row;
		align-items: center;
		place-content: center;
		gap: 0.5rem;
		transition:
			color 0.2s ease,
			transform 0.2s ease;

		&:hover {
			transform: translateY(-1px);
			color: var(--accentStroke);
		}

		&:active {
			transform: translateY(0);
		}

		/* Sit the arrow against the text rather than a full flex gap away */
		& :global(.new-tab-indicator) {
			margin-inline-start: -0.35rem;
		}
	}

	.text-decoration-none {
		text-decoration: none;
	}

	.text-decoration-underline {
		text-decoration: underline;
		text-decoration-color: var(--accentStroke);
	}

	.show-icon {
		&:hover {
			color: var(--accentStroke);
		}
	}
</style>
