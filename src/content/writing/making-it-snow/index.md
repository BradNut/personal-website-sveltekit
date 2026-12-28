---
kind: post
title: Making it snow with a little math
date: 2026-12-27
description: The snow, leaves and pumpkins on this site run on six small formulas. Here is each one in plain words, with credit to Synology, whose snow I started from.
tags: [animation, typescript]
draft: true
---

<script>
	import PushDemo from '#lib/components/seasonal/push-demo.svelte';
</script>

If you're reading this between November and February, there's a good chance it's snowing on this page. Move your mouse or swipe through the snow and the flakes get out of the way.

I was looking up the latest Synology release when I saw snow falling on [their DSM 7.4 spec page](https://www.synology.com/en-us/dsm/7.4/software_spec/surveillance_station). I liked the idea of having something for the seasons on my own site, so I adapted it.

You don't need much math to do the same. A convincing falling effect is a handful of small formulas, and once you can read them, you can turn someone else's snow into your own leaves.

## What's Synology's and what's mine

The snow is Synology's idea, and its numbers are theirs too: how many flakes there are, how big and how see-through they get, how long they take to fall, how far and how hard they're pushed, the speed limit on that push, and how quickly they settle. So is the way the push works, along with several techniques I'll point out as we go.

What I added is the other shapes, with their sway and spin, a config for each effect, colors that follow the site's light and dark schemes, and a menu to switch effects or turn them off.

## Falling

Every flake has its own speed, but nothing sets that speed directly. Each one gets a fall time, picked at random between 15 and 40 seconds, and the speed follows from it:

```math
\text{fall speed} = \frac{\text{screen height}}{\text{fall time}}
```

In words: to cross the whole screen in that many seconds, cover this many pixels each second. In the code, `between` picks a random number in a range:

```ts title="particle-physics.ts"
fall: field.height / between(config.fallSeconds),
```

On a screen 900 pixels high, the slowest flake falls at 22.5 pixels per second and the fastest at 60. On a taller screen they all speed up, so a flake takes just as long to cross a phone as a big monitor.

Then every frame moves the flake down by its speed times the time since the last frame:

```ts title="particle-physics.ts"
particle.y += (particle.fall + particle.vy) * step;
```

`step` is that time in seconds, and `vy` is any push the flake has picked up. Because the distance depends on time and not on the number of frames, the snow falls at the same speed on a 60 Hz screen and a 120 Hz one. A step never counts as more than 0.05 seconds, so the snow doesn't lurch when you come back to a tab you left open. That limit is Synology's too.

## Pushing

The push only reaches so far. On wide screens it's a circle of 120 pixels around the pointer, and on narrow ones 90. Inside it, the closer a particle is, the harder it's pushed:

```math
\text{power} = 1 - \frac{\text{distance}}{\text{radius}}
```

In words: start at full strength and subtract how far out you are, as a share of the radius. Right under the pointer the power is 1, halfway out it's 0.5, and at the edge it's 0. Because it fades to nothing, you never see a particle cross a hard border.

That power scales two pushes. One drags the particle along with the pointer, and the other shoves it away from the pointer:

```ts title="particle-physics.ts"
const power = 1 - distance / radius;
// A particle right under the pointer has no direction away from it, so it only follows the movement
const away = distance || 1;
particle.vx += movement.x * power * DRAG + (offsetX / away) * power * REPEL;
particle.vy += movement.y * power * DRAG + (offsetY / away) * power * REPEL;
```

`movement` is how far the pointer went since the last frame, and `DRAG` is 3. The offset is how far the particle is from the pointer. Dividing it by the distance leaves only a direction, an arrow one unit long, and `REPEL` stretches that arrow to 10.

Press Play and try it here. These leaves use the same push as the whole page, in a smaller circle of 60 pixels so it doesn't fill the box:

<PushDemo />

Hold still inside the circle and nothing gets pushed: only a moving pointer does that.

There's a quirk in the push. It runs once per frame while the pointer moves, as Synology's does, and the shove away doesn't depend on how much time that frame took. So a screen that draws twice as many frames hands out twice as many shoves, and the push is stronger. The drag mostly evens out, because the pointer covers less ground between frames.

### Too fast

A quick swipe can add a lot of speed in a few frames, enough to fling the snow off the screen. So the push has a speed limit, 250 pixels per second in Synology's snow and in mine. When a particle goes over it:

```math
\text{new push} = \text{push} \times \frac{250}{\text{speed}}
```

In words: if the push is twice as fast as the limit, halve it; if it's three times as fast, keep a third. The speed itself is good old Pythagoras, which JavaScript has built in as `Math.hypot`:

```ts title="particle-physics.ts"
const speed = Math.hypot(particle.vx, particle.vy);
if (speed <= MAX_PUSH_SPEED) return;
particle.vx *= MAX_PUSH_SPEED / speed;
particle.vy *= MAX_PUSH_SPEED / speed;
```

Say a push is 300 across and 400 down. Its speed is 500, twice the limit, so both numbers are halved to 150 and 200. The particle slows down but keeps its direction. Capping each number separately would have turned it into 250 and 250, and bent its path.

### Settling down

After a push, particles glide for a moment and then go back to falling. They do that by losing most of their push every second:

```math
\text{share kept} = 0.2^{\,\text{seconds}}
```

In words: after one second a particle keeps 20% of its push, after two seconds 20% of that, and so on. The code asks the same question about the sliver of time since the last frame:

```ts title="particle-physics.ts"
export function pushKept(step: number): number {
  return PUSH_KEPT_PER_SECOND ** step;
}
```

At 60 frames per second, each frame keeps about 97.4% of the push. At 120, each keeps about 98.7%. Multiply a second's worth of either together and you get the same 20%. The shove counts frames, but the decay uses real time.

### The swipe that gave up

While testing on my own phone, I noticed that a swipe stopped pushing the snow almost as soon as it started.

The effect was listening for `pointermove`, which covers both mouse and touch. But once a browser decides that your finger is scrolling the page, it cancels that finger's pointer events. Touch events keep coming, so the heart of the fix was to listen for `touchmove` as well:

```ts title="particle-field.svelte"
window.addEventListener(
	"touchmove",
	({ touches: [touch] }) => {
		if (touch) pointer = { x: touch.clientX, y: touch.clientY };
	},
	options,
);
```

The `options` mark the listener as passive, which promises the browser that it won't block scrolling. Synology's snow already used `touchmove`.

## From snow to leaves

What surprised me was how much had to change to go from falling circles to leaves.

A circle looks the same whichever way up it is, and it can fall more or less straight down. A leaf can't get away with either. It needs an angle, a spin, a side-to-side sway and a place in that sway. It also needs a kind, because there are three colors of leaf and the odd acorn. A flake was 8 values, and a particle is now 13.

The sway is a cosine, the scariest word in this post:

```math
\text{sway} = \text{top speed} \times \cos(\text{phase})
```

In words: as the phase goes around a circle, its cosine slides smoothly from 1 to −1 and back. Multiply that by a top speed and the leaf goes right, slows down, goes left, slows down, and starts again.

```ts title="particle-physics.ts"
particle.phase += (step / config.sway.seconds) * FULL_TURN;
particle.angle += particle.spin * step;
particle.x += (particle.drift + particle.vx + particle.sway * Math.cos(particle.phase)) * step;
```

A full swing takes 4 seconds, and each leaf's top speed is somewhere between 15 and 40 pixels per second. Each one also starts at a random phase. Otherwise they'd all sway together, like a very small stadium wave.

### One config per effect

All of that lives in a config, so an effect is mostly a list of numbers. These are the leaves:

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

The weights add up to 10, so about one particle in ten is an acorn. Snow goes through the same code with its sway and spin set to 0.

The pumpkins were the opposite. They needed a drawing, a config entry and two colors, but no changes at all to the physics or the canvas component.

### Draw once, then copy

There are no image files here: every shape is drawn in code. Snow is a circle. A leaf is two mirrored curves with a stalk, and its veins are cut out so the page shows through. An acorn is a nut with a cap on top. A pumpkin is three overlapping ovals and a stem, with two grooves cut out between them.

Apart from the circle, that's a lot to redraw for every particle in every frame. So each kind is drawn once on a small hidden canvas, and every frame copies that picture into place, moved, turned and resized. That's another of Synology's techniques, and they use it for their snow. Here, snow is the exception: a plain circle is as cheap to draw as to copy, so the flakes are drawn fresh every frame.

The other way to save work is to draw fewer pixels. The canvas picks its scale, the number of canvas pixels per CSS pixel, as the smallest of three numbers:

```math
\text{scale} = \min\left(\text{pixel ratio},\ 2,\ \sqrt{\frac{4{,}000{,}000}{\text{width} \times \text{height}}}\right)
```

In words: be as sharp as the screen, but never sharper than 2, and never use more than about 4 million pixels in total. Both limits are Synology's. The square root is there because the scale applies to both width and height, so doubling the scale means four times the pixels.

```ts title="particle-physics.ts"
return Math.min(devicePixelRatio || 1, MAX_PIXEL_RATIO, Math.sqrt(MAX_CANVAS_PIXELS / area));
```

### Colors for light and dark

White snow would barely show on a light page, so flakes are gray there. The colors in the config are the names of CSS variables, and each has a light and a dark value. A canvas can't use a CSS variable directly, so the code sets it as the canvas element's text color and asks the browser what that came out as:

```ts title="particle-sprite.ts"
canvas.style.color = `var(${token})`;
const { color } = getComputedStyle(canvas);
canvas.style.removeProperty('color');
return color;
```

When the color scheme changes, the pictures are drawn again in the new colors. Try the toggle in the header while something is falling.

## Knowing when to stop

Some people don't want things moving across their screen, and some feel ill when they do. If your device is set to reduce motion, no snow, leaves or pumpkins fall down the page, and the demo above stays still unless you press Play. Synology's snow respects that setting too. Mine also reacts if you change it while the page is open.

For everyone else, a menu in the header picks an effect or turns them all off.

A few smaller touches are Synology's too: the snow waits until the browser is idle, fades in over two seconds, keeps its layout when the window is resized, and wraps around at the sides.

## What's next

That's six formulas: a division, a subtraction, a bit of Pythagoras, a power, a cosine and a square root. None of them is much on its own, and you don't have to start from nothing either. Find an effect you like, credit the people who made it, and change it until it fits your site.

As for the calendar, snow falls from November through February, leaves in August and September, and pumpkins in October. March through July has no effect yet.
