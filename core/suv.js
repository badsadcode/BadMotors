/** What people bolt on a car that means to leave the road, or wants to look like it: a roof rack, a bull bar, side steps. car.js calls `offroad`. */
import { lerp } from './mesh.js'; import { tube } from './parts.js';
const SIDES = [[1, 'L'], [-1, 'R']];

/** Two rails along the roof with bars across, or a basket with a floor of slats and a rim. The feet follow the roof. */
function rack(k) {
  const { M, S, Z, d, lod } = k, part = k.node('RoofRack', 'Body', [0, 0, 0], { part: 'roof rack' }), box = (c, s, mat = 'Trim') => k.claim(M.box(c, s, mat, {}), part), fine = lod.detail > 1, basket = d.rack === 'basket';
  const z0 = Z.RF - 0.22, z1 = Math.max(Z.RR + 0.16, z0 - (basket ? 2.4 : 3.2)), L = z0 - z1, mid = (z0 + z1) / 2, hw = Math.min(S.roofX(z0), S.roofX(z1)) - 0.07, y = Math.max(...[0, 0.25, 0.5, 0.75, 1].map((t) => S.roofY(lerp(z0, z1, t)))) + (basket ? 0.075 : 0.05), rail = d.trim === 'Chrome' && !d.matte ? 'Chrome' : 'Trim', feet = L > 1.9 ? [0.04, 0.5, 0.96] : [0.06, 0.94];
  for (const m of [1, -1]) {
    box([m * hw, y, mid], [0.032, 0.028, L], basket ? 'Trim' : rail);
    if (lod.detail) for (const t of feet) { const z = lerp(z0, z1, t), lo = S.roofY(z) - 0.035; const hi = basket ? y + 0.12 : y; box([m * hw, (lo + hi) / 2, z], [0.036, hi - lo, basket ? 0.04 : 0.07]); }
  }
  if (!basket) { if (lod.detail) for (const t of [0.24, 0.76]) box([0, y + 0.018, lerp(z0, z1, t)], [hw * 2, 0.02, 0.05], rail); return; }
  if (!lod.detail) { box([0, y, mid], [hw * 2, 0.03, L]); return; }
  const n = fine ? Math.max(4, Math.round(L / 0.32)) : 3, up = 0.12; for (let i = 0; i <= n; i++) box([0, y, lerp(z0, z1, i / n)], [hw * 2, 0.018, 0.045]);
  for (const m of [1, -1]) { box([m * hw, y + up, mid], [0.026, 0.026, L]); }
  for (const z of [z0, z1]) box([0, y + up, z], [hw * 2, 0.026, 0.026]);
}

/** One bent tube in front of the grille with a second across it, feet on the bumper, and two driving lamps. */
function bull(k) {
  const { M, S, Z, d, lod, disc } = k, part = k.node('BullBar', 'Body', [0, 0, 0], { part: 'bull bar' }), fine = lod.detail > 1, seg = fine ? 6 : 4, r = 0.026, mat = d.trim === 'Chrome' && !d.matte ? 'Chrome' : 'Trim';
  const w = Math.max(0.3, Math.min(0.46, d.width * d.lampInner / 2 - 0.05)), z = Z.nose + 0.13, y0 = Math.max(d.clearance + 0.06, d.bumperTop - 0.24), y1 = Math.min(d.noseY - 0.03, d.lampTop + 0.06), at = (x, y) => [x, y, z - 0.03 * Math.max(0, (y - y0) / (y1 - y0))], pts = [at(w, y0), at(w, y1 - 0.1), at(w - 0.03, y1 - 0.03), at(w - 0.1, y1)];
  k.claim(tube(k, [...pts, ...pts.map(([x, y, q]) => [-x, y, q]).reverse()], r, mat, seg), part);
  k.claim(tube(k, [at(-w, lerp(y0, y1, 0.5)), at(w, lerp(y0, y1, 0.5))], r * 0.85, mat, seg), part);
  for (const m of [1, -1]) k.claim(M.box([m * w, y0 + 0.05, z - 0.11], [0.05, 0.07, 0.22], 'Trim', {}), part);
  for (const m of [1, -1]) disc({ p: add3(at(m * w * 0.52, lerp(y0, y1, 0.5) + 0.105), [0, 0, 0.045]), n: [0, 0, 1] }, 0.07, 'LightHead', part, 0.04, 'Trim');
}
const add3 = (a, b) => a.map((x, i) => x + b[i]);

/** A board along the sill between the wheels, on two brackets. */
function steps(k) {
  const { M, S, Z, d, lod } = k, gap = d.wheelRadius + d.archGap + 0.07, z0 = Z.F - gap, z1 = Z.R + gap, y = d.clearance + 0.035, x = d.width / 2 + 0.035;
  for (const [m, s] of SIDES) {
    const part = k.node(`SideStep_${s}`, 'Body', [m * x, y, (z0 + z1) / 2], { part: 'side step' }); k.claim(M.box([m * x, y, (z0 + z1) / 2], [0.17, 0.04, z0 - z1], 'Trim', {}, lod.detail > 1 ? { chamfer: 0.012 } : {}), part);
    if (lod.detail) { for (const t of [0.12, 0.88]) k.claim(M.box([m * (x - 0.13), y + 0.02, lerp(z0, z1, t)], [0.2, 0.035, 0.06], 'Trim', {}), part); if (lod.detail > 1) k.claim(M.box([m * (x + 0.01), y + 0.022, (z0 + z1) / 2], [0.09, 0.006, (z0 - z1) * 0.84], 'Rubber', {}), part); }
  }
}

export function offroad(k) {
  const { d, lod } = k; if (d.rack && d.rack !== 'none') rack(k); if (d.bull === 'bar' && lod.detail) bull(k); if (d.steps === 'boards') steps(k);
}
