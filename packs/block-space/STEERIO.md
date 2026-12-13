# @steeriohq/block-space

Blocks for space explainers: a sun, Earth with day and night, planets (with rings) and orbits. They draw with the engine's own blocks, so units, colours and `alpha` work as in `references/blocks.md`: every colour option takes a theme name (`'amber'`, `'teal'`, …) or any CSS colour. x is a fraction of the width, y of the height, and radii are fractions of the short side (1080 px). On the 1080 × 1920 canvas a radius `r` reaches `r` across and `r × 1080 / 1920` (about `0.56 r`) up and down, so an orbit of radius 0.3 spans x ± 0.3 and y ± 0.17.

**Angles** are in radians on screen: 0 is right, `Math.PI / 2` is down, `Math.PI` is left and `-Math.PI / 2` is up, so growing angles go clockwise.

```js
import { sun, planet, earth, orbit, angleAt } from '@steeriohq/block-space';
```

Pass `g` (and numbers from `s`) as arguments. Every block draws in one call and keeps no state, so it is safe in `draw`.

## Blocks

- `sun(g, x, y, r = 0.05, { color = 'amber', glow = false, alpha = 1 })`: a disc with a soft halo out to `1.45 r` (with `glow: true`, a fading light out to `3 r`). `glow: true` uses `g.glow` for a softer halo, which costs more on a low-end phone (the costs below are without it): use it for one sun a scene, and not behind a `g.map`.
- `planet(g, x, y, r = 0.03, { color = 'blue', ring = null, alpha = 1, aspect })`: a disc. `ring: 'amber'` (any colour) adds a tilted ring, with its back half behind the planet and its front half in front. The ring reaches `2.1 r` to each side and `0.55 r` above and below.
- `earth(g, x, y, r = 0.03, { sunAt = Math.PI, tilt = null, day = 'blue', night = 'surface', alpha = 1, aspect })`: Earth lit from the direction `sunAt`, in radians (0 = right, `Math.PI` = left, `Math.PI / 2` = down). `tilt` in radians, top leaning right (Earth's is `23.4 * Math.PI / 180`), draws the axis; leave it out for none. For a body on an `orbit` round the sun, the Sun is back towards the centre: `sunAt: a + Math.PI`, where `a` is the angle you passed to `at`. For a sun anywhere else at (sx, sy), use `sunAt: Math.atan2((sy - y) * 1920, (sx - x) * 1080)`.
- `orbit(g, cx, cy, radius, { color = 'line', width = 0.003, p = 1, alpha = 1, draw = true, aspect })`: a ring of `radius` (short-side units) round (cx, cy). `p` draws it on (0 to 1). **Returns `{ at(angle) → [x, y] }`**, the point on the ring at that angle (0 = right, `-Math.PI / 2` = top, growing clockwise), to place a body on it: `earth(g, ...o.at(a), 0.025)`. `draw: false` only measures.
- `angleAt(ms, period, phase = 0)`: radians after `ms` for one turn every `period` ms, starting at `phase`. With `s.t` or `s.abs` it gives the same frame on every replay: `o.at(angleAt(s.t, 4000))`.

`aspect` is the canvas's width ÷ height, 1080 / 1920 by default. Set it only if your `manifest.canvas` isn't 1080 × 1920; otherwise rings and orbits come out oval.

## Example

```js
orbit: {
  draw(g, s) {
    g.bg('bg');
    sun(g, 0.5, 0.36, 0.045);
    const o = orbit(g, 0.5, 0.36, 0.16, { p: s.enter(0, 1200) }), a = angleAt(s.t, 4000);
    earth(g, ...o.at(a), 0.025, { sunAt: a + Math.PI });   // the Sun is back towards the centre
  },
},
```

The full example is `example/` in this pack, one scene per block.

## Cost on a low-end phone

p95 per frame from `steerio check-pack` (2026-12-10), each scene with the dot backdrop and a label, which cost about 7 ms on their own; 33 ms is the whole frame budget.

| Scene in `example/` | p95 |
|---|---|
| one `sun` | 8 ms |
| one ringed or plain `planet` | 7 ms |
| `sun` and `earth` with its axis | 8 ms |
| `sun`, two `orbit` rings drawing on, `earth` and `planet` moving | 18 ms |

These are without `glow: true`.

Sizes and positions are up to you; keep bodies clear of the badge (top left, to y 0.16) and the captions (y 0.64 and below).
