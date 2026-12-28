<script lang="ts">
	/*
	 * A Seasonal Effect: falling particles the pointer pushes aside. Credit to Synology for the effect: it is adapted
	 * from the canvas snow on their DSM 7.4 software spec pages (an inline script on
	 * https://www.synology.com/en-us/dsm/7.4/software_spec/surveillance_station, December 2026).
	 *
	 * From their script:
	 * - Snow's numbers: how many flakes on wide and narrow screens and the width that divides them, their size, opacity,
	 *   fall time and drift, the push's radius, drag, repel, speed cap and decay, the longest frame step, and the highest
	 *   pixel ratio and canvas size.
	 * - The techniques: the drag-and-repel push, run once per frame however often the pointer moves; tracking touchmove;
	 *   wrapping at the sides and starting over above the top; rescaling the particles on resize; drawing a sprite once
	 *   and copying it; starting when the browser is idle; and the 2 s fade-in.
	 *
	 * Added or changed here: other shapes, with sway and spin; a config per effect; colors that follow the Color Scheme;
	 * the effects menu, with its off switch; and reacting when the reduced-motion setting changes (theirs reads it once).
	 * Snow is drawn as circles instead of copied from a sprite.
	 */
	import { mode } from "mode-watcher";
	import { type ParticleConfig, SEASONAL_EFFECTS, type SeasonalEffect } from "#lib/constants/seasonal-effects.ts";
	import { whenIdle } from "#lib/util/when-idle.ts";
	import {
		advanceParticle,
		canvasScale,
		createParticle,
		type Field,
		fieldSettings,
		frameStep,
		type Particle,
		type Point,
		pushKept,
		pushParticles,
		rescaleParticles,
	} from "./particle-physics.ts";
	import { createSprite, type Sprite } from "./particle-sprite.ts";

	interface Props {
		name: SeasonalEffect;
	}

	const { name }: Props = $props();
	const config: ParticleConfig = $derived(SEASONAL_EFFECTS[name].particles);

	/** How long the browser may stay busy before the effect starts anyway (ms). */
	const IDLE_START_TIMEOUT = 2000;

	let canvas = $state<HTMLCanvasElement>();
	/** Set once the first frame is drawn, to fade the effect in. */
	let running = $state(false);
	/** One drawing per kind of particle, in the order of the effect's `kinds`. */
	let sprites: Sprite[] = [];

	/** What a role token resolves to on the canvas right now. */
	function readColor(element: HTMLCanvasElement, token: string): string {
		element.style.color = `var(${token})`;
		const { color } = getComputedStyle(element);
		element.style.removeProperty("color");
		return color;
	}

	// The role tokens resolve through light-dark(), so draw the sprites again whenever the Color Scheme changes
	$effect(() => {
		void mode.current;
		const element = canvas;
		if (!element) return;
		sprites = config.kinds.map((kind) => createSprite(kind, config.radius.max, (token) => readColor(element, token)));
	});

	$effect(() => {
		if (!canvas) return;
		const element = canvas;
		const context = element.getContext("2d");
		if (!context) return;
		const ctx = context;

		const field: Field = { width: 0, height: 0 };
		let particles: Particle[] = [];
		let pointer: Point | null = null;
		let lastPointer: Point | null = null;
		let lastTime = 0;
		let frame = 0;
		let pushRadius = 0;

		function resize() {
			const next = { width: element.clientWidth, height: element.clientHeight };
			// Mobile address bars fire resize while scrolling without changing the size
			if (next.width === field.width && next.height === field.height) return;
			rescaleParticles(particles, field, next);
			Object.assign(field, next);
			const scale = canvasScale(field, devicePixelRatio);
			element.width = Math.round(field.width * scale);
			element.height = Math.round(field.height * scale);
			ctx.setTransform(scale, 0, 0, scale, 0, 0);
		}

		function draw(particle: Particle) {
			ctx.globalAlpha = particle.alpha;
			sprites[particle.kind]?.(ctx, particle);
		}

		function tick(now: number) {
			const step = frameStep(now, lastTime);
			lastTime = now;
			pushParticles(particles, pointer, lastPointer, pushRadius);
			lastPointer = pointer;
			const kept = pushKept(step);

			ctx.clearRect(0, 0, field.width, field.height);
			for (const particle of particles) {
				advanceParticle(particle, field, config, step, kept);
				draw(particle);
			}
			frame = requestAnimationFrame(tick);
		}

		const listeners = new AbortController();

		function start() {
			resize();
			const settings = fieldSettings(field.width, config);
			pushRadius = settings.pushRadius;
			particles = Array.from({ length: settings.count }, () => createParticle(field, config, Math.random() * field.height));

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
			// Once a finger scrolls the page its pointer events are canceled, but its touch events go on. The listeners
			// are passive, so they can't hold up scrolling or taps.
			window.addEventListener(
				"touchmove",
				({ touches: [touch] }) => {
					if (touch) pointer = { x: touch.clientX, y: touch.clientY };
				},
				options,
			);
			window.addEventListener("touchend", forget, options);
			window.addEventListener("touchcancel", forget, options);
			document.documentElement.addEventListener("pointerleave", forget, options);
			window.addEventListener("resize", resize, options);

			lastTime = performance.now();
			frame = requestAnimationFrame(tick);
			running = true;
		}

		// Start once the browser is idle, so the effect doesn't compete with the first paint
		const cancelStart = whenIdle(start, IDLE_START_TIMEOUT);

		return () => {
			cancelStart();
			cancelAnimationFrame(frame);
			listeners.abort();
		};
	});
</script>

<canvas bind:this={canvas} class={["particle-field", { running }]} data-effect={name} aria-hidden="true"></canvas>

<style lang="postcss">
	.particle-field {
		position: fixed;
		inset: 0;
		/* Above the page, below the loading indicator and menus; clicks go through to the page */
		z-index: 40;
		width: 100%;
		height: 100%;
		pointer-events: none;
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
