<script lang="ts">
	/*
	 * Falling snow the pointer pushes aside. Adapted from the canvas snow on Synology's DSM 7.4 software spec
	 * pages (an inline script on https://www.synology.com/en-us/dsm/7.4/software_spec/surveillance_station,
	 * December 2026): the flake setup, the drag-and-repel push, the speed cap, the push decay and the canvas
	 * resolution cap follow theirs. Credit to Synology for the effect.
	 */
	import { mode } from "mode-watcher";
	import { whenIdle } from "#lib/util/when-idle.ts";
	import {
		advanceFlake,
		canvasScale,
		createFlake,
		type Field,
		type Flake,
		fieldSettings,
		frameStep,
		type Point,
		pushFlakes,
		pushKept,
		rescaleFlakes,
	} from "./snow-physics.ts";

	/** How long the browser may stay busy before the snow starts anyway (ms). */
	const IDLE_START_TIMEOUT = 2000;

	let canvas = $state<HTMLCanvasElement>();
	/** Set once the first frame is drawn, to fade the snow in. */
	let running = $state(false);
	/** The flake color, read from the canvas's CSS `color` (the --snowColor role token). */
	let flakeColor = "";

	// The role token resolves through light-dark(), so read it again whenever the Color Scheme changes
	$effect(() => {
		void mode.current;
		if (canvas) flakeColor = getComputedStyle(canvas).color;
	});

	$effect(() => {
		if (!canvas) return;
		const element = canvas;
		const context = element.getContext("2d");
		if (!context) return;
		const ctx = context;

		const field: Field = { width: 0, height: 0 };
		let flakes: Flake[] = [];
		let pointer: Point | null = null;
		let lastPointer: Point | null = null;
		let lastTime = 0;
		let frame = 0;
		let pushRadius = 0;

		function resize() {
			const next = { width: element.clientWidth, height: element.clientHeight };
			// Mobile address bars fire resize while scrolling without changing the size
			if (next.width === field.width && next.height === field.height) return;
			rescaleFlakes(flakes, field, next);
			Object.assign(field, next);
			const scale = canvasScale(field, devicePixelRatio);
			element.width = Math.round(field.width * scale);
			element.height = Math.round(field.height * scale);
			ctx.setTransform(scale, 0, 0, scale, 0, 0);
		}

		function draw(flake: Flake) {
			ctx.globalAlpha = flake.alpha;
			ctx.beginPath();
			ctx.arc(flake.x, flake.y, flake.r, 0, Math.PI * 2);
			ctx.fill();
		}

		function tick(now: number) {
			const step = frameStep(now, lastTime);
			lastTime = now;
			pushFlakes(flakes, pointer, lastPointer, pushRadius);
			lastPointer = pointer;
			const kept = pushKept(step);

			ctx.clearRect(0, 0, field.width, field.height);
			ctx.fillStyle = flakeColor;
			for (const flake of flakes) {
				advanceFlake(flake, field, step, kept);
				draw(flake);
			}
			frame = requestAnimationFrame(tick);
		}

		const listeners = new AbortController();

		function start() {
			resize();
			const settings = fieldSettings(field.width);
			pushRadius = settings.pushRadius;
			flakes = Array.from({ length: settings.count }, () => createFlake(field, Math.random() * field.height));

			// Events only record the pointer; the push runs once per frame however often they fire
			const options = { passive: true, signal: listeners.signal };
			const forget = () => {
				pointer = null;
				lastPointer = null;
			};
			window.addEventListener("pointermove", (event) => (pointer = { x: event.clientX, y: event.clientY }), options);
			// A new touch starts where the finger lands, not where the last one lifted
			window.addEventListener("pointerdown", forget, options);
			window.addEventListener("pointercancel", forget, options);
			document.documentElement.addEventListener("pointerleave", forget, options);
			window.addEventListener("resize", resize, options);

			lastTime = performance.now();
			frame = requestAnimationFrame(tick);
			running = true;
		}

		// Start once the browser is idle, so the snow doesn't compete with the first paint
		const cancelStart = whenIdle(start, IDLE_START_TIMEOUT);

		return () => {
			cancelStart();
			cancelAnimationFrame(frame);
			listeners.abort();
		};
	});
</script>

<canvas bind:this={canvas} class="snow-field" class:running aria-hidden="true"></canvas>

<style lang="postcss">
	.snow-field {
		position: fixed;
		inset: 0;
		/* Above the page, below the loading indicator and menus; clicks go through to the page */
		z-index: 40;
		width: 100%;
		height: 100%;
		pointer-events: none;
		color: var(--snowColor);
		opacity: 0;
		transition: opacity 2s ease;

		&.running {
			opacity: 0.6;
		}

		@media print {
			display: none;
		}
	}
</style>
