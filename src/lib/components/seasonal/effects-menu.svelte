<script lang="ts">
	import { Ban, CalendarDays, Ghost, Leaf, Snowflake } from "@lucide/svelte";
	import { onMount } from "svelte";
	import { prefersReducedMotion } from "svelte/motion";
	import RadioMenu from "#lib/components/header/radio-menu.svelte";
	import { EFFECT_CHANGE_EVENT, EFFECT_OPTIONS, type EffectChoice } from "#lib/constants/seasonal-effects.ts";
	import { effectChoice } from "./effect-choice.svelte.ts";

	// Not in the effects' config: that is also read by the server and the e2e tests, which can't load components
	const ICONS: Record<EffectChoice, typeof Leaf> = {
		seasonal: CalendarDays,
		snow: Snowflake,
		leaves: Leaf,
		halloween: Ghost,
		off: Ban,
	};
	const OPTIONS = EFFECT_OPTIONS.map((option) => ({ ...option, icon: ICONS[option.value] }));

	const Icon = $derived(ICONS[effectChoice.current]);

	let open = $state(false);

	onMount(() => effectChoice.restore());

	// The header hides the button then, but an open menu sits outside the header
	$effect(() => {
		if (prefersReducedMotion.current) open = false;
	});

	function choose(choice: EffectChoice) {
		effectChoice.choose(choice);
		window.umami?.track(EFFECT_CHANGE_EVENT, { effect: choice });
	}
</script>

<RadioMenu name="Effects" options={OPTIONS} value={effectChoice.current} onChoose={choose} bind:open>
	{#snippet trigger()}
		<Icon size={22} aria-hidden="true" />
	{/snippet}
</RadioMenu>
