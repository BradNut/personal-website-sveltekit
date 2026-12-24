<script lang="ts">
	import { Snowflake } from "@lucide/svelte";
	import { onMount } from "svelte";
	import { SNOW_CHANGE_EVENT, SNOW_CHOICES } from "#lib/constants/snow.ts";
	import { snowPreference } from "./snow-preference.svelte.ts";

	onMount(() => snowPreference.restore());

	function toggle() {
		const choice = snowPreference.enabled ? SNOW_CHOICES.off : SNOW_CHOICES.on;
		snowPreference.choose(choice);
		window.umami?.track(SNOW_CHANGE_EVENT, { snow: choice });
	}
</script>

<!-- A toggle button: its name stays "Snow" and aria-pressed says whether it's on -->
<button type="button" class="snow-toggle" aria-label="Snow" aria-pressed={snowPreference.enabled} onclick={toggle}>
	<Snowflake size={22} aria-hidden="true" />
</button>

<style lang="postcss">
	.snow-toggle {
		position: relative;
		display: inline-grid;
		place-items: center;
		/* Matches the color scheme trigger; above the 24px minimum target size (WCAG 2.5.8) */
		min-width: 4.4rem;
		min-height: 4.4rem;
		padding: 0;
		border: 1px solid transparent;
		border-radius: var(--borderRadius);
		background: transparent;
		color: var(--textColor);
		cursor: pointer;
		transition: color 0.2s ease, border-color 0.2s ease;

		&:hover {
			color: var(--accentStroke);
			border-color: var(--accentStroke);
		}

		/* Off: a slash through the flake */
		&[aria-pressed="false"]::after {
			content: "";
			position: absolute;
			width: 2.6rem;
			height: 2px;
			border-radius: 1px;
			background: currentColor;
			transform: rotate(-45deg);
		}
	}
</style>
