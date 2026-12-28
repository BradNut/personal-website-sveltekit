<script lang="ts">
	/*
	 * A box of leaves for Posts, showing the push of the Seasonal Effects with its radius drawn around the pointer. The
	 * physics and the leaves are the page-wide effect's (particle-field.svelte). Reduced motion changes nothing here:
	 * for every reader, nothing moves until they press Play.
	 */
	import { Pause, Play } from "@lucide/svelte";
	import { mode } from "mode-watcher";
	import { PUSH_DEMO_PARTICLES, PUSH_DEMO_RADIUS } from "#lib/constants/push-demo.ts";
	import { fitCanvas } from "./particle-canvas.ts";
	import {
		advanceParticle,
		createParticle,
		type Field,
		fieldSettings,
		frameStep,
		type Particle,
		type Point,
		pushKept,
		pushParticles,
	} from "./particle-physics.ts";
	import { createSprites, type Sprite } from "./particle-sprite.ts";

	const config = PUSH_DEMO_PARTICLES;
	/** How far a press of an arrow key moves the circle right away (px), and how fast it goes on while held (px/s). */
	const KEY_STEP = 10;
	const KEY_SPEED = 400;
	const ARROW_KEYS: Readonly<Record<string, Point>> = {
		ArrowLeft: { x: -1, y: 0 },
		ArrowRight: { x: 1, y: 0 },
		ArrowUp: { x: 0, y: -1 },
		ArrowDown: { x: 0, y: 1 },
	};
	const captionId = $props.id();

	let canvas = $state<HTMLCanvasElement>();
	let playing = $state(false);
	let onScreen = $state(false);
	/** The middle of the push in the box, as of the last frame; null when nothing pushes. */
	let circle = $state.raw<Point | null>(null);

	const field: Field = { width: 0, height: 0 };
	let particles: Particle[] = [];
	let sprites: Sprite[] = [];
	/** The mouse's or finger's place in the window. Every frame works out its place in the box, which changes when the page scrolls. */
	let pointer: Point | null = null;
	/** The place in the box the arrow keys moved to. Whichever moved last, the pointer or the keys, moves the circle. */
	let keyPoint: Point | null = null;
	const heldKeys = new Set<string>();
	/** Where the push was in the last frame; it goes by how far that moved. */
	let lastPoint: Point | null = null;

	function draw(ctx: CanvasRenderingContext2D) {
		ctx.clearRect(0, 0, field.width, field.height);
		for (const particle of particles) {
			ctx.globalAlpha = particle.alpha;
			sprites[particle.kind]?.(ctx, particle);
		}
	}

	/** Where the pointer is in the box, or null when it's outside, such as after the page scrolled under it. */
	function pointerInBox(element: HTMLCanvasElement): Point | null {
		if (!pointer) return null;
		const { left, top } = element.getBoundingClientRect();
		const point = { x: pointer.x - left, y: pointer.y - top };
		const inside = point.x >= 0 && point.y >= 0 && point.x <= field.width && point.y <= field.height;
		return inside ? point : null;
	}

	function movePointer({ clientX, clientY }: { clientX: number; clientY: number }) {
		// Taking over from the keys is no movement, however far away the pointer is
		if (keyPoint) lastPoint = null;
		pointer = { x: clientX, y: clientY };
		releaseKeys();
	}

	function forgetPointer() {
		pointer = null;
	}

	/** The arrow keys go on from the circle, or start in the middle. */
	function startKeys() {
		keyPoint ??= circle ?? { x: field.width / 2, y: field.height / 2 };
		pointer = null;
	}

	function releaseKeys() {
		keyPoint = null;
		heldKeys.clear();
	}

	/** Moves the arrow keys' place, up to the box's edges. */
	function moveKeyPoint(key: string, distance: number) {
		if (!keyPoint) return;
		const { x, y } = ARROW_KEYS[key];
		keyPoint = {
			x: Math.min(Math.max(keyPoint.x + x * distance, 0), field.width),
			y: Math.min(Math.max(keyPoint.y + y * distance, 0), field.height),
		};
	}

	function pressKey(event: KeyboardEvent) {
		const { key, altKey, ctrlKey, metaKey, shiftKey } = event;
		// While nothing moves, the arrow keys scroll the page as usual
		if (!playing || !onScreen || !Object.hasOwn(ARROW_KEYS, key) || altKey || ctrlKey || metaKey || shiftKey) return;
		event.preventDefault();
		if (heldKeys.has(key)) return;
		startKeys();
		heldKeys.add(key);
		moveKeyPoint(key, KEY_STEP);
	}

	// The still picture, kept in step with the box's size
	$effect(() => {
		const ctx = canvas?.getContext("2d");
		if (!ctx) return;
		// Also calls back once at the start
		const sizes = new ResizeObserver(() => {
			// A hidden box has no size, and scaling the leaves down to nothing would stop them for good
			if (ctx.canvas.clientWidth === 0 || !fitCanvas(ctx, field, particles)) return;
			if (particles.length === 0) {
				const { count } = fieldSettings(field.width, config);
				particles = Array.from({ length: count }, () => createParticle(field, config, Math.random() * field.height));
			}
			draw(ctx);
		});
		sizes.observe(ctx.canvas);
		const visibility = new IntersectionObserver((entries) => {
			onScreen = entries.at(-1)?.isIntersecting ?? false;
		});
		visibility.observe(ctx.canvas);
		return () => {
			sizes.disconnect();
			visibility.disconnect();
		};
	});

	// The role tokens resolve through light-dark(), so draw the leaves again whenever the Color Scheme changes
	$effect(() => {
		void mode.current;
		const ctx = canvas?.getContext("2d");
		if (!ctx) return;
		const recolor = () => {
			sprites = createSprites(ctx.canvas, config);
			draw(ctx);
		};
		recolor();
		// mode-watcher switches the page to the new scheme one frame after `mode` changes
		const frame = requestAnimationFrame(recolor);
		return () => cancelAnimationFrame(frame);
	});

	// Browsers run no animation frames in a hidden tab, so only scrolling off screen needs its own check
	$effect(() => {
		const ctx = canvas?.getContext("2d");
		if (!ctx || !playing || !onScreen) return;
		let lastTime = performance.now();
		lastPoint = null;

		let frame = requestAnimationFrame(function tick(now) {
			const step = frameStep(now, lastTime);
			lastTime = now;
			for (const key of heldKeys) moveKeyPoint(key, KEY_SPEED * step);
			const point = keyPoint ?? pointerInBox(ctx.canvas);
			pushParticles(particles, point, lastPoint, PUSH_DEMO_RADIUS);
			lastPoint = point;
			circle = point;
			const kept = pushKept(step);
			for (const particle of particles) advanceParticle(particle, field, config, step, kept);
			draw(ctx);
			frame = requestAnimationFrame(tick);
		});

		return () => {
			cancelAnimationFrame(frame);
			circle = null;
		};
	});
</script>

<figure>
	<button type="button" onclick={() => (playing = !playing)}>
		{#if playing}<Pause size={16} aria-hidden="true" />Pause{:else}<Play size={16} aria-hidden="true" />Play{/if}
	</button>
	<div class="box">
		<!-- A scrolling finger loses its pointer events but keeps its touch events, so touch uses only those. They are
		     passive, so they can't hold up scrolling. -->
		<canvas
			bind:this={canvas}
			tabindex="0"
			aria-label="Falling leaves"
			aria-describedby={captionId}
			onpointermove={(event) => event.pointerType !== "touch" && movePointer(event)}
			onpointerleave={(event) => event.pointerType !== "touch" && forgetPointer()}
			ontouchstart={({ targetTouches: [touch] }) => movePointer(touch)}
			ontouchmove={({ targetTouches: [touch] }) => movePointer(touch)}
			ontouchend={forgetPointer}
			ontouchcancel={forgetPointer}
			onfocus={({ currentTarget }) => currentTarget.matches(":focus-visible") && startKeys()}
			onblur={releaseKeys}
			onkeydown={pressKey}
			onkeyup={({ key }) => heldKeys.delete(key)}
		></canvas>
		{#if circle}
			<div
				class="push-radius"
				style:width="{2 * PUSH_DEMO_RADIUS}px"
				style:transform="translate({circle.x - PUSH_DEMO_RADIUS}px, {circle.y - PUSH_DEMO_RADIUS}px)"
			></div>
		{/if}
	</div>
	<figcaption id={captionId}>
		Press Play, then move the mouse or a finger over the leaves, or Tab to the box and use the arrow keys. The closer a leaf is, the harder
		the push.
	</figcaption>
</figure>

<style lang="postcss">
	figure {
		position: relative;
		/* Above the seasonal particles (40), which pass behind its solid background, and below the reading progress bar (45) */
		z-index: 41;
		padding: 1rem;
		border: 1px solid var(--hairlineColor);
		border-radius: var(--borderRadius);
		background: var(--cardBg);

		@media print {
			display: none;
		}
	}

	button {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 0.6rem;
		/* The same width for both words */
		min-width: 10rem;
		min-height: 4.4rem;
		border: 1px solid var(--lineColor);
		border-radius: var(--borderRadius);
		background: transparent;
		color: var(--textColor);
		font-weight: 600;
		cursor: pointer;

		&:hover {
			border-color: var(--accentStroke);
			color: var(--accentStroke);
		}
	}

	.box {
		position: relative;
		overflow: hidden;
		margin-top: 1rem;
		border-radius: var(--borderRadius);
		background: var(--overlaySoft);
	}

	canvas {
		display: block;
		width: 100%;
		/* The fall time in push-demo.ts goes with this height */
		height: 28rem;
		border-radius: inherit;
		/* A finger moving up or down still scrolls the page; one moving sideways only pushes */
		touch-action: pan-y pinch-zoom;
		/* Holding a finger still would select the text around the box */
		user-select: none;

		/* Inside, because the box cuts off what sticks out */
		&:focus-visible {
			outline-offset: -2px;
		}
	}

	.push-radius {
		position: absolute;
		top: 0;
		left: 0;
		aspect-ratio: 1;
		border: 2px solid var(--accentStroke);
		border-radius: 50%;
		pointer-events: none;
	}
</style>
