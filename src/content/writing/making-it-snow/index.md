---
kind: post
title: Making it snow with a little math
date: 2026-12-31
description: I saw snow falling on a Synology page and wanted something like it for my own website. These are the six small formulas that make it work.
tags: [animation, typescript]
---

<script>
	import PushDemo from '#lib/components/seasonal/push-demo.svelte';
</script>

The snow on this site was adapted from [Synology's DSM 7.4 spec page](https://www.synology.com/en-us/dsm/7.4/software_spec/surveillance_station). I saw it while looking up their latest release and liked the idea of having something for the seasons on my own website.

It runs from November through February, and you can push the flakes around with your mouse or by swiping. I also added leaves and pumpkins for other times of the year.

All of it uses a handful of small formulas, and below I explain each one along with the code.

## What's Synology's and what's mine

The snow is Synology's idea and so are its numbers. That includes the count, size and transparency of the flakes, how long they take to fall, how the push works, and how quickly they settle afterward. They also came up with several of the techniques below and I'll point those out as we go.

I added the other shapes along with their sway and spin, a config for each effect, colors for light and dark mode, and a menu to switch effects or turn them off.

## Falling

Each flake gets a random fall time between 15 and 40 seconds, and its speed is based on that:

```math
\text{fall speed} = \frac{\text{screen height}}{\text{fall time}}
```

So the speed is however many pixels it needs to cover each second to cross the screen in that time. In the code, `between` picks a random number in a range:

```ts title="particle-physics.ts"
fall: field.height / between(config.fallSeconds),
```

On a screen that is 900 pixels high the slowest flake falls at 22.5 pixels per second and the fastest at 60. Taller screens have faster flakes, so it takes the same time to cross a phone as it does a big monitor.

Each frame then moves the flake down by its speed times the time since the last frame:

```ts title="particle-physics.ts"
particle.y += (particle.fall + particle.vy) * step;
```

`step` is that time in seconds and `vy` is any push the flake has picked up. Using time instead of counting frames means the snow falls at the same speed on a 60 Hz and a 120 Hz screen. Synology also caps a step at 0.05 seconds and I kept that, so the snow doesn't jump when you come back to a tab you left open.

## Pushing

It's easier to see the push than to read about it, so press Play and move your pointer through the leaves:

<PushDemo />

Only particles inside the circle get pushed, and only while the pointer is moving. The circle here has a radius of 60 pixels so it fits in the box. On the full page it's 120 pixels on wide screens and 90 on narrow ones.

The closer a particle is to the pointer the harder it gets pushed:

```math
\text{power} = 1 - \frac{\text{distance}}{\text{radius}}
```

That gives 1 right under the pointer, 0.5 halfway out, and 0 at the edge. The code then uses that power for two things, dragging the particle along with the pointer and shoving it away:

```ts title="particle-physics.ts"
const power = 1 - distance / radius;
// A particle right under the pointer has no direction away from it, so it only follows the movement
const away = distance || 1;
particle.vx += movement.x * power * DRAG + (offsetX / away) * power * REPEL;
particle.vy += movement.y * power * DRAG + (offsetY / away) * power * REPEL;
```

`movement` is how far the pointer moved since the last frame, and dividing the offset by the distance leaves just the direction away from the pointer. `DRAG` is 3 and `REPEL` is 10, and they set how strong each part is.

There is one quirk that Synology's version also has. The shove happens once per frame, so a 120 Hz screen gets twice as many as a 60 Hz one and the push is stronger. The drag mostly evens out because the pointer moves less between frames.

### Too fast

A quick swipe can send the snow flying off the screen, so Synology limits the push to 250 pixels per second and mine does too.

Say a particle is pushed 300 pixels per second across and 400 down. Using the Pythagorean theorem its speed is 500, which is twice the limit, so both numbers get cut in half to 150 and 200:

```math
\text{new push} = \text{push} \times \frac{250}{\text{speed}}
```

JavaScript has the Pythagorean theorem built in as `Math.hypot`, so the code is short:

```ts title="particle-physics.ts"
const speed = Math.hypot(particle.vx, particle.vy);
if (speed <= MAX_PUSH_SPEED) return;
particle.vx *= MAX_PUSH_SPEED / speed;
particle.vy *= MAX_PUSH_SPEED / speed;
```

Both numbers are scaled by the same amount so that the particle keeps its direction. Capping each one at 250 would send the particle off at a different angle.

### Settling down

If a particle is pushed at 250 pixels per second, one second later the push is down to 50, and a second after that it's down to 10. It keeps 20% each second until it's pretty much just falling again:

```math
\text{share kept} = 0.2^{\,\text{seconds}}
```

The code runs every frame and not every second, so it uses the time since the last frame, which is `step`:

```ts title="particle-physics.ts"
export function pushKept(step: number): number {
  return PUSH_KEPT_PER_SECOND ** step;
}
```

At 60 frames per second each frame keeps about 97.4% of the push, and at 120 it's about 98.7%. Either way there is 20% left after a second, so unlike the shove, this works the same on every screen.

### Fixing swipes on my phone

I was testing on my phone and noticed that swiping would push the snow for a moment and then stop.

I was only using `pointermove`, since it works for both mouse and touch. The problem is that the browser cancels pointer events once it decides your finger is scrolling the page. It still sends touch events though, so the main fix was to listen for `touchmove` too:

```ts title="particle-field.svelte"
window.addEventListener(
	"touchmove",
	({ touches: [touch] }) => {
		if (touch) pointer = { x: touch.clientX, y: touch.clientY };
	},
	options,
);
```

The `options` make the listener passive, which tells the browser that it won't block scrolling. Synology's version already used `touchmove`, so this was a bug that I added.

## From snow to leaves

I was surprised by how much had to change to go from falling circles to leaves. A circle looks the same from any angle, but a leaf has to turn and sway or it doesn't look right.

Say a leaf has a top speed of 30 pixels per second. It starts out moving right at 30, slows to a stop after 1 second, is moving left at 30 after 2, and is back to where it started after 4. That is what a cosine does:

```math
\text{sway} = \text{top speed} \times \cos(\text{phase})
```

The phase is where the leaf is in its sway, and the code moves it along a little each frame:

```ts title="particle-physics.ts"
particle.phase += (step / config.sway.seconds) * FULL_TURN;
particle.angle += particle.spin * step;
particle.x += (particle.drift + particle.vx + particle.sway * Math.cos(particle.phase)) * step;
```

Each leaf gets a random top speed between 15 and 40 and a random phase to start from, so they don't all sway together.

Between the angle, spin, sway, phase and which kind of leaf or acorn it is, each particle went from 8 values to 13.

### One config per effect

Each effect has its own config, which is mostly a list of numbers. This is the one for the leaves:

```ts title="seasonal-effects.ts"
particles: {
  kinds: [
    { shape: 'leaf', color: '--leafRed', weight: 3 },
    { shape: 'leaf', color: '--leafOrange', weight: 3 },
    { shape: 'leaf', color: '--leafGold', weight: 3 },
    { shape: 'acorn', color: '--acornNut', capColor: '--acornCap', weight: 1 },
  ],
  count: { wide: 40, narrow: 20 },
  radius: { min: 7, max: 12 },
  alpha: { min: 0.7, max: 1 },
  fallSeconds: { min: 14, max: 28 },
  maxDrift: 6,
  sway: { speed: { min: 15, max: 40 }, seconds: 4 },
  maxSpin: 1.2,
},
```

The weights add up to 10 so about 1 in 10 particles is an acorn. Snow uses the same code but with the sway and spin set to 0.

After all the changes for the leaves, the pumpkins were a lot easier. I added a drawing, a config and two colors but didn't have to change the physics or the canvas component.

### Draw once, then copy

All of the shapes are drawn in code and not loaded from images. A leaf has curves, a stalk and veins, and drawing that up to 40 times every frame is a lot of work. Instead each kind of particle is drawn once on a small hidden canvas and then copied into place each frame.

Synology does this for their snow. I only do it for the other shapes, since a plain circle is as cheap to draw as it is to copy.

The other way to save work is to draw fewer pixels. Say your browser window is 1920 by 1080 on a screen with a pixel ratio of 2. Drawing at full sharpness would take about 8.3 million pixels every frame. Synology limits it to 4 million and a scale of 2, and I kept both:

```math
\text{scale} = \min\left(\text{pixel ratio},\ 2,\ \sqrt{\frac{4{,}000{,}000}{\text{width} \times \text{height}}}\right)
```

For that window the scale works out to about 1.39 and not 2. It uses a square root because the scale applies to both the width and the height, so doubling it means four times the pixels.

```ts title="particle-physics.ts"
return Math.min(devicePixelRatio || 1, MAX_PIXEL_RATIO, Math.sqrt(MAX_CANVAS_PIXELS / area));
```

### Colors for light and dark

If something is falling right now, try switching between light and dark mode in the header. Snow goes from white in dark mode to gray in light mode, since white is hard to see on a light page.

Each color in the config is a CSS variable with a light and a dark value. A canvas can't use those directly, so there is a small workaround. I set the variable as the text color of the canvas element and then read back the color that the browser came up with:

```ts title="particle-sprite.ts"
canvas.style.color = `var(${token})`;
const { color } = getComputedStyle(canvas);
canvas.style.removeProperty('color');
return color;
```

When the mode changes, the shapes are drawn again with the new colors.

## Turning it off

If you don't want anything falling on the page, you can turn it off in the menu in the header. You can also pick a different effect there, so you can have snow in July if you want.

If your device is set to reduce motion then it's already off, since moving things on a screen can make some people feel sick. Synology's snow does this too, and I made mine update if you change the setting while the page is open.

There are a few smaller things that came from Synology too. The snow waits until the browser is idle to start, fades in over two seconds, adjusts when the window is resized, and wraps around at the sides.

## What's next

Right now the site has snow from November through February, leaves in August and September, and pumpkins in October. That leaves March through July with nothing, so I still need to come up with something for spring and summer.

If you want to try this on your own site, you don't need to start from scratch. I started with Synology's snow and changed it from there. Just make sure to credit the people who made whatever you start with.

The code for all of this is in the [GitHub repository for this site](https://github.com/BradNut/personal-website-sveltekit) if you want to take a look.
