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
<button type="button" class="header-icon-button snow-toggle" aria-label="Snow" aria-pressed={snowPreference.enabled} onclick={toggle}>
	<Snowflake size={22} aria-hidden="true" />
</button>

<style lang="postcss">
	/* The look comes from .header-icon-button */
	.snow-toggle {
		position: relative;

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
