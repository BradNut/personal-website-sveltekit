---
kind: post
title: Fixture post with everything
date: 2026-03-10
updated: 2026-03-20
description: A fixture post with code, an image, a table and a live demo.
tags: [svelte, typescript]
---

<script>
	import PushDemo from '#lib/components/seasonal/push-demo.svelte';
	import DemoCounter from './demo-counter.svelte';
</script>

This opening paragraph has _emphasis_, **strong text**, a [link to the articles](/articles/1) and `inline code`.

## Code that is wider than a phone

```ts title="load.ts" {2}
// Comments, keywords, strings, numbers, types and functions all have their own color
export async function loadEverything(source: string, options: { retries: number } = { retries: 3 }): Promise<Array<Record<string, unknown>>> {
	const pattern = /^[a-z]+$/i;
	if (!pattern.test(source) || options.retries === 0) return [];
	return await fetch(`https://example.test/${source}`).then((response) => response.json());
}
```

```svelte
<script>
	let { name = 'reader' } = $props(); // [!hl]
</script>

<p class="hello">Hello {name}</p>
```

```css
.card:hover {
	color: var(--accentStroke);
	margin: 0 1.5rem; /* a comment */
}
```

## Math

Inline math such as $`E = mc^2`$, $`\theta_0 + \pi r^2`$, $`\sqrt{x^2 + y^2}`$ and $`\frac{a}{b}`$ sits in the middle of a sentence, and this paragraph is long enough to wrap onto several lines on every screen, so a formula like $`\alpha^2 + \beta^2 = \gamma^2`$ has a line above it and a line below it.

```math
\begin{aligned}
x &= \frac{-b \pm \sqrt{b^2 - 4ac}}{2a} \\
f'(\theta) &= \sum_{i=1}^{n} \hat{w}_i \cos(\omega_i \theta + \varphi_i)
\end{aligned}
```

A formula that is wider than a phone:

```math
(a + b)^6 = a^6 + 6a^5b + 15a^4b^2 + 20a^3b^3 + 15a^2b^4 + 6ab^5 + b^6 = \sum_{k=0}^{6} \binom{6}{k} a^{6-k} b^k
```

## A live demo

<DemoCounter />

## Pushing leaves

<PushDemo />

This paragraph comes right after the push demo.

## An image

![A wedding website's home page](./screenshot.png)

### Lists, quotes and tables

- First
- Second

1. One
2. Two

> A quote.

| Name | Value |
| --- | --- |
| a | 1 |
