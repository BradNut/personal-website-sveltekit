<script lang="ts">
	import { Check, Monitor, Moon, Sun } from "@lucide/svelte";
	import { DropdownMenu } from "bits-ui";
	import { resetMode, setMode, userPrefersMode } from "mode-watcher";
	import { onMount } from "svelte";
	import {
		COLOR_SCHEME_CHANGE_EVENT,
		COLOR_SCHEME_CHOICE_ATTRIBUTE,
		COLOR_SCHEME_CHOICES,
		type ColorSchemeChoice,
		isColorSchemeChoice,
	} from "#lib/constants/color-scheme.ts";
	import { THEME_COLOR } from "#lib/constants/theme.ts";

	const OPTIONS = [
		{ value: COLOR_SCHEME_CHOICES.light, label: "Light", icon: Sun },
		{ value: COLOR_SCHEME_CHOICES.dark, label: "Dark", icon: Moon },
		{ value: COLOR_SCHEME_CHOICES.system, label: "System", icon: Monitor },
	] as const;

	// The server can't know the choice (it lives in localStorage), so render System and correct it once
	// mounted. The first-paint script has already set the attribute that picks the visible icon.
	let choice = $state<ColorSchemeChoice>(COLOR_SCHEME_CHOICES.system);
	const label = $derived(OPTIONS.find((option) => option.value === choice)?.label);

	onMount(() => {
		const remembered = userPrefersMode.current;
		if (isColorSchemeChoice(remembered)) choice = remembered;
		// Hydrating the layout's <svelte:head> resets the theme-color tags the first-paint script set
		applyThemeColor(choice);
	});

	/** Points both theme-color tags at the chosen scheme, or back at their own scheme for System. */
	function applyThemeColor(value: ColorSchemeChoice) {
		for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
			const scheme = meta.media.includes("light") ? COLOR_SCHEME_CHOICES.light : COLOR_SCHEME_CHOICES.dark;
			meta.content = THEME_COLOR[value === COLOR_SCHEME_CHOICES.system ? scheme : value];
		}
	}

	function choose(value: string) {
		if (!isColorSchemeChoice(value)) return;
		choice = value;
		if (value === COLOR_SCHEME_CHOICES.system) resetMode();
		else setMode(value);
		document.documentElement.setAttribute(COLOR_SCHEME_CHOICE_ATTRIBUTE, value);
		applyThemeColor(value);
		window.umami?.track(COLOR_SCHEME_CHANGE_EVENT, { scheme: value });
	}
</script>

<DropdownMenu.Root>
	<DropdownMenu.Trigger class="color-scheme-trigger" aria-label={`Color scheme: ${label}`}>
		{#each OPTIONS as { value, icon: Icon } (value)}
			<span class="color-scheme-icon" data-choice={value}><Icon size={22} aria-hidden="true" /></span>
		{/each}
	</DropdownMenu.Trigger>
	<DropdownMenu.Portal>
		<DropdownMenu.Content class="color-scheme-menu" align="end" sideOffset={8}>
			<DropdownMenu.RadioGroup value={choice} onValueChange={choose} aria-label="Color scheme">
				{#each OPTIONS as { value, label: optionLabel, icon: Icon } (value)}
					<DropdownMenu.RadioItem class="color-scheme-option" {value}>
						{#snippet children({ checked })}
							<Icon size={18} aria-hidden="true" />
							<span>{optionLabel}</span>
							<span class="color-scheme-check">
								{#if checked}<Check size={16} aria-hidden="true" />{/if}
							</span>
						{/snippet}
					</DropdownMenu.RadioItem>
				{/each}
			</DropdownMenu.RadioGroup>
		</DropdownMenu.Content>
	</DropdownMenu.Portal>
</DropdownMenu.Root>

<style lang="postcss">
	:global(.color-scheme-trigger) {
		display: inline-grid;
		place-items: center;
		/* Comfortably above the 24px minimum target size (WCAG 2.5.8) */
		min-width: 4.4rem;
		min-height: 4.4rem;
		padding: 0;
		border: 1px solid transparent;
		border-radius: var(--borderRadius);
		background: transparent;
		color: var(--textColor);
		cursor: pointer;
		transition: color 0.2s ease, border-color 0.2s ease;

		&:hover,
		&[data-state="open"] {
			color: var(--accentStroke);
			border-color: var(--accentStroke);
		}
	}

	/* Only the icon of the Color Scheme Choice shows. The first-paint script sets the attribute, so the
	   right icon is there before the component hydrates; no attribute means System. */
	.color-scheme-icon {
		display: none;
		line-height: 0;
	}

	:global(html:not([data-color-scheme-choice="light"], [data-color-scheme-choice="dark"])) .color-scheme-icon[data-choice="system"],
	:global(html[data-color-scheme-choice="light"]) .color-scheme-icon[data-choice="light"],
	:global(html[data-color-scheme-choice="dark"]) .color-scheme-icon[data-choice="dark"] {
		display: block;
	}

	:global(.color-scheme-menu) {
		z-index: 60;
		min-width: 16rem;
		padding: 0.5rem;
		border: 1px solid var(--hairlineColor);
		border-radius: var(--borderRadius);
		background: var(--cardBg);
		box-shadow: var(--level-3);
		font-size: 1.6rem;
	}

	:global(.color-scheme-option) {
		display: grid;
		grid-template-columns: auto 1fr auto;
		align-items: center;
		gap: 1rem;
		padding: 0.75rem 1rem;
		border-radius: calc(var(--borderRadius) / 2);
		color: var(--textColor);
		cursor: pointer;
		outline: none;

		/* Keyboard and pointer highlight: Bits UI moves focus with data-highlighted */
		&[data-highlighted] {
			color: var(--accentStroke);
			background: var(--overlaySoft);
			outline: 2px solid var(--focusRing);
			outline-offset: -2px;
		}
	}

	.color-scheme-check {
		display: inline-grid;
		width: 1.6rem;
		line-height: 0;
	}
</style>
