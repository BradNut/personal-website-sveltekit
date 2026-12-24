<script lang="ts">
	import type { Snippet } from "svelte";

	interface Props {
		children: Snippet;
	}

	let { children }: Props = $props();
</script>

<!-- Long-form text: the styles for whatever Markdown renders -->
<div class="prose">{@render children()}</div>

<style lang="postcss">
	.prose {
		/* min-width lets long code scroll inside its block instead of widening the page */
		min-width: 0;

		& > :global(* + *) {
			margin-top: 2rem;
		}

		& :global(:is(h2, h3, h4)) {
			margin: 4rem 0 0;
			line-height: 1.3;
		}

		& :global(h4) {
			font-size: var(--bodyTextSize);
		}

		& :global(:is(ul, ol)) {
			padding-left: 2.5rem;
		}

		& :global(ul) {
			list-style: square;
		}

		& :global(ol) {
			list-style: decimal;
		}

		& :global(li + li) {
			margin-top: 0.5rem;
		}

		& :global(blockquote) {
			padding-left: 2rem;
			border-left: 3px solid var(--accentStroke);
		}

		/* mdsvex nests two of them for **bold** */
		& :global(strong strong) {
			font-weight: inherit;
		}

		& :global(:is(code, pre)) {
			font-family: var(--headingFont);
		}

		& :global(:not(pre) > code) {
			padding: 0.2rem 0.5rem;
			border-radius: 4px;
			background: var(--codeBackground);
			color: var(--codeText);
			font-size: 0.9em;
			overflow-wrap: anywhere;
		}

		& :global(pre) {
			padding: 1.5rem;
			overflow-x: auto;
			border: 1px solid var(--hairlineColor);
			border-radius: var(--borderRadius);
			background: var(--codeBackground);
			color: var(--codeText);
			font-size: 1.5rem;
			line-height: 1.6;
			tab-size: 2;
		}

		& :global(.twinkleplop-title),
		& :global(.twinkleplop-caption),
		& :global(figcaption) {
			margin: 0.5rem 0;
			font-size: var(--smallText);
			color: var(--textColor);
		}

		& :global(table) {
			display: block;
			overflow-x: auto;
			border-collapse: collapse;
		}

		& :global(:is(th, td)) {
			padding: 0.5rem 1rem;
			border: 1px solid var(--hairlineColor);
			text-align: left;
		}

		/* Lines marked in a code block's info string or with a [!hl], [!add] or [!del] comment */
		& :global(pre .l:is(.highlight, .diff-add, .diff-del)) {
			display: inline-block;
			/* Out into the block's padding, so the marker clears the code */
			min-width: calc(100% + 2rem);
			margin-inline: -1rem;
			padding-inline: 1rem;
			background: var(--overlaySoft);
			box-shadow: inset 3px 0 0 var(--accentStroke);
		}

		& :global(pre .l.diff-del) {
			text-decoration: line-through;
		}

		/* Code colors by token type, from the classes the highlighter writes at build time */
		& :global(.tok:is(.comment, .doctype, .hash)) {
			color: var(--codeComment);
		}

		& :global(.tok:is(.keyword, .operator, .decorator, .directive, .svelte_block, .deleted, .unit)) {
			color: var(--codeKeyword);
		}

		& :global(.tok:is(.string, .template, .regex, .string_escape, .url, .inserted)) {
			color: var(--codeString);
		}

		& :global(.tok:is(.number, .boolean, .null, .constant, .property, .attribute, .attr_name, .builtin, .svelte_directive)) {
			color: var(--codeConstant);
		}

		& :global(.tok:is(.function, .heading, .selector_pseudo)) {
			color: var(--codeFunction);
		}

		& :global(.tok:is(.type, .class_name, .namespace, .parameter, .tag_name, .selector, .selector_class, .selector_id, .css_variable)) {
			color: var(--codeType);
		}
	}
</style>
