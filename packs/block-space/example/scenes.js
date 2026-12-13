// The block-space example: one scene per block, so `steerio check-pack` can measure what each one costs.
import { sun, planet, earth, orbit, angleAt } from '@steeriohq/block-space';

function frame(g, s, title) {
  g.bg('bg');
  g.dots(0.055, 'line', 0.3);
  g.label(title, { y: 0.18, color: 'accent', font: 'mono', alpha: s.enter(0, 500) });
}

export default {
  scenes: {
    sun: {
      draw(g, s) {
        frame(g, s, 'sun(g, x, y, r)');
        sun(g, 0.5, 0.36, 0.06 + 0.01 * Math.sin(s.t / 600), { alpha: s.enter(200, 800) });
      },
    },
    planet: {
      draw(g, s) {
        frame(g, s, 'planet(g, x, y, r, { ring })');
        planet(g, 0.5, 0.36, 0.07, { color: 'teal', ring: s.vars.ring === 'ringed' ? 'amber' : null, alpha: s.enter(200, 800) });
      },
    },
    earth: {
      draw(g, s) {
        frame(g, s, 'earth(g, x, y, r, { sunAt, tilt })');
        sun(g, 0.12, 0.36, 0.04);
        earth(g, 0.6, 0.36, 0.09, { sunAt: Math.PI, tilt: 23.4 * Math.PI / 180, alpha: s.enter(200, 800) });
      },
    },
    orbit: {
      draw(g, s) {
        frame(g, s, 'orbit(g, cx, cy, radius).at(a)');
        sun(g, 0.5, 0.36, 0.045);
        const inner = orbit(g, 0.5, 0.36, 0.16, { p: s.enter(0, 1200) }), outer = orbit(g, 0.5, 0.36, 0.3, { p: s.enter(300, 1200) });
        earth(g, ...inner.at(angleAt(s.t, 4000)), 0.025, { sunAt: angleAt(s.t, 4000) + Math.PI });
        planet(g, ...outer.at(angleAt(s.t, 7500, 2)), 0.02, { color: 'negative' });
      },
    },
  },
  result(v) { return v.ring === 'ringed' ? 'Every block, with a ringed planet' : 'Every block, with a plain planet'; },
};
