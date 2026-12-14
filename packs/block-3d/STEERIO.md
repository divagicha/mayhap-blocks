# @steeriohq/block-3d

Helpers for a steerable's **3D layer** (`gpu.setup` and `gpu.frame`, three.js): a timeline of eased values and their integrals, camera shots, a studio light rig, a room to reflect, a finishing chain chosen by quality, and drifting motes. Read the studio skill's `references/gpu.md` first: it has the 3D layer's contract, and this pack only saves writing the common parts.

```js
import * as THREE from 'three';
import { timeline, shot, orbitPoint, studioLights, environment, postChain, particles } from '@steeriohq/block-3d';
```

- A pack can't import three.js itself, so every helper that makes three.js objects takes **`THREE` as its first argument**: pass the one `scenes.js` imports.
- Make objects in `gpu.setup`, and only set them in `gpu.frame`, from `s.t`, `s.abs`, `s.vars`, `s.size` and `s.quality`. None of the helpers keeps anything from one frame to the next, so any frame drawn on its own comes out the same (checker test 2).
- Times are **ms**, as `s.t` (from the start of the entry) and `s.abs` (from the start of the steerable). World units are three.js's; y is up. Colours are numbers (`0xd8a64a`), as three.js takes them.
- `timeline`, `orbitPoint` and `shot` make no three.js objects, so they also work in `draw` or at the top of `scenes.js`.

## Blocks

- `timeline(events)`: values that change at set times. `events` is a list of `{ at: ms, ease, <key>: value, … }`: each event sets the keys it names (a number, or an array such as a position `[x, y, z]`), and between two events that set a key, it moves from one value to the next with the later event's `ease`: `'smooth'` (default), `'linear'`, or `'hold'` (stays, then jumps: a cut). Before a key's first event it has the first value; after its last, the last. Returns:
  - `valueAt(key, ms)`: the value at `ms`.
  - `integral(key, ms)`: the value added up from 0 to `ms`, **per second**. When a key is a speed (turns a second, metres a second), `integral` is how far it has gone by `ms`. Use it for anything whose speed changes: a wheel that speeds up, a crank, a planet that slows. Never add up a speed frame by frame: it breaks replay.
  - `keys`: the keys it has.
  Build it from the picks when they change it: `timeline(s.vars.fast ? FAST : SLOW)`. It throws, in plain words, for a key no event sets, a key that is a number at one event and an array at another, or an unknown ease.
- `shot(camera, ms, shots, { size, shift })`: places a `PerspectiveCamera` along `shots`, a list of `{ at: ms, pos: [x, y, z], look: [x, y, z], fov, ease }` (fov in degrees, 40 if never given; ease as in `timeline`, `'hold'` for a cut). Pass `size: s.size` so the aspect follows the player's size. `shift` (0 to 0.3) moves the picture's centre up by that share of the height without turning the camera. **Use it in 9:16**: while a choice is open the card covers y 0.655 to 0.815, so keep what the choice changes above y 0.54; `shift: 0.1` puts a subject the camera looks at near y 0.4.
- `orbitPoint(target, radius, height, angle)`: `[x, y, z]` on a circle round `target` (angle in radians, 0 is +x, growing anticlockwise seen from above), `height` above it. For orbiting shots: `pos: orbitPoint([0, 1, 0], 10, 1.5, 0.8)`.
- `studioLights(THREE, scene, { intensity = 1, key, fill, rim, target = [0, 0, 0], size = 6 })`: a soft sky light, a warm key from the upper right front that casts shadows, a cool fill from the left and a rim from behind, all aimed at `target`. Returns `{ key, fill, rim, sky, setQuality }`. Call `setQuality(s.quality)` in `gpu.frame`: shadows are 2048 px at High, 1024 at Medium and off at Low. For shadows, set `renderer.shadowMap.enabled = true`, `castShadow` on meshes that cast and `receiveShadow` on the floor. `size` is how far from `target` (world units) the shadow reaches: about the size of the subject.
- `environment(THREE, renderer, scene, { intensity = 0.4, blur = 0.04 })`: a studio room for metal and glass to reflect (`scene.environment`). Call once in `gpu.setup`. It draws the room again by itself after a lost context.
- `postChain(THREE, renderer, scene, camera, { bloom = 0.3, threshold = 0.9, radius = 0.4, exposure = 0.9, grain = 0, ao = false })`: the finishing chain. ACES tone mapping always; High adds bloom at full size, film grain (`grain`, 0 to 0.1) and ambient occlusion if `ao: true` (costly on phones); Medium adds bloom at half size and grain; Low draws straight, tone mapping only. Returns `{ render(s) }`: make it in `gpu.setup`, and call `post.render(s)` **last** in `gpu.frame` instead of `renderer.render`. It sizes the renderer and the camera's aspect to `s.size` (keeping a `shot` shift) and rebuilds its passes only when the size or quality changes.
- `particles(THREE, { count = 600, area = [8, 5, 8], center = [0, 0, 0], wind = [0.05, 0.12, 0], size = 0.035, color = 0xfff2d8, opacity = 0.7, seed = 1 })`: motes (dust in a light beam, snow, embers) in a box of `area` round `center`, drifting with `wind` (world units a second) and wrapping round inside the box. Returns `{ points, at }`: add `points` to the scene in `gpu.setup`, and call `at(s.abs, s.quality)` in `gpu.frame`. Low draws a third of them. Places come from the index, `seed` and the time alone, and the bounding sphere is fixed, so replay holds.

## Example

```js
const all = {};
const gpu = {
  setup(gl) {
    if (all.renderer) return;   // one 3D scene for every entry; three.js rebuilds it by itself after a lost context
    const renderer = all.renderer = new THREE.WebGLRenderer({ canvas: gl.canvas, context: gl });
    renderer.shadowMap.enabled = true;
    const scene = all.scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b0d12);
    scene.fog = new THREE.Fog(0x0b0d12, 14, 26);   // the floor fades out: no horizon line
    all.camera = new THREE.PerspectiveCamera(30, 9 / 16, 0.1, 60);
    all.lights = studioLights(THREE, scene, { target: [0, 1, 0], size: 4 });
    environment(THREE, renderer, scene);
    all.post = postChain(THREE, renderer, scene, all.camera, { bloom: 0.25, grain: 0.03 });
    // … meshes, a floor, particles(THREE, { … }).points
  },
  frame(gl, s) {
    all.lights.setQuality(s.quality);
    shot(all.camera, s.t, [{ at: 0, pos: [0, 2.2, 13], look: [0, 1.1, 0], fov: 30 }, { at: 6000, pos: orbitPoint([0, 1, 0], 10.5, 0.8, 2.2), look: [0, 1.1, 0] }], { size: s.size, shift: 0.1 });
    all.post.render(s);
  },
};
```

The full example is `example/` in this pack: a gold or chrome knot on a turntable whose speed comes from `timeline(...).integral`.

## Cost

From `steerio check-pack` (2026-12-14), the whole example (knot, stand, floor, 500 motes, three lights): the 3D layer at Low takes about 30 ms a frame on the checker's software GPU (the limit is 100 ms), with at most 20 draw calls and 16,000 triangles (limits 500 and 2,000,000). High costs several times Low (shadows, bloom at full size, 4× multisampling); the checker replays High only on the default path.

`postChain` and `studioLights` already leave out the costliest things at Low: shadows, bloom and ambient occlusion.
