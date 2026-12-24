/**
 * What the 1950s bolted on: tail fins with rocket lamps, a chrome spear down the flank, covers over the back wheels, bullets on the bumper.
 * All of it is measured from the finished skin, so it follows the sliders and goes on any car. Each takes the toolbox `k` of extras.js.
 */
import { add, mul, norm, lerp, clamp } from './mesh.js';
import { tube } from './parts.js'; import { loft } from './vintage.js';

const SIDES = [[1, 'L'], [-1, 'R']], flip = (p, m) => [p[0] * m, p[1], p[2]];
/** Linear through [z, value] pairs that run towards the tail; the last value holds beyond the end. */
const along = (q) => (z) => { let i = 1; while (i < q.length - 1 && q[i][0] > z) i++; return lerp(q[i - 1][1], q[i][1], clamp((z - q[i - 1][0]) / Math.min(-1e-4, q[i][0] - q[i - 1][0]), 0, 1)); };

/** Fins grow out of the shoulder behind the cabin and end in a slanted blade with lamps in it. */
export function fins(k) {
  const { M, S, X, Z, d, lod, node, claim } = k, fine = lod.detail > 1, cols = S.band.slice(X.C, X.tailEnd + 1), n = [3, 6, 10][lod.detail];
  const x = along(cols.map((c) => [c[5][2], c[5][0]])), edge = along(cols.map((c) => [c[6][2], c[6][1]])), z0 = cols[0][6][2] + 0.05, z1 = Z.tail + 0.015, L = z0 - z1;
  const low = S.bandAt(X.tailEnd, 3).p[1], at = (t, up, m) => { // up: 0 at the shoulder, 1 along the top
    const z = z0 - L * t, h = d.fin * (0.04 + 0.96 * t ** 1.35), y = edge(z); return { z, y, h, x: x(z) + 0.004, back: up * t ** 3 * d.fin * 0.42, m };
  };
  for (const [m, s] of SIDES) {
    const rings = [], top = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n, q = at(t, 1, m), w = lerp(0.03, 0.062, t), foot = q.y - 0.035 - t ** 8 * Math.max(0, q.y - 0.035 - low - 0.02) * 0.55, p = (dx, y, b = 0) => flip([q.x + dx, y, q.z - q.back * b], m), lean = q.h * 0.16;
      rings.push([p(0, foot), p(0.004 + lean * 0.3, q.y + q.h * 0.4, 0.4), p(lean, q.y + q.h, 1), p(lean - 0.018, q.y + q.h + 0.002, 1), p(lean * 0.3 - w * 0.62, q.y + q.h * 0.36, 0.36), p(-w, foot)]);
      top.push({ p: p(lean - 0.009, q.y + q.h, 1), n: [0, 1, 0] });
    }
    claim(loft(M, rings, () => 'Paint', 40), 'Body'); if (!lod.detail) continue;
    claim(M.sweep(top, [[0, -0.013], [0.012, -0.005], [0.012, 0.005], [0, 0.013]], d.trim, {}, 40), 'Body');
    const q = at(1, 1, m), part = node(`Taillight_${s}`, 'Body', [0, 0, 0], { light: 'tail' }), seg = fine ? 10 : 6; // rockets, one above the other
    for (const [u, r] of d.fin > 0.16 ? [[0.3, 0.036], [0.62, 0.03]] : [[0.34, 0.03]]) {
      const c = (o) => flip([q.x - 0.012 + q.h * 0.16 * u, q.y + q.h * u - 0.01, q.z - q.back * u - o], m);
      claim(tube(k, [c(-0.04), c(0.022)], [r * 1.22, r * 1.12], d.trim, seg), part); claim(tube(k, [c(0.018), c(0.06), c(0.1)], [r, r * 0.72, r * 0.12], 'LightTail', seg), part);
    }
  }
}

/** Where the spear runs: straight back from the lamp, and with a second colour below it a drop at the back door. */
export const flash = (t, X) => t.patch === 'band' && t.i >= X.B - 1 && t.i < X.tailEnd && (t.j === 2 || t.j === 3);
export function spear(k, doorParts) {
  const { M, S, X, d, lod, claim } = k; if (!lod.detail) return;
  const strip = (c0, c1, r, m, part, w = 0.021) => {
    if (c1 - c0 < 0.2) return; const n = Math.max(2, Math.ceil((c1 - c0) / (lod.detail > 1 ? 1 : 2))), path = Array.from({ length: n + 1 }, (_, i) => { const q = S.bandAt(lerp(c0, c1, i / n), r, m); return { p: q.p, n: norm([q.n[0], 0, q.n[2]]) }; });
    claim(M.sweep(path, [[-0.004, -w], [0.015, -w * 0.45], [0.015, w * 0.45], [-0.004, w]], d.trim, {}, 30), part);
  };
  for (const [m] of SIDES) {
    const doors = Object.entries(doorParts).filter(([, v]) => v[2] === m), two = d.duo === 'flash';
    for (const r of two ? [4, 2] : [3.55]) {
      const from = r === 2 ? X.B - 1 : X.noseEnd + 0.15, to = X.tailEnd - 0.05; let c = from;
      for (const [part, [a, b]] of doors) { const hinge = Math.max(a, X.doorF); strip(c, hinge - 0.03, r, m, 'Body'); strip(Math.max(from, hinge + 0.03), b - 0.03, r, m, part); c = Math.max(from, b + 0.03); }
      strip(c, to, r, m, 'Body');
    }
    if (two) { const [part] = doors[0], q = [2, 3, 4].map((r) => { const s = S.bandAt(X.B - 1, r, m); return { p: s.p, n: norm([s.n[0], 0, 0]) }; }); claim(M.sweep(q, [[-0.004, -0.021], [0.015, -0.009], [0.015, 0.009], [-0.004, 0.021]], d.trim, {}, 30), part); }
  }
}

/** A panel that hides the upper half of the back wheel. */
export function skirts(k) {
  const { M, S, X, Z, d, lod, node, claim } = k, R = d.wheelRadius, cut = Math.max(d.clearance + 0.07, R * 0.72), cols = S.band.slice(X.archR, X.tailEnd).filter((c) => c[0][1] > cut + 0.01);
  for (const [m, s] of SIDES) {
    const rings = cols.map((c) => { const [x, y, z] = c[0], o = d.round ? c[1][0] + 0.002 : Math.min(x + 0.012, c[1][0]), i = o - 0.02; return [flip([o, y + 0.012, z], m), flip([o - (d.round ? -0.03 : 0.004), cut, z], m), flip([i, cut, z], m), flip([i, y + 0.012, z], m)]; });
    if (rings.length > 2) claim(loft(M, rings, () => 'Paint', 40), node(`Skirt_${s}`, 'Body', [0, 0, 0], { part: 'skirt' }));
  }
}

/** Two chrome cones on the front bumper. */
export function bullets(k, part) {
  const { S, lod, claim } = k; if (!lod.detail) return; const seg = lod.detail > 1 ? 12 : 6;
  for (const [m] of SIDES) { const q = S.bandAt(2.2, 1.95, m), at = (o) => add(q.p, [0, 0.01, o]); claim(tube(k, [at(-0.03), at(0.055), at(0.105), at(0.135)], [0.072, 0.066, 0.04, 0.006], 'Chrome', seg), part); }
}
