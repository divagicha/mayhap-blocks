// The block-3d example: one 3D scene shared by three entries, each showing a part of the pack, so `steerio check-pack`
// can measure them. The 3D layer is built once in gpu.setup; gpu.frame sets everything from s and renders.
import * as THREE from 'three';
import { timeline, orbitPoint, shot, studioLights, environment, postChain, particles } from '@steeriohq/block-3d';

const FINISH = { gold: { color: 0xd8a64a, roughness: 0.28 }, chrome: { color: 0xc4ccd6, roughness: 0.18 } };
// the turntable's speed in turns a second: it eases up in the camera entry, and integral() turns that into an angle
const SPIN = timeline([{ at: 0, turns: 0.05 }, { at: 22000, turns: 0.05 }, { at: 26000, turns: 0.12 }]);
// where each entry's camera sits, in ms from the start of that entry
const SHOTS = {
  light: [{ at: 0, pos: [0, 2.2, 13], look: [0, 1.1, 0], fov: 30 }],
  motes: [{ at: 0, pos: [4, 2.6, 11.5], look: [0, 1.2, 0], fov: 30 }, { at: 8000, pos: [4.8, 2.8, 10.5], look: [0, 1.2, 0] }],
  camera: [{ at: 0, pos: orbitPoint([0, 1, 0], 13, 1.5, 1.2), look: [0, 1.1, 0], fov: 30 }, { at: 6000, pos: orbitPoint([0, 1, 0], 10.5, 0.8, 2.2), look: [0, 1.1, 0] }, { at: 7000, ease: 'hold', pos: [0, 9, 8.5], look: [0, 1, 0], fov: 32 }],
};
const all = {};   // made once in setup: three.js rebuilds them by itself after a lost context

const gpu = {
  setup(gl) {
    if (all.renderer) return;
    const renderer = all.renderer = new THREE.WebGLRenderer({ canvas: gl.canvas, context: gl });
    renderer.shadowMap.enabled = true;
    const scene = all.scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b0d12);
    scene.fog = new THREE.Fog(0x0b0d12, 14, 26);   // the floor fades into the background: no horizon line
    all.camera = new THREE.PerspectiveCamera(34, 9 / 16, 0.1, 60);
    all.lights = studioLights(THREE, scene, { target: [0, 1, 0], size: 4 });
    environment(THREE, renderer, scene);
    all.post = postChain(THREE, renderer, scene, all.camera, { bloom: 0.25, grain: 0.03 });
    all.metal = new THREE.MeshStandardMaterial({ metalness: 1, roughness: 0.25 });
    all.knot = new THREE.Mesh(new THREE.TorusKnotGeometry(0.8, 0.26, 160, 24), all.metal);
    all.knot.position.y = 1.3; all.knot.castShadow = true;
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.4, 0.24, 64), new THREE.MeshStandardMaterial({ color: 0x1b1e26, roughness: 0.6 }));
    stand.position.y = 0.12; stand.receiveShadow = true;
    const floor = new THREE.Mesh(new THREE.CircleGeometry(12, 64), new THREE.MeshStandardMaterial({ color: 0x0b0d12, roughness: 1 }));
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
    all.dust = particles(THREE, { count: 500, area: [6, 4, 6], center: [0, 2, 0], seed: 3 });
    scene.add(all.knot, stand, floor, all.dust.points);
  },
  frame(gl, s) {
    const f = FINISH[s.vars.finish];
    all.metal.color.setHex(f.color); all.metal.roughness = f.roughness;
    all.knot.rotation.y = 2 * Math.PI * SPIN.integral('turns', s.abs);
    all.dust.points.visible = s.entry !== 'light';
    all.dust.at(s.abs, s.quality);
    all.lights.setQuality(s.quality);
    shot(all.camera, s.t, SHOTS[s.entry], { size: s.size, shift: 0.1 });
    all.post.render(s);
  },
};

export default {
  scenes: {
    light: { gpu, draw(g, s) { g.label('studioLights · environment · postChain', { y: 0.14, color: 'text', font: 'mono', alpha: s.enter(0, 500) }); } },
    motes: { gpu, draw(g, s) { g.label('particles', { y: 0.14, color: 'text', font: 'mono', alpha: s.enter(0, 500) }); } },
    camera: { gpu, draw(g, s) { g.label('shot · orbitPoint · timeline', { y: 0.14, color: 'text', font: 'mono', alpha: s.enter(0, 500) }); } },
  },
};
