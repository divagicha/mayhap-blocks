// @steeriohq/block-space: a sun, Earth with day and night, planets and orbits, drawn with Steerio's g API.
// Units are the engine's: x a fraction of the width, y of the height, radii fractions of the short side.

const TAU = 2 * Math.PI;

// How far one short-side unit reaches across and down, as fractions of the width and the height.
const reach = aspect => [Math.min(1, 1 / aspect), Math.min(1, aspect)];

/** A sun: a bright disc with a soft halo. `glow: true` uses g.glow, which looks better but costs more on low-end phones. */
export function sun(g, x, y, r = 0.05, { color = 'amber', glow = false, alpha = 1 } = {}) {
  if (alpha <= 0) return;
  if (glow) g.glow(x, y, r * 3, color, 0.4 * alpha);
  else g.circle(x, y, r * 1.45, { fill: color, alpha: 0.22 * alpha });
  g.circle(x, y, r, { fill: color, alpha });
}

/** A planet: a plain disc, with an optional ring (Saturn) drawn as a tilted ellipse behind and in front of it. */
export function planet(g, x, y, r = 0.03, { color = 'blue', ring = null, alpha = 1, aspect = 1080 / 1920 } = {}) {
  if (alpha <= 0) return;
  const ringPath = half => {
    const [ax, ay] = reach(aspect), pts = [];
    for (let k = 0; k <= 24; k++) { const t = half * Math.PI + Math.PI * k / 24; pts.push(x + 2.1 * r * Math.cos(t) * ax, y + 0.55 * r * Math.sin(t) * ay); }
    g.path(pts, { color: ring, width: Math.max(0.004, r * 0.12), alpha });
  };
  if (ring) ringPath(1);   // back half
  g.circle(x, y, r, { fill: color, alpha });
  if (ring) ringPath(0);   // front half
}

/** Earth with its day side towards the Sun. `sunAt` is the direction to the Sun in radians (0 = right, Math.PI / 2 = down).
 *  `tilt` (radians, top leaning right) draws the axis; leave it null for none. */
export function earth(g, x, y, r = 0.03, { sunAt = Math.PI, tilt = null, day = 'blue', night = 'surface', alpha = 1, aspect = 1080 / 1920 } = {}) {
  if (alpha <= 0) return;
  const [ax, ay] = reach(aspect), pts = [];
  g.circle(x, y, r, { fill: night, alpha });
  for (let k = 0; k <= 20; k++) { const t = sunAt - Math.PI / 2 + Math.PI * k / 20; pts.push(x + r * Math.cos(t) * ax, y + r * Math.sin(t) * ay); }
  g.path(pts, { closed: true, fill: day, color: day, width: 0.002, alpha });
  if (tilt != null) {
    const dx = 1.35 * r * Math.sin(tilt) * ax, dy = 1.35 * r * Math.cos(tilt) * ay;
    g.line(x - dx, y + dy, x + dx, y - dy, { color: 'text', width: 0.004, alpha: 0.8 * alpha });
  }
}

/** An orbit of `radius` (short-side units) round (cx, cy), drawn as a thin ring. Returns `at(angle)` → [x, y], the point on it
 *  at that angle (0 = right, growing clockwise), to place a planet. `p` draws the ring on (0–1); `draw: false` only measures. */
export function orbit(g, cx, cy, radius, { color = 'line', width = 0.003, p = 1, alpha = 1, draw = true, aspect = 1080 / 1920 } = {}) {
  if (draw && alpha > 0) g.circle(cx, cy, radius, { stroke: color, width, p, alpha });
  const [ax, ay] = reach(aspect);
  return { at: angle => [cx + radius * Math.cos(angle) * ax, cy + radius * Math.sin(angle) * ay] };
}

/** Where along its orbit a body is after `ms`, in radians, for a `period` in ms; `phase` is where it starts. */
export const angleAt = (ms, period, phase = 0) => phase + TAU * (ms / period);
