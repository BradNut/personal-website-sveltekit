<script lang="ts">
	import { Monitor, Moon, Sun } from "@lucide/svelte";
	import { resetMode, setMode, userPrefersMode } from "mode-watcher";
	import { onMount } from "svelte";
	import RadioMenu from "#lib/components/header/radio-menu.svelte";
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

	function choose(value: ColorSchemeChoice) {
		choice = value;
		if (value === COLOR_SCHEME_CHOICES.system) resetMode();
		else setMode(value);
		document.documentElement.setAttribute(COLOR_SCHEME_CHOICE_ATTRIBUTE, value);
		applyThemeColor(value);
		window.umami?.track(COLOR_SCHEME_CHANGE_EVENT, { scheme: value });
	}
</script>

<RadioMenu name="Color scheme" options={OPTIONS} value={choice} onChoose={choose}>
	{#snippet trigger()}
		{#each OPTIONS as { value, icon: Icon } (value)}
			<span class="color-scheme-icon" data-choice={value}><Icon size={22} aria-hidden="true" /></span>
		{/each}
	{/snippet}
</RadioMenu>

<style lang="postcss">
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
</style>
