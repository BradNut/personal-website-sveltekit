<script lang="ts">
	/*
	 * Falling snow the pointer pushes aside. Adapted from the canvas snow on Synology's DSM 7.4 software spec
	 * pages (an inline script on https://www.synology.com/en-us/dsm/7.4/software_spec/surveillance_station,
	 * December 2026): the flake setup, the drag-and-repel push, the speed cap, the push decay and the canvas
	 * resolution cap follow theirs. Credit to Synology for the effect.
	 */
	import { mode } from "mode-watcher";

	type Flake = { x: number; y: number; r: number; alpha: number; fall: number; drift: number; vx: number; vy: number };
	type Point = { x: number; y: number };

	/** Flakes on screens at least this wide get the larger count and push radius. */
	const WIDE_SCREEN = 1024;
	const FLAKES = { wide: 100, narrow: 50 } as const;
	/** How far from the pointer (px) flakes get pushed. */
	const PUSH_RADIUS = { wide: 120, narrow: 90 } as const;
	/** How strongly flakes follow the pointer's movement, and how strongly they're pushed away from it. */
	const DRAG = 3;
	const REPEL = 10;
	/** The fastest (px/s) a push can send a flake, so a quick swipe doesn't fling the snow off screen. */
	const MAX_PUSH_SPEED = 250;
	/** The share of its push speed a flake keeps after one second: it glides, then falls again. */
	const PUSH_KEPT_PER_SECOND = 0.2;
	/** Seconds a flake takes to fall one screen height, at random between these. */
	const FALL_SECONDS = { min: 15, max: 40 } as const;
	/** The longest frame step (s), so a flake doesn't jump after the tab was in the background. */
	const MAX_FRAME_STEP = 0.05;
	/** The most canvas pixels drawn (about 16 MB); larger screens get a lower resolution. */
	const MAX_CANVAS_PIXELS = 4_000_000;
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

		let width = 0;
		let height = 0;
		let flakes: Flake[] = [];
		let pointer: Point | null = null;
		let lastPointer: Point | null = null;
		let lastTime = 0;
		let frame = 0;
		let pushRadius: number = PUSH_RADIUS.narrow;

		function resize() {
			const newWidth = element.clientWidth;
			const newHeight = element.clientHeight;
			// Mobile address bars fire resize while scrolling without changing the size
			if (newWidth === width && newHeight === height) return;
			if (width > 0 && height > 0) {
				for (const flake of flakes) {
					flake.x *= newWidth / width;
					flake.y *= newHeight / height;
					flake.fall *= newHeight / height;
				}
			}
			width = newWidth;
			height = newHeight;
			const scale = Math.min(devicePixelRatio || 1, 2, Math.sqrt(MAX_CANVAS_PIXELS / Math.max(width * height, 1)));
			element.width = Math.round(width * scale);
			element.height = Math.round(height * scale);
			ctx.setTransform(scale, 0, 0, scale, 0, 0);
		}

		function createFlake(y: number): Flake {
			const fallSeconds = FALL_SECONDS.min + Math.random() * (FALL_SECONDS.max - FALL_SECONDS.min);
			return {
				x: Math.random() * width,
				y,
				r: 0.5 + Math.random() * 4.5,
				alpha: Math.random(),
				fall: height / fallSeconds,
				drift: (Math.random() - 0.5) * 8,
				vx: 0,
				vy: 0,
			};
		}

		/** Pushes the flakes near the pointer along with its movement since the last frame, and away from it. */
		function push() {
			if (pointer && lastPointer && (pointer.x !== lastPointer.x || pointer.y !== lastPointer.y)) {
				const dx = pointer.x - lastPointer.x;
				const dy = pointer.y - lastPointer.y;
				for (const flake of flakes) {
					const ox = flake.x - pointer.x;
					const oy = flake.y - pointer.y;
					const distance = Math.hypot(ox, oy);
					if (distance > pushRadius) continue;
					const power = 1 - distance / pushRadius;
					flake.vx += dx * power * DRAG + (ox / (distance || 1)) * power * REPEL;
					flake.vy += dy * power * DRAG + (oy / (distance || 1)) * power * REPEL;
					const speed = Math.hypot(flake.vx, flake.vy);
					if (speed > MAX_PUSH_SPEED) {
						flake.vx *= MAX_PUSH_SPEED / speed;
						flake.vy *= MAX_PUSH_SPEED / speed;
					}
				}
			}
			lastPointer = pointer;
		}

		function tick(now: number) {
			const step = Math.min((now - lastTime) / 1000, MAX_FRAME_STEP);
			lastTime = now;
			push();
			const kept = PUSH_KEPT_PER_SECOND ** step;

			ctx.clearRect(0, 0, width, height);
			ctx.fillStyle = flakeColor;
			for (const flake of flakes) {
				flake.vx *= kept;
				flake.vy *= kept;
				flake.x += (flake.drift + flake.vx) * step;
				flake.y += (flake.fall + flake.vy) * step;
				if (flake.y > height + 10 || flake.y < -height) Object.assign(flake, createFlake(-10));
				if (flake.x < -10) flake.x += width + 20;
				else if (flake.x > width + 10) flake.x -= width + 20;

				ctx.globalAlpha = flake.alpha;
				ctx.beginPath();
				ctx.arc(flake.x, flake.y, flake.r, 0, Math.PI * 2);
				ctx.fill();
			}
			frame = requestAnimationFrame(tick);
		}

		const listeners = new AbortController();

		function start() {
			resize();
			const wide = width >= WIDE_SCREEN;
			pushRadius = wide ? PUSH_RADIUS.wide : PUSH_RADIUS.narrow;
			flakes = Array.from({ length: wide ? FLAKES.wide : FLAKES.narrow }, () => createFlake(Math.random() * height));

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

		// Start once the page has loaded and the browser is idle, so the snow doesn't compete with the first paint
		// Safari has no requestIdleCallback
		const hasIdleCallback = "requestIdleCallback" in window;
		const idle = hasIdleCallback ? requestIdleCallback(start, { timeout: IDLE_START_TIMEOUT }) : 0;
		const fallback = hasIdleCallback ? undefined : setTimeout(start);

		return () => {
			if (hasIdleCallback) cancelIdleCallback(idle);
			clearTimeout(fallback);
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
