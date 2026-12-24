<script lang="ts" generics="Value extends string">
	import { Check } from "@lucide/svelte";
	import { DropdownMenu } from "bits-ui";
	import type { Component, Snippet } from "svelte";

	type MenuIcon = Component<{ size?: number; "aria-hidden"?: "true" }>;

	interface Props {
		/** What the menu sets. The button's accessible name adds the current choice: "Color scheme: Dark". */
		name: string;
		options: readonly { value: Value; label: string; icon: MenuIcon }[];
		value: Value;
		onChoose: (value: Value) => void;
		/** The button's icon. */
		trigger: Snippet;
		open?: boolean;
	}

	let { name, options, value, onChoose, trigger, open = $bindable(false) }: Props = $props();
	const current = $derived(options.find((option) => option.value === value)?.label);

	function choose(chosen: string) {
		const option = options.find((candidate) => candidate.value === chosen);
		if (option) onChoose(option.value);
	}
</script>

<!-- A header icon button that opens a menu to pick exactly one option from -->
<DropdownMenu.Root bind:open>
	<DropdownMenu.Trigger class="header-icon-button radio-menu-trigger" aria-label={`${name}: ${current}`}>
		{@render trigger()}
	</DropdownMenu.Trigger>
	<DropdownMenu.Portal>
		<DropdownMenu.Content class="radio-menu" align="end" sideOffset={8}>
			<DropdownMenu.RadioGroup {value} onValueChange={choose} aria-label={name}>
				{#each options as { value: optionValue, label, icon: Icon } (optionValue)}
					<DropdownMenu.RadioItem class="radio-menu-option" value={optionValue}>
						{#snippet children({ checked })}
							<Icon size={18} aria-hidden="true" />
							<span>{label}</span>
							<span class="check">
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
	/* The look comes from .header-icon-button; an open menu keeps the hover color */
	:global(.radio-menu-trigger[data-state="open"]) {
		color: var(--accentStroke);
		border-color: var(--accentStroke);
	}

	:global(.radio-menu) {
		z-index: 60;
		min-width: 16rem;
		padding: 0.5rem;
		border: 1px solid var(--hairlineColor);
		border-radius: var(--borderRadius);
		background: var(--cardBg);
		box-shadow: var(--level-3);
		font-size: 1.6rem;
	}

	:global(.radio-menu-option) {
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

	.check {
		display: inline-grid;
		width: 1.6rem;
		line-height: 0;
	}
</style>
