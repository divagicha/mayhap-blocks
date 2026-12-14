// @steeriohq/block-3d: helpers for a steerable's 3D layer (three.js, design gpu-v0 §6.8). A pack can't import, so every
// helper that makes three.js objects takes THREE as its first argument: pass the one scenes.js imports. Build objects in
// gpu.setup; in gpu.frame, set them from s.t, s.abs, s.vars, s.size and s.quality only. Nothing here keeps state between
// frames, so a frame drawn on its own (a jump, a replay, a rebuilt context) comes out the same.

const EASE = {
  smooth: u => u * u * (3 - 2 * u),
  linear: u => u,
  hold: () => 0,   // stays at the earlier value, then jumps at the event: a cut
};
// The integral of each ease from 0 to u, for `integral`: closed forms, so any t costs the same.
const AREA = {
  smooth: u => u * u * u - u * u * u * u / 2,
  linear: u => u * u / 2,
  hold: () => 0,
};
const map2 = (a, b, f) => (Array.isArray(a) ? a.map((x, i) => f(x, b[i])) : f(a, b));
const scale = (a, k) => (Array.isArray(a) ? a.map(x => x * k) : a * k);
const lerp = (a, b, k) => map2(a, b, (x, y) => x + (y - x) * k);

/**
 * A timeline of values that change at set times, from what teardown's films do by hand (design gpu-v0 §6.8).
 * `events`: [{ at: ms, ease?: 'smooth' | 'linear' | 'hold', <key>: number | number[], … }], in any order. Each event
 * sets the keys it names; between two events that set a key, the key moves from one value to the next with the later
 * event's `ease` ('smooth' by default). Before a key's first event it holds the first value, after its last the last.
 * Returns { valueAt(key, ms), integral(key, ms), keys }:
 * - valueAt(key, ms): the key's value at ms (a number, or an array as long as the key's values).
 * - integral(key, ms): the key's value added up over time from 0 to ms, per second: for a key that is a speed (turns a
 *   second), the distance (turns) at ms. Use it for anything whose speed changes, so it never jumps when the speed does.
 * Throws a plain-words Error for an unknown key, a key that mixes numbers and arrays or array lengths, an unknown ease,
 * or an `at` that isn't a number. Pure: build it from the picks, or once at the top of scenes.js.
 */
export function timeline(events) {
  const tracks = {};
  for (const e of [...events].sort((a, b) => a.at - b.at)) {
    if (typeof e.at !== 'number' || !Number.isFinite(e.at)) throw new Error(`timeline: every event needs an "at" in ms (got ${JSON.stringify(e.at)}).`);
    const ease = e.ease ?? 'smooth';
    if (!EASE[ease]) throw new Error(`timeline: ease "${ease}" isn't one of ${Object.keys(EASE).join(', ')}.`);
    for (const k of Object.keys(e)) {
      if (k === 'at' || k === 'ease') continue;
      const list = (tracks[k] ??= []), v = e[k], first = list[0]?.v;
      if (first !== undefined && (Array.isArray(first) !== Array.isArray(v) || (Array.isArray(v) && v.length !== first.length)))
        throw new Error(`timeline: "${k}" must be a number at every event, or an array of the same length at every event.`);
      list.push({ at: e.at, v, ease });
    }
  }
  const track = key => {
    const t = tracks[key];
    if (!t) throw new Error(`timeline: no event sets "${key}". It has: ${Object.keys(tracks).join(', ') || 'nothing'}.`);
    return t;
  };
  const valueAt = (key, ms) => {
    const t = track(key);
    if (ms <= t[0].at) return t[0].v;
    for (let i = 1; i < t.length; i++) {
      if (ms < t[i].at) { const a = t[i - 1], b = t[i]; return lerp(a.v, b.v, EASE[b.ease]((ms - a.at) / (b.at - a.at))); }
    }
    return t[t.length - 1].v;
  };
  const integral = (key, ms) => {
    const t = track(key), last = t[t.length - 1];
    let sum = scale(t[0].v, Math.min(ms, t[0].at) / 1000);   // before the first event: the first value
    for (let i = 1; i < t.length && ms > t[i - 1].at; i++) {
      const a = t[i - 1], b = t[i], span = (b.at - a.at) / 1000, u = Math.min(1, (ms - a.at) / (b.at - a.at));
      const piece = map2(a.v, b.v, (x, y) => x * u * span + (y - x) * AREA[b.ease](u) * span);   // a's value, plus the eased change
      sum = map2(sum, piece, (x, y) => x + y);
    }
    if (ms > last.at) sum = map2(sum, last.v, (x, y) => x + y * (ms - Math.max(last.at, 0)) / 1000);
    return sum;
  };
  return Object.freeze({ valueAt, integral, keys: Object.freeze(Object.keys(tracks)) });
}

/**
 * The point on a circle round `target` at `angle` (radians; 0 is +x, and growing angles turn anticlockwise seen from
 * above), `radius` out and `height` above: [x, y, z]. For camera orbits and for placing things.
 */
export function orbitPoint(target = [0, 0, 0], radius = 5, height = 0, angle = 0) {
  return [target[0] + radius * Math.cos(angle), target[1] + height, target[2] - radius * Math.sin(angle)];
}

/**
 * Places a PerspectiveCamera for time `ms` along `shots`: [{ at: ms, pos: [x, y, z], look: [x, y, z], fov?: degrees,
 * ease?: 'smooth' | 'linear' | 'hold' }]. Between shots the camera moves with the later shot's ease ('hold' is a cut).
 * `size` (s.size) sets the aspect. `shift` (0 to 0.3) moves the picture's centre up by that share of the height without
 * turning the camera: 9:16 steerables keep what a choice changes above the choice card (y 0.54), so a subject that should
 * sit at y 0.4 instead of 0.5 needs shift 0.1. Throws if `shots` is empty.
 */
export function shot(camera, ms, shots, { size, shift = 0 } = {}) {
  if (!shots?.length) throw new Error('shot: give at least one shot ({ at, pos, look }).');
  const tl = timeline(shots.map(x => ({ at: x.at, ease: x.ease, pos: x.pos, look: x.look, fov: x.fov ?? 40 })));
  const p = tl.valueAt('pos', ms), l = tl.valueAt('look', ms);
  camera.position.set(p[0], p[1], p[2]);
  camera.lookAt(l[0], l[1], l[2]);
  camera.fov = tl.valueAt('fov', ms);
  if (size) {
    camera.aspect = size.w / size.h;
    if (shift) camera.setViewOffset(size.w, size.h, 0, shift * size.h, size.w, size.h); else camera.clearViewOffset();
  }
  camera.updateProjectionMatrix();
}

const SHADOW = { high: 2048, medium: 1024, low: 0 };

/**
 * A studio light rig: a soft sky light, a warm key that casts shadows, a cool fill and a rim from behind. Adds them to
 * `scene` and returns { key, fill, rim, sky, setQuality(q) }. Call setQuality(s.quality) in gpu.frame: shadows are
 * 2048 px at High, 1024 at Medium and off at Low. Shadows need `renderer.shadowMap.enabled = true` and meshes with
 * castShadow / receiveShadow. `target` is what the lights aim at; `size` is how far (world units) the key's shadow reaches.
 */
export function studioLights(THREE, scene, { intensity = 1, key = 0xfff1e0, fill = 0x9db8ff, rim = 0xffffff, target = [0, 0, 0], size = 6 } = {}) {
  const sky = new THREE.HemisphereLight(0xdfe8ff, 0x1a1712, 0.4 * intensity);
  const k = new THREE.DirectionalLight(key, 2 * intensity), f = new THREE.DirectionalLight(fill, 0.6 * intensity), r = new THREE.DirectionalLight(rim, 1.4 * intensity);
  k.position.set(target[0] + 4, target[1] + 6, target[2] + 5);
  f.position.set(target[0] - 6, target[1] + 2, target[2] + 3);
  r.position.set(target[0] - 1, target[1] + 4, target[2] - 7);
  for (const l of [k, f, r]) { l.target.position.set(target[0], target[1], target[2]); scene.add(l, l.target); }
  const c = k.shadow.camera;
  c.left = c.bottom = -size; c.right = c.top = size; c.near = 0.5; c.far = 40;
  k.shadow.bias = -0.0004; k.shadow.normalBias = 0.02;
  scene.add(sky);
  const setQuality = q => {
    const px = SHADOW[q] ?? 0;
    k.castShadow = px > 0;
    if (px && k.shadow.mapSize.x !== px) { k.shadow.mapSize.set(px, px); k.shadow.map?.dispose(); k.shadow.map = null; }
  };
  setQuality('high');
  return { key: k, fill: f, rim: r, sky, setQuality };
}

/**
 * Soft image-based light from a studio room (three.js's RoomEnvironment), so metal and glass have something to
 * reflect. Sets scene.environment and returns the texture. Call once in gpu.setup, after making the renderer; it draws
 * the room again by itself after a lost context (a phone can take the GPU back), which three.js can't do for it.
 */
export function environment(THREE, renderer, scene, { intensity = 0.4, blur = 0.04 } = {}) {
  const make = () => {
    const pm = new THREE.PMREMGenerator(renderer), tex = pm.fromScene(new THREE.RoomEnvironment(), blur).texture;
    pm.dispose();
    scene.environment?.dispose();
    scene.environment = tex;
  };
  make();
  scene.environmentIntensity = intensity;
  // The room is drawn on the GPU, so a lost context loses it; three.js can rebuild only what it has the data for.
  // three.js listens first (it made the renderer first), so the context is ready again when this runs.
  renderer.domElement.addEventListener('webglcontextrestored', make);
  return scene.environment;
}

// Film grain, seeded by the frame's time, so the same frame gets the same grain.
const GRAIN = {
  uniforms: { tDiffuse: { value: null }, seed: { value: 0 }, amount: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float seed, amount; varying vec2 vUv;
    float h(vec2 p) { return fract(sin(dot(p + seed, vec2(12.9898, 78.233))) * 43758.5453); }
    void main() { vec4 c = texture2D(tDiffuse, vUv); c.rgb += (h(floor(vUv * 1024.0)) - 0.5) * amount; gl_FragColor = c; }`,
};

/**
 * The finishing chain, chosen by quality: ACES tone mapping always; at High, bloom at full size, ambient occlusion if
 * `ao`, and grain; at Medium, bloom at half size and grain; at Low, the scene drawn straight with tone mapping only (the
 * checker times Low, and phones mostly play it). Returns { render(s) }: call it last in gpu.frame with the frame's `s`.
 * It sizes the renderer and the camera's aspect to s.size (unless `shot` set a view offset) and rebuilds its passes only
 * when the size or quality changes, so no frame depends on the one before. `bloom` is the strength (0 for none),
 * `threshold` the brightness bloom starts at, `grain` 0 to 0.1, `ao` true for ambient occlusion at High (costly on phones).
 */
export function postChain(THREE, renderer, scene, camera, { bloom = 0.3, threshold = 0.9, radius = 0.4, exposure = 0.9, grain = 0, ao = false } = {}) {
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = exposure;
  const made = { key: '', composer: null, grain: null };
  const build = (w, h, q) => {
    made.composer?.dispose();
    made.composer = null; made.grain = null;
    if (q === 'low') return;
    const c = new THREE.EffectComposer(renderer, new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: q === 'high' ? 4 : 0 }));
    c.addPass(new THREE.RenderPass(scene, camera));
    if (ao && q === 'high') c.addPass(new THREE.GTAOPass(scene, camera, w, h));
    if (bloom > 0) c.addPass(new THREE.UnrealBloomPass(new THREE.Vector2(q === 'high' ? w : w / 2, q === 'high' ? h : h / 2), bloom, radius, threshold));
    if (grain > 0) { made.grain = new THREE.ShaderPass(GRAIN); made.grain.uniforms.amount.value = grain; c.addPass(made.grain); }
    c.addPass(new THREE.OutputPass());
    made.composer = c;
  };
  return {
    render(s) {
      const { w, h } = s.size, key = `${w}x${h}|${s.quality}`;
      if (key !== made.key) { made.key = key; renderer.setSize(w, h, false); build(w, h, s.quality); }
      if (camera.isPerspectiveCamera && !camera.view?.enabled) { camera.aspect = w / h; camera.updateProjectionMatrix(); }
      if (made.grain) made.grain.uniforms.seed.value = (s.abs % 10007) / 97;
      if (made.composer) made.composer.render(); else renderer.render(scene, camera);
    },
  };
}

// A small hash, so each mote's place comes from its index and the seed alone.
const hash = (i, k) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };

/**
 * Drifting motes (dust in a light beam, snow, embers, sparks): `count` points in a box of `area` [x, y, z] round
 * `center`, each drifting with `wind` [x, y, z] (world units a second) and wrapping round inside the box. Returns
 * { points, at(ms, quality) }: add `points` to the scene in gpu.setup, then call at(s.abs, s.quality) in gpu.frame.
 * Low quality draws a third of them. Places come from (index, seed, ms) alone, and the bounding sphere is fixed, so the
 * frame replays exactly (three.js sorts see-through objects by that sphere).
 */
export function particles(THREE, { count = 600, area = [8, 5, 8], center = [0, 0, 0], wind = [0.05, 0.12, 0], size = 0.035, color = 0xfff2d8, opacity = 0.7, seed = 1 } = {}) {
  const pos = new Float32Array(count * 3), geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(center[0], center[1], center[2]), Math.hypot(area[0], area[1], area[2]) / 2);
  const mat = new THREE.PointsMaterial({ color, size, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending });
  const points = new THREE.Points(geo, mat);
  const at = (ms, quality = 'high') => {
    const sec = ms / 1000, n = quality === 'low' ? Math.ceil(count / 3) : count;
    for (let i = 0; i < n; i++) {
      for (let a = 0; a < 3; a++) {
        const u = hash(i, seed * 3 + a) + (wind[a] * sec) / area[a] + 0.02 * Math.sin(sec * (0.3 + hash(i, seed + 9 + a)) + i);
        pos[i * 3 + a] = center[a] + (u - Math.floor(u) - 0.5) * area[a];
      }
    }
    geo.setDrawRange(0, n);
    geo.attributes.position.needsUpdate = true;
  };
  return { points, at };
}
