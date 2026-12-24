<script lang="ts">
	import { Ban, CalendarDays, Leaf, Snowflake } from "@lucide/svelte";
	import { onMount } from "svelte";
	import RadioMenu from "#lib/components/header/radio-menu.svelte";
	import { EFFECT_CHANGE_EVENT, EFFECT_OPTIONS, type EffectChoice } from "#lib/constants/seasonal-effects.ts";
	import { effectChoice } from "./effect-choice.svelte.ts";

	// Not in the effects' config: that is also read by the server and the e2e tests, which can't load components
	const ICONS: Record<EffectChoice, typeof Leaf> = {
		seasonal: CalendarDays,
		snow: Snowflake,
		leaves: Leaf,
		off: Ban,
	};
	const OPTIONS = EFFECT_OPTIONS.map((option) => ({ ...option, icon: ICONS[option.value] }));

	const Icon = $derived(ICONS[effectChoice.current]);

	onMount(() => effectChoice.restore());

	function choose(choice: EffectChoice) {
		effectChoice.choose(choice);
		window.umami?.track(EFFECT_CHANGE_EVENT, { effect: choice });
	}
</script>

<RadioMenu name="Effects" options={OPTIONS} value={effectChoice.current} onChoose={choose}>
	{#snippet trigger()}
		<Icon size={22} aria-hidden="true" />
	{/snippet}
</RadioMenu>
