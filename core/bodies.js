/**
 * Truck bodies that work with joints: refuse press, fire ladder, rocket launcher. extras.js (cargoBed) calls them like the ones in loads.js.
 * Each may return { part, y, z }: where the tail lamps go when the body covers their usual place. Side views are [z, y], as in rig.js.
 */
import { space } from './holds.js';
import { place } from './seats.js';
import { lerp } from './mesh.js';
import { tube, slab } from './parts.js';
import { spread } from './rail.js';
import { SIDES, X, Y, beam, plate, pin, ram, fit } from './rig.js';

const Z = [0, 0, 1];
/** The truck's toolbox with what the machine pieces expect. A truck in home-made armour or full chrome has spent its triangles already and gets a plainer body. */
const plain = (k) => k.lod.detail > 1 && ((k.d.armour && k.d.armour !== 'none') || (k.d.dress === 'chrome' && k.d.load !== 'fifth')), 
  tools = (k, box, fine) => ({ ...k, fine, box, lod: plain(k) ? { ...k.lod, detail: 1 } : k.lod, slab: (x, y, z, mat, part = 'Body', o) => slab(k, x, y, z, mat, part, o), tube: (pts, r, mat, part = 'Body', seg = 8, caps = true) => k.claim(tube(k, pts, r, mat, fine ? seg : Math.max(4, Math.round(seg * 0.6)), caps), part) });
export { tools };

/** Rear loader. The tailgate carries the hopper and the press and swings up to empty the body; two bins are tipped in from behind. A bin has the same joint as the comb that lifts it, but stands on its own, so the tailgate can go up without it. */
export function refuse(k0, box, { w, y, L, front, back, fine: f }) {
  const fine = f && !plain(k0), k = tools(k0, box, fine), { d, lod, node } = k, q = Math.min(1, L / 4.2), D = 1.5 * q, zs = back + D, hw = w / 2 - 0.1, T = 0.05, top = Math.max(d.height + 0.12, y + 2.0), y0 = y + 0.02, mid = (front + zs) / 2, len = front - zs, low = back + D < k.Z.R - d.wheelRadius - 0.05;
  // ---- the body: hollow, ribbed, a little rounded at the top
  const tub = node('Bed', 'Body', [0, y, mid], { part: 'bed' }); box([0, y0, mid], [hw * 2, 0.08, len], 'Trim', tub); box([0, top - 0.05, mid], [hw * 2, 0.1, len], 'Paint2', tub, { chamfer: 0.06 }); box([0, (y0 + top) / 2, front - T / 2], [hw * 2 - T * 2, top - y0 - 0.12, T], 'Paint2', tub);
  for (const m of [1, -1]) { box([m * (hw - T / 2), (y0 + top) / 2 - 0.03, mid], [T, top - y0 - 0.06, len], 'Paint2', tub); if (lod.detail) { if (fine) for (const z of [front - 0.05, zs + 0.05]) box([m * (hw + 0.02), (y0 + top) / 2 - 0.02, z], [0.06, top - y0 - 0.1, 0.1], 'Paint2', tub); box([m * (hw + 0.02), y0 + 0.02, mid], [0.06, 0.12, len], 'Trim', tub); for (const h of [0.2, 0.86]) box([m * (hw + 0.015), lerp(y0, top, h), mid], [0.05, 0.07, len - 0.18], 'Paint2', tub); if (fine) for (let i = 1; i < 4; i++) for (const [a, b] of [[0.04, 0.2], [0.86, 0.96]]) box([m * (hw + 0.012), lerp(y0, top, (a + b) / 2), lerp(front, zs, i / 4)], [0.04, (top - y0) * (b - a), 0.07], 'Paint2', tub); } }
  space(k, tub, { w: (hw - T) * 2, y: y0 + 0.04, h: top - y0 - 0.14, z0: zs, z1: front - T });
  // ---- the tailgate, as [z, y]
  const P = [zs - 0.68 * q, y + (low ? 0.95 : 1.24) * q], R = 1.2 * q, hub = [zs, top - 0.05], sill = [back, P[1] - R * 0.72], cover = P[1] + 0.52 * q, n = lod.detail ? 7 : 3, arc = Array.from({ length: n + 1 }, (_, i) => { const a = lerp(Math.asin((P[0] - back) / R), -Math.asin(Math.min(0.95, (zs - P[0]) / R)), i / n); return [P[0] - Math.sin(a) * R, P[1] - Math.cos(a) * R]; }), knee = [zs - 0.62 * q, top];
  const a0 = [zs + 0.3 * q, y + 0.5 * q], b0 = [zs - 0.22 * q, y + 1.15 * q], open = fit(a0, b0, hub, [0, 1.3]);
  const gate = node('Tailgate', 'Body', [0, hub[1], hub[0]], { part: 'tailgate', joint: { axis: X, min: 0, max: open[1] }, cycle: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, open[1], open[1]] }), side = [[zs - 0.004, top], knee, [back, cover], ...arc]; side.at(-1)[0] = zs - 0.004;
  for (const m of [1, -1]) plate(k, side, [m * (hw - T), m * hw], 'Paint2', gate); beam(k, [[zs - 0.004, top], knee, [back, cover]].map(([z, h], i) => ({ t: [z, h], b: [z + (i === 2 ? 0.05 : 0), h - (i === 2 ? 0.03 : 0.06)], w: hw - 0.005 })), 'Paint2', gate);
  beam(k, arc.map((p) => ({ t: [lerp(p[0], P[0], 0.035), lerp(p[1], P[1], 0.035)], b: p, w: hw - 0.005 })), 'Mechanical', gate); box([0, sill[1] - 0.02, back + 0.02], [hw * 2 + 0.04, 0.2, 0.09], 'Trim', gate); // the hopper, and the bar along its lip
  if (lod.detail) for (const m of [1, -1]) { box([m * (hw + 0.012), cover - 0.12 * q, back + 0.22 * q], [0.03, 0.34 * q, 0.2 * q], 'LightIndicator', gate); box([m * (hw + 0.012), sill[1] + 0.32 * q, back + 0.18 * q], [0.03, 0.22 * q, 0.16 * q], 'Trim', gate); if (fine) for (const h of [0.27, 0.36]) box([m * (hw + 0.03), sill[1] + h * q, back + 0.18 * q], [0.02, 0.05, 0.05], h < 0.3 ? 'LightTail' : 'LightReverse', gate); }
  if (fine) { box([0, cover + 0.08, back - 0.012], [hw * 1.5, 0.05, 0.05], 'Trim', gate); for (const m of [1, -1]) k.tube([[m * (hw - 0.08), cover - 0.04, back + 0.02], [m * (hw - 0.08), cover - 0.08, back - 0.1], [m * (hw - 0.08), sill[1] + 0.35, back - 0.1], [m * (hw - 0.08), sill[1] + 0.3, back]], 0.016, 'LightIndicator', gate, 5); }
  // ---- the press: swings back over the hopper, then pushes everything forward
  const r = R - 0.06, press = node('Press', gate, [0, P[1], P[0]], { part: 'press', joint: { axis: X, min: -0.5, max: 0.66 }, cycle: [0, -0.4, -0.4, -0.4, -0.4, -0.4, 0.62, 0.62, -0.45, 0, 0, 0] });
  beam(k, [[0, 0.1, 0.05], [0.05, -0.5 * r, 0.05], [0.02, -0.82 * r, 0.04], [-0.1, -Math.sqrt(r * r - 0.01), 0.012]].map(([z, h, t]) => ({ t: [P[0] + z - t, P[1] + h], b: [P[0] + z + t, P[1] + h], w: hw - T - 0.03 })), 'Frame', press); pin(k, P, hw + 0.03, 0.06, gate);
  for (const [m, s] of SIDES) { ram(k, `Tailgate_${s}`, ['Body', a0], [gate, b0], hub, open, m * (hw + 0.06), 0.045); if (lod.detail) { box([m * (hw + 0.03), a0[1], a0[0]], [0.1, 0.16, 0.16], 'Trim'); box([m * (hw + 0.02), b0[1], b0[0]], [0.08, 0.14, 0.14], 'Trim', gate); } }
  // ---- two bins and the combs that tip them in
  const H = 1.06, zb = back - 0.07, hinge = [back - 0.06, Math.max(sill[1] + 0.2, H + 0.28)], a = 2.35, tip = { L: [0, a, a, 0, 0, 0, 0, 0, 0, 0, 0, 0], R: [0, 0, 0, a, a, 0, 0, 0, 0, 0, 0, 0] };
  for (const [m, s] of SIDES) {
    const x = m * Math.min(0.42, hw * 0.45), joint = { axis: X, min: 0, max: a }, comb = node(`Comb_${s}`, gate, [x, hinge[1], hinge[0]], { part: 'bin lift', joint, cycle: tip[s] }), bin = node(`Bin_${s}`, 'Body', [x, hinge[1], hinge[0]], { part: 'bin', stands: true, joint, cycle: tip[s] }), at = (h) => lerp(0.21, 0.27, h / H);
    pin(k, hinge, 0.22, 0.035, comb, 'Mechanical', x); for (const e of [-0.16, 0.16]) box([x + e, (hinge[1] + H - 0.12) / 2, back - 0.045], [0.06, hinge[1] - H + 0.16, 0.035], 'Mechanical', comb); box([x, H - 0.06, back - 0.045], [0.4, 0.09, 0.035], 'LightIndicator', comb);
    const zc = zb - 0.29; k.claim(k.M.solid([[0.07, 0.86], [H, 1]].map(([h, t]) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => [x + u * at(h), h, zc + v * 0.27 * t])).reduce((_, B, i, A) => (i ? [A[0], A[1], ...[0, 1, 2, 3].map((j) => [A[0][j], A[0][(j + 1) % 4], A[1][(j + 1) % 4], A[1][j]])] : 0), 0), 'Bin', {}), bin);
    const lid = node(`Lid_${s}`, bin, [x, H + 0.02, zc - 0.27], { part: 'lid', stands: true, joint: { axis: X, min: -1.9, max: 0 }, cycle: tip[s].map((v) => (v ? -1.5 : 0)) }); box([x, H + 0.02, zc + 0.01], [0.58, 0.05, 0.58], 'Bin', lid); if (lod.detail) box([x, H + 0.055, zc], [0.44, 0.03, 0.4], 'Bin', lid);
    if (lod.detail) { k.tube([[x - 0.2, H - 0.02, zc - 0.33], [x + 0.2, H - 0.02, zc - 0.33]], 0.016, 'Bin', bin, 5); for (const e of [-1, 1]) { k.tube([[x + e * 0.215, 0.1, zc - 0.21], [x + e * 0.26, 0.1, zc - 0.21]], 0.1, 'Rubber', bin, 12); box([x + e * 0.2, H - 0.03, zc - 0.29], [0.03, 0.05, 0.1], 'Bin', bin); } }
  }
  return { part: gate, y: sill[1] - 0.02, z: back - 0.045 };
}

/** Fire engine: lockers with roller shutters, and a ladder of three lengths on a turntable. It rests over the cab. */
export function fireLadder(k0, box, { w, y, L, front, back, fine: f }) {
  const fine = f && !plain(k0), k = tools(k0, box, fine), { d, lod, node } = k, top = Math.min(d.height - 0.16, y + 1.45), mid = (front + back) / 2, hw = w / 2, body = node('Bed', 'Body', [0, y, mid], { part: 'bed' }), foot = Math.max(d.clearance + 0.06, y - 0.62);
  box([0, (y + top) / 2, mid], [w - 0.06, top - y, L], 'Paint', body, { chamfer: 0.05 }); box([0, top + 0.012, mid], [w - 0.24, 0.03, L - 0.1], 'Mechanical', body);
  const wheels = [k.Z.R + (d.axles > 1 ? d.wheelRadius * 2 + 0.14 : 0) + d.wheelRadius + 0.12, k.Z.R - d.wheelRadius - 0.12], pods = [[front, wheels[0]], [wheels[1], back]].filter(([a, b]) => a - b > 0.35);
  for (const [a, b] of pods) for (const m of [1, -1]) box([m * (hw - 0.3), (foot + y) / 2, (a + b) / 2], [0.54, y - foot + 0.01, a - b], 'Paint', body);
  if (lod.detail) for (const m of [1, -1]) { // shutters: the outer ones reach down beside the wheels
    const n = Math.max(2, Math.round(L / 1.25)), step = (L - 0.16) / n; for (let i = 0; i < n; i++) { const z1 = front - 0.08 - i * step, z0 = z1 - step + 0.07, deep = pods.some(([a, b]) => z1 <= a + 0.01 && z0 >= b - 0.01), lo = deep ? foot + 0.07 : y + 0.1, hi = top - 0.16; box([m * (hw - 0.026), (lo + hi) / 2, (z0 + z1) / 2], [0.03, hi - lo, z1 - z0], 'Rim', body); if (fine) { for (const h of spread(lo, hi, deep ? 9 : 6)) box([m * (hw - 0.01), h, (z0 + z1) / 2], [0.012, 0.018, z1 - z0 - 0.02], 'Mechanical', body); box([m * (hw - 0.006), lo + 0.06, (z0 + z1) / 2], [0.025, 0.03, (z1 - z0) * 0.5], 'Trim', body); } }
    box([m * (hw - 0.02), y + 0.045, mid], [0.04, 0.07, L], 'Paint2', body); box([m * (hw - 0.02), top - 0.07, mid], [0.035, 0.1, L - 0.04], 'Paint2', body); for (const z of [front - 0.14, back + 0.14]) box([m * (hw - 0.07), top + 0.06, z], [0.1, 0.09, 0.16], 'LightBeacon', body);
  }
  if (lod.detail) { box([0, (y + top) / 2, back - 0.004], [w * 0.42, (top - y) * 0.8, 0.03], 'Rim', body); if (fine) { for (const h of spread(y + 0.16, top - 0.16, 7)) box([0, h, back - 0.02], [w * 0.41, 0.018, 0.012], 'Mechanical', body); for (const m of [1, -1]) k.tube([[m * w * 0.3, y + 0.35, back - 0.05], [m * w * 0.3, y + 0.35, back + 0.02]], 0.17, 'Cargo', body, 14); } }
  // ---- turntable, ladder and its ram, as [z, y]
  const zt = back + Math.min(0.85, L * 0.24), yL = Math.max(d.height + 0.3, top + 0.62), hub = [zt - 0.42, yL], tip = d.length / 2 - 0.05, reach = tip - hub[0], a0 = [hub[0] + 0.12, yL - 0.44], b0 = [hub[0] + 1.15, yL - 0.05], lim = fit(a0, b0, hub, [-1.22, 0]), far = +(reach * 0.72).toFixed(3);
  k.tube([[0, top - 0.02, zt], [0, top + 0.12, zt]], 0.62, 'Trim', body, 20); const T = node('Turntable', 'Body', [0, top + 0.12, zt], { part: 'turntable', joint: { axis: Y, min: -Math.PI, max: Math.PI }, cycle: [0, 0, 0, 0, 1.2, 1.2, 1.2, 1.2, 0, 0, 0, 0] });
  k.tube([[0, top + 0.12, zt], [0, top + 0.2, zt]], 0.6, 'Paint2', T, 20); for (const m of [1, -1]) plate(k, [[hub[0] - 0.12, top + 0.18], [zt + 0.42, top + 0.18], [hub[0] + 0.14, yL + 0.1], [hub[0] - 0.12, yL + 0.1]], [m * 0.36, m * 0.41], 'Paint2', T); pin(k, hub, 0.44, 0.05, T);
  if (lod.detail) { const x = 0.56; if (lod.open) place(k, T, [x, top + 0.31, zt - 0.4], { role: 'operator' }); box([x, top + 0.42, zt - 0.1], [0.26, 0.42, 0.24], 'Trim', T, { chamfer: 0.03 }); box([x, top + 0.26, zt - 0.42], [0.34, 0.1, 0.32], 'Seat', T); box([x, top + 0.5, zt - 0.57], [0.34, 0.42, 0.07], 'Seat', T); }
  const legs = [[0.31, 0], [0.25, 0.035], [0.19, 0.07]]; let up = T;
  legs.forEach(([x, h], i) => { const z0 = hub[0] + (i ? 0.25 + i * 0.12 : -0.1), z1 = tip - (2 - i) * 0.12, yb = yL + h, name = i ? `Ladder_${i + 1}` : 'Ladder', part = node(name, up, [0, i ? yb : hub[1], i ? z0 : hub[0]], i ? { part: 'ladder', joint: { axis: Z, slide: true, min: 0, max: far }, cycle: [0, 0, 0, 0, 0, far, far, 0, 0, 0, 0, 0] } : { part: 'ladder', joint: { axis: X, min: lim[0], max: 0 }, cycle: [0, 0, lim[0] * 0.5, lim[0] * 0.85, lim[0] * 0.85, lim[0] * 0.85, lim[0] * 0.85, lim[0] * 0.85, lim[0] * 0.85, lim[0] * 0.4, 0, 0] }), mat = 'Rim', zm = (z0 + z1) / 2; up = part;
    for (const m of [1, -1]) { box([m * x, yb, zm], [0.04, 0.07, z1 - z0], mat, part); if (lod.detail) { box([m * x, yb + 0.26 - i * 0.02, zm], [0.03, 0.035, z1 - z0 - 0.1], mat, part); const n = fine ? 10 : 2; for (let j = 0; j <= n; j++) box([m * x, yb + 0.13, lerp(z0 + 0.07, z1 - 0.07, j / n)], [0.022, 0.24, 0.022], mat, part); } }
    if (lod.detail) for (const z of spread(z0, z1, fine ? Math.round((z1 - z0) / 0.32) : 5)) box([0, yb, z], [x * 2, 0.03, 0.035], mat, part); else box([0, yb, zm], [x * 2, 0.02, z1 - z0], mat, part);
    if (i === 2 && fine) { k.tube([[0, yb + 0.03, z1 - 0.3], [0, yb + 0.17, z1 - 0.26], [0, yb + 0.19, z1 + 0.08]], [0.03, 0.045, 0.035], 'Paint', part, 8); for (const m of [1, -1]) k.tube([[m * x, yb + 0.31, z1 - 0.14], [m * x, yb + 0.31, z1 - 0.03]], [0.05, 0.075], 'LightHead', part, 8); } });
  for (const [m, s] of SIDES) ram(k, `Ladder_${s}`, [T, a0], ['Ladder', b0], hub, lim, m * 0.24, 0.05);
  // ---- jacks: down before anything goes up
  for (const [e, z] of [['F', front - 0.18], ['R', back + 0.2]]) for (const [m, s] of SIDES) { const x = m * (hw - 0.16), low = foot + 0.02, j = node(`Jack_${e}${s}`, 'Body', [x, low, z], { part: 'jack', joint: { axis: Y, slide: true, min: -(low - 0.06), max: 0 }, cycle: [0, ...Array(10).fill(0.06 - low), 0] }); k.tube([[x, low, z], [x, y - 0.02, z]], 0.05, 'Chrome', j, 8); box([x, low - 0.03, z], [0.3, 0.06, 0.24], 'Mechanical', j); }
  return { part: 'Body', y: y - 0.16, z: back - 0.012 };
}

/** Rocket launcher: a block of tubes on a turntable. The tubes point over the cab, and lie flat on the road. */
export function rockets(k0, box, { w, y, L, front, back, fine: f }) {
  const fine = f && !plain(k0), k = tools(k0, box, fine), { d, lod, node } = k, mid = (front + back) / 2, deck = node('Bed', 'Body', [0, y, mid], { part: 'bed' }), zt = back + Math.min(0.95, L * 0.3), hub = [back + 0.5, y + 0.52], cols = 10, rows = 4, step = Math.min(0.2, (w - 0.24) / cols), r = step * 0.45, z0 = back + 0.04, z1 = front - 0.1, a0 = [hub[0] + 0.15, y + 0.2], b0 = [hub[0] + 1.15, hub[1] + 0.02], lim = fit(a0, b0, hub, [-0.88, 0]);
  box([0, y - 0.03, mid], [w, 0.1, L], 'Paint', deck); if (lod.detail) box([0, y + 0.024, mid], [w - 0.14, 0.012, L - 0.12], 'Mechanical', deck); k.tube([[0, y, zt], [0, y + 0.1, zt]], 0.55, 'Trim', deck, 18);
  const base = node('Launcher', 'Body', [0, y + 0.1, zt], { part: 'turntable', joint: { axis: Y, min: -1.7, max: 1.7 }, cycle: [0, 0, 0, 0.7, 0.7, 0.7, 0.7, -0.4, -0.4, 0, 0, 0] }); k.tube([[0, y + 0.1, zt], [0, y + 0.18, zt]], 0.52, 'Paint', base, 18); for (const m of [1, -1]) plate(k, [[hub[0] - 0.13, y + 0.17], [zt + 0.4, y + 0.17], [hub[0] + 0.12, hub[1] + 0.05], [hub[0] - 0.13, hub[1] + 0.05]], [m * 0.42, m * 0.48], 'Paint', base); pin(k, hub, 0.52, 0.055, base);
  const rack = node('Rack', base, [0, hub[1], hub[0]], { part: 'rocket rack', joint: { axis: X, min: lim[0], max: lim[1] }, cycle: [0, 0.4, 0.8, 0.8, 0.8, 0.8, 0.5, 0.5, 0.9, 0.9, 0.4, 0].map((q) => (q ? q * lim[0] : 0)) }), yb = hub[1] + 0.1, W = cols * step, H = rows * step;
  box([0, yb - 0.04, (z0 + z1) / 2], [W * 0.92, 0.07, z1 - z0 - 0.5], 'Paint', rack);
  if (!lod.detail) { box([0, yb + H / 2, (z0 + z1) / 2], [W, H, z1 - z0], 'Paint', rack); box([0, yb + H / 2, z1], [W * 0.94, H * 0.9, 0.02], 'Underbody', rack); box([0, yb + H / 2, z0], [W * 0.94, H * 0.9, 0.02], 'Underbody', rack); }
  else { for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) { const x = (i - (cols - 1) / 2) * step, h = yb + (j + 0.5) * step; for (const f of k.tube([[x, h, z0], [x, h, z1]], r, 'Frame', rack, fine ? 8 : 6)) if (f && !(f.v.length === 4 && Math.abs(k.M.areaNormal(f)[2]) < 1e-6)) f.mat = 'Underbody'; if (fine) k.tube([[x, h, z1], [x, h, z1 + 0.05]], [r * 0.55, r * 0.12], 'Mechanical', rack, 5); }
    for (const t of [0.1, 0.5, 0.9]) { const z = lerp(z0, z1, t); for (const m of [1, -1]) box([m * (W / 2 + 0.015), yb + H / 2, z], [0.05, H + 0.08, 0.07], 'Paint', rack); box([0, yb + H + 0.02, z], [W + 0.08, 0.04, 0.07], 'Paint', rack); } }
  for (const [m, s] of SIDES) ram(k, `Rack_${s}`, [base, a0], [rack, b0], hub, lim, m * 0.3, 0.05); return null;
}
