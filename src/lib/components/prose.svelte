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

		/*
		 * Math: MathML written at build time by Temml. The rules about its .tml- and .wbk- classes come from
		 * temml/dist/Temml-Local.css; only the ones common formulas need are here (docs/writing.md).
		 * mdsvex writes .math-inline, and vite.config.ts .math-scroll.
		 */
		& :global(math) {
			/* The math fonts that come with Windows and Apple devices, one often installed on Linux, then ours (typeography.pcss). Not Noto Sans Math:
			   some Linux systems have a version that can't stretch brackets and roots. */
			font-family: "Cambria Math", "STIX Two Math", "STIXTwoMath-Regular", "Latin Modern Math", "Fira Math", math;
			font-style: normal;
			font-weight: normal;
			letter-spacing: normal;
			line-height: normal;
		}

		/* Its height in a line is a little less than it looks, so small fractions and Firefox's taller boxes
		   don't push the lines apart */
		& :global(.math-inline) {
			display: inline-block;
			margin-block: -0.3em;
			line-height: 1;
		}

		& :global(.math-scroll) {
			/* Room for tall symbols, so the block never scrolls up and down */
			padding-block: 1rem;
			overflow-x: auto;
			color: var(--bodyCopyColor);
			font-size: 1.1em;
		}

		/* Firefox and WebKit ignore Temml's inline "block math" */
		& :global(math.tml-display) {
			display: block;
		}

		/* Lines of a multi-line formula: aligned at the &, with room between them */
		& :global(.tml-right) {
			text-align: right;
		}

		& :global(.tml-left) {
			text-align: left;
		}

		/* Chromium only: it ignores right and left here, and WebKit misplaces the -webkit- values */
		@supports (not (-webkit-backdrop-filter: blur(1px))) and (not (-moz-appearance: none)) {
			& :global(.tml-right) {
				text-align: -webkit-right;
			}

			& :global(.tml-left) {
				text-align: -webkit-left;
			}
		}

		& :global(.tml-jot > mtr > mtd) {
			padding-block: 0.7ex;
		}

		/* Not Firefox, which does this itself: room between a slanted letter and its exponent */
		@supports (not (-moz-appearance: none)) {
			& :global(.tml-sml-pad) {
				padding-left: 0.05em;
			}

			& :global(.tml-med-pad) {
				padding-left: 0.1em;
			}

			& :global(.tml-lrg-pad) {
				padding-left: 0.15em;
			}
		}

		/* WebKit only: it draws accents, such as \hat, too high */
		@supports (-webkit-backdrop-filter: blur(1px)) {
			& :global(.wbk-acc) {
				transform: translate(0, 0.431em);
			}

			& :global(.wbk-sml-acc) {
				transform: translate(0.07em, 0.431em);
			}

			& :global(.wbk-med-acc) {
				transform: translate(0.14em, 0.431em);
			}

			& :global(.wbk-lrg-acc) {
				transform: translate(0.21em, 0.431em);
			}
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
