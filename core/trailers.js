/**
 * Semi-trailers. `semi()` draws one from its coupling back, so the same trailer stands by itself on its legs (fleet.js) or hangs on a tractor (rigs.js).
 * Every one couples at the same height, COUPLE metres, unless its wheels need more room. The kingpin is NOSE metres behind the front wall.
 * Side views are drawn as [z, y].
 */
import { space } from './holds.js';
import { lerp } from './mesh.js';
import { SIDES, X, Y, beam, ram } from './rig.js';
import { loft } from './vintage.js'; import { cargo } from './parts.js'; import { spread } from './rail.js';

export const COUPLE = 1.16, NOSE = 1.05;
export const coupleHeight = (R) => Math.max(COUPLE, R * 2 + 0.14);

/** Turns a ring with an odd number of corners half round, so that it stands on a corner. */
function half(M, fs, y, z) { for (const v of new Set(fs.flatMap((f) => f.v))) M.p[v] = [M.p[v][0], 2 * y - M.p[v][1], 2 * z - M.p[v][2]]; for (const f of fs) if (f.n) f.n = f.n.map(([a, b, c]) => [a, -b, -c]); }
/** The faces of a lorry wheel. Two tyres side by side are one ring with a groove in it. `far`: fewer corners, for whatever has a dozen wheels. */
export function lorryWheel({ M, lod, claim }, part, [x, y, z], m, R, W, { twin = false, rim = 0.56, mat = 'Rim', many = false } = {}) {
  const w = W / 2, r = R * rim, s = twin ? W + 0.03 : 0, seg = (many ? [6, 8, 11] : [8, 10, 14])[lod.detail], turned = (prof, stuff, on) => { const fs = M.lathe([x, y, z], prof.map(([q, rr]) => [q * m, rr]), seg, stuff, {}, 40); if (on) for (const f of fs) { f.v.reverse(); f.n?.reverse(); } if (seg % 2) half(M, fs, y, z); claim(fs, part); };
  const groove = twin ? [[-w * 0.84, R], [-w - 0.015, R * 0.84], [w * 0.84 - s, R]] : [], fine = lod.detail > 1;
  turned(!lod.detail ? [[w, r], [w * 0.9, R], [-w * 0.9 - s, R], [-w - s, r]] : fine ? [[w * 0.9, r], [w, R * 0.86], [w * 0.82, R], ...groove, [-w * 0.82 - s, R], [-w - s, R * 0.86], [-w * 0.9 - s, r]] : [[w, r], [w * 0.86, R], ...groove, [-w * 0.86 - s, R], [-w - s, r]], 'Rubber', m > 0);
  turned(!lod.detail ? [[w, r], [w * 0.5, 0]] : twin ? [[w * 0.92, r], ...(fine ? [[w * 0.8, r * 0.94]] : []), [-w * 0.5, r * 0.8], [-w * 0.3, r * 0.42], [w * 0.5, r * 0.34], [w * 0.55, 0]] : [[w * 0.92, r], ...(fine ? [[w * 0.75, r * 0.9]] : []), [w * 0.4, r * 0.78], [w * 0.55, r * 0.4], [w * 1.02, r * 0.32], [w * 1.04, 0]], mat, m < 0);
  turned([[-w * 0.9 - s, r * 1.02], [-w * 0.9 - s, 0]], 'Underbody', m > 0);
}
/** One with a node of its own. `x` is the outer tyre's middle. */
export function roadWheel(t, name, [x, y, z], R, W, { twin = false, axle = 0, parent = 'Body', many = false } = {}) {
  const m = Math.sign(x), part = t.node(name, parent, [x, y, z], { part: 'wheel', wheel: { radius: +R.toFixed(3), width: +(twin ? W * 2 + 0.03 : W).toFixed(3), side: m > 0 ? 'left' : 'right', axle, steer: 0 } }); lorryWheel(t, part, [x, y, z], m, R, W, { twin, many });
}

/** Frame rails, kingpin plate, axles, wheels, bumper and lamps: the same under every body. Returns the heights a body needs. */
function chassis(t, o) {
  const { lod, fine } = t, { W, y, zk, z1, z0, R, tw, twin, axles, deck = y + 0.12 } = o, x = W / 2 - 0.05 - tw / 2, low = y - 0.26, sag = o.step ?? zk - 2.2, last = axles.at(-1);
  if (!o.bare) for (const m of [1, -1]) beam(t, [{ t: [z1 - 0.12, deck - 0.02], b: [z1 - 0.12, y], w: 0.05 }, { t: [sag + 0.5, deck - 0.02], b: [sag + 0.5, y], w: 0.05 }, { t: [sag, deck - 0.02], b: [sag, low], w: 0.05 }, { t: [z0 + 0.08, deck - 0.02], b: [z0 + 0.08, low + 0.06], w: 0.05 }], 'Trim', 'Body', m * 0.46);
  t.slab([-0.62, 0.62], [y - 0.004, y + 0.03], [zk - 0.75, zk + 0.75], 'Mechanical');
  if (!o.rig) { t.tube([[0, y - 0.09, zk], [0, y + 0.01, zk]], 0.038, 'Mechanical', t.node('Kingpin', 'Body', [0, y, zk], { part: 'coupling', couple: 'kingpin' }), 10); }
  axles.forEach((z, i) => {
    t.box([0, R, z], [W - 0.7, 0.13, 0.13], 'Mechanical'); if (fine) for (const m of [1, -1]) beam(t, [{ t: [z + 0.42, low + 0.04], b: [z + 0.5, low - 0.08], w: 0.05 }, { t: [z, R + 0.08], b: [z, R - 0.08], w: 0.05 }], 'Trim', 'Body', m * 0.46);
    for (const [m, s] of SIDES) roadWheel(t, `Wheel_${o.rig ? 'T' : ''}${i + 1}${s}`, [m * x, R, z], R, tw, { twin, axle: i, many: !!o.rig });
  });
  if (fine && o.guards) for (const [m] of SIDES) for (const z of axles) { const Q = Math.min(R + 0.055, deck - 0.05 - R), a = [0.35, 0.95, 1.57, 2.19, 2.79]; beam(t, a.map((q) => ({ t: [z + Math.cos(q) * (Q + 0.018), R + Math.sin(q) * (Q + 0.018)], b: [z + Math.cos(q) * Q, R + Math.sin(q) * Q], w: tw / 2 + 0.03 })), 'Plastic', 'Body', m * x); }
  if (lod.detail) for (const [m] of SIDES) t.box([m * x, lerp(R * 0.45, deck, 0.4), last - R - 0.12], [tw * (twin ? 2 : 1) + 0.05, (deck - R * 0.45) * 0.72, 0.012], 'Rubber');
  // legs: wound up while a tractor carries the front
  const zl = o.legs ?? zk - 2.55, up = o.rig ? 0.42 : 0; for (const [m, s] of SIDES) { const lx = m * 0.72; t.box([lx, lerp(y - 0.62, deck, 0.5), zl], [0.13, deck - y + 0.62, 0.13], 'Mechanical'); const leg = o.rig ? 'Body' : t.node(`Leg_${s}`, 'Body', [lx, 0, zl], { part: 'leg', joint: { axis: Y, min: 0, max: 0.42, slide: true }, cycle: o.idle ? Array(o.idle).fill(0) : [0, 0.42, 0.42, 0] }); t.box([lx, up + (y - 0.6 - up) / 2 + 0.05, zl], [0.095, y - 0.5 - up, 0.095], 'Mechanical', leg); t.box([lx, up + 0.02, zl], [0.26, 0.04, 0.26], 'Trim', leg); }
  if (lod.detail) { t.box([0, y - 0.34, zl], [1.4, 0.06, 0.06], 'Mechanical'); if (fine && !o.rig) t.tube([[0.78, y - 0.3, zl + 0.02], [W / 2 - 0.06, y - 0.3, zl + 0.02], [W / 2 - 0.06, y - 0.5, zl + 0.02]], 0.014, 'Mechanical', 'Body', 5); }
  // sides and stern
  if (o.guards && lod.detail) for (const m of [1, -1]) { const a = zl - 0.25, b = axles[0] + R + 0.25; if (a - b > 0.8) { for (const h of [0.5, 0.82]) t.box([m * (W / 2 - 0.04), h, (a + b) / 2], [0.03, 0.12, a - b], o.guardMat ?? 'Rim'); for (const q of spread(a - 0.2, b + 0.2, 3)) t.box([m * (W / 2 - 0.075), lerp(0.44, deck, 0.5), q], [0.04, deck - 0.44, 0.06], 'Trim'); } }
  const bump = t.node(o.rig ? 'Bumper_Trailer' : 'Bumper_Rear', 'Body', [0, 0, 0], { part: 'bumper' }), by = 0.56; t.box([0, by, z0 + 0.1], [W - 0.12, 0.12, 0.08], o.us ? 'Trim' : 'Rim', bump); for (const m of [1, -1]) t.box([m * 0.46, lerp(by, low + 0.1, 0.5), z0 + 0.12], [0.08, low + 0.16 - by, 0.08], 'Trim', bump);
  for (const [m, s] of SIDES) { const lamp = t.node(o.rig ? `Taillight_T${s}` : `Taillight_${s}`, 'Body', [0, 0, 0], { light: 'tail' }), lx = m * (W / 2 - 0.27), ly = Math.min(deck - 0.12, 0.98); t.box([lx, ly, z0 + 0.05], [0.44, 0.15, 0.06], 'Trim', lamp); t.box([lx + m * 0.1, ly, z0 + 0.015], [0.2, 0.1, 0.02], 'LightTail', lamp); t.box([lx - m * 0.1, ly, z0 + 0.015], [0.12, 0.1, 0.02], 'LightIndicator', lamp); if (fine) { t.box([lx - m * 0.02, lerp(ly, deck, 0.6), z0 + 0.09], [0.05, 0.1, 0.05], 'Trim'); if (/box|curtain|flat/.test(o.kind)) for (const q of spread(z1 - 0.8, z0 + 0.8, 4)) t.box([m * (W / 2 - 0.012), deck - 0.07, q], [0.03, 0.05, 0.1], 'LightIndicator', lamp); } }
  if (fine) t.box([0, 0.78, z0 + 0.05], [0.52, 0.11, 0.012], 'Plate'); if (lod.detail) t.box([0, 0.86, z0 + 0.08], [W - 1, 0.05, 0.04], 'Trim');
  return deck;
}

/** Four walls, a roof and two doors at the back. Close up it is hollow; from afar one block. */
function closedBox(t, o, y0, y1) {
  const { lod, fine } = t, { W, z1, z0, soft } = o, hw = W / 2, T = 0.035, zb = z0 + 0.07, L = z1 - zb, zm = (z1 + zb) / 2;
  t.slab([-hw + 0.01, hw - 0.01], [y0 - 0.1, y0], [z0 + 0.02, z1 - 0.01], 'Trim'); space(t, 'Body', { w: W - T * 2, y: y0 + 0.02, h: y1 - T - y0 - 0.02, z0: zb, z1: z1 - T });
  if (!lod.open) t.slab([-hw, hw], [y0, y1], [zb, z1], 'Paint');
  else {
    t.slab([-hw + T, hw - T], [y0, y0 + 0.02], [zb, z1 - T], 'Wood'); for (const m of [1, -1]) t.slab([m * (hw - T), m * hw], [y0, y1 - T], [zb, z1 - T], 'Paint');
    t.slab([-hw, hw], [y0, y1 - T], [z1 - T, z1], 'Paint'); t.slab([-hw, hw], [y1 - T, y1], [zb, z1], soft ? 'Canvas' : 'Paint');
  }
  if (lod.detail) for (const m of [1, -1]) { // rails and corner posts
    const metal = o.us ? 'Chrome' : 'Rim'; t.box([m * (hw - 0.01), y0 - 0.02, zm], [0.05, 0.13, L], metal); t.box([m * (hw - 0.01), y1 - 0.035, zm], [0.045, 0.085, L + 0.01], metal); t.box([m * (hw - 0.03), (y0 + y1) / 2, z1 - 0.02], [0.08, y1 - y0, 0.06], metal);
  }
  if (fine && soft) for (const m of [1, -1]) for (const z of spread(z1 - 0.4, z0 + 0.45, Math.round(L / 0.95))) { t.box([m * (hw + 0.004), lerp(y0, y1, 0.49), z], [0.014, (y1 - y0) * 0.93, 0.045], 'Trim'); if (!o.rig) t.box([m * (hw + 0.012), y0 + 0.1, z], [0.022, 0.1, 0.07], 'Chrome'); } // straps and buckles
  else if (fine && !o.rig) for (const m of [1, -1]) for (const z of spread(z1 - 0.62, z0 + 0.68, Math.round(L / 1.22))) t.box([m * (hw + 0.002), (y0 + y1) / 2, z], [0.012, y1 - y0 - 0.16, 0.035], 'Paint');
  // stern
  const D = 0.04, zd = zb - D; for (const [m, s] of SIDES) {
    t.box([m * (hw - 0.035), (y0 + y1) / 2, zb - 0.03], [0.07, y1 - y0, 0.07], 'Trim'); const door = t.node(o.rig ? `Door_T${s}` : `Door_B${s}`, 'Body', [m * (hw - 0.07), y0, zd], { hinge: { axis: Y, max: -m * 1.9 }, part: 'door' });
    t.slab([m * 0.006, m * (hw - 0.075)], [y0 + 0.03, y1 - 0.09], [zd, zb], 'Paint', door); if (!lod.detail) continue;
    for (const q of fine ? [0.3, 0.72] : [0.5]) { const lx = m * hw * q; t.tube([[lx, y0 + 0.02, zd - 0.022], [lx, y1 - 0.07, zd - 0.022]], 0.016, 'Rim', door, 5); if (fine) t.box([lx - m * 0.12, y0 + 0.62 + q * 0.2, zd - 0.03], [0.27, 0.035, 0.025], 'Mechanical', door); }
    if (fine && !o.rig) for (const h of [0.12, 0.38, 0.64, 0.9]) t.box([m * (hw - 0.13), lerp(y0, y1, h), zd - 0.008], [0.13, 0.05, 0.02], 'Mechanical', door);
  }
  t.slab([-hw + 0.07, hw - 0.07], [y1 - 0.09, y1], [zb - 0.065, zb], 'Trim'); t.slab([-hw + 0.07, hw - 0.07], [y0 - 0.06, y0 + 0.03], [zb - 0.065, zb], 'Trim');
}

const BODIES = {
  box(t, o) { const y = chassis(t, o); closedBox(t, o, y, o.H); },
  curtain(t, o) { const y = chassis(t, o); closedBox(t, { ...o, soft: true }, y, o.H); },
  flat(t, o) {
    const y = chassis(t, o), { W, z1, z0 } = o, zm = (z1 + z0) / 2, L = z1 - z0; t.box([0, y - 0.02, zm], [W - 0.08, 0.06, L], 'Wood'); for (const m of [1, -1]) t.box([m * (W / 2 - 0.02), y - 0.05, zm], [0.05, 0.15, L + 0.01], 'Paint'); for (const z of [z1, z0]) t.box([0, y - 0.05, z], [W, 0.15, 0.05], 'Paint');
    if (o.cargo !== 'container') { t.box([0, y + 0.55, z1 - 0.02], [W - 0.1, 1.1, 0.05], 'Paint'); if (t.fine) for (const q of [-0.8, 0, 0.8]) t.box([q, y + 0.55, z1 - 0.06], [0.07, 1.08, 0.05], 'Trim'); }
    if (o.cargo === 'logs') for (const m of [1, -1]) for (const z of spread(z1 - 0.9, z0 + 0.8, 5)) t.box([m * (W / 2 - 0.05), y + 0.72, z], [0.07, 1.44, 0.09], 'Mechanical');
    if (t.fine) for (const m of [1, -1]) for (const z of spread(z1 - 0.7, z0 + 0.7, o.rig ? 5 : 9)) t.box([m * (W / 2 + 0.012), y - 0.05, z], [0.03, 0.08, 0.09], 'Mechanical');
    cargo(t, o.cargo, { w: W - (o.cargo === 'logs' ? 0.22 : 0.12), L: L - (o.cargo === 'container' ? 0.05 : 0.35), y: y + 0.012, mid: zm - (o.cargo === 'container' ? 0 : 0.06) }, 'Body');
  },
  tank(t, o) {
    const y = chassis(t, o), { M, lod, claim, fine } = t, { W, z1, z0, H } = o, n = [8, 12, 18][lod.detail], ry = (H - 0.16 - y - 0.02) / 2, rx = Math.min(W / 2 - 0.02, ry * 1.32), cy = y + 0.02 + ry, L = z1 - z0 - 0.35, a = z1 - 0.02, store = space(t, 'Body', { w: rx * 2, y: cy - ry, h: ry * 2, z0: a - L, z1: a }, { kind: 'tank', exact: true, open: false, fill: 0.76 }), ring = (z, s) => Array.from({ length: n }, (_, i) => { const q = ((i + 0.5) / n) * Math.PI * 2; return [Math.cos(q) * rx * s, cy + Math.sin(q) * ry * s, z]; });
    claim(loft(M, [ring(a, 0.45), ring(a - 0.1, 0.84), ring(a - 0.26, 1), ring(a - L + 0.26, 1), ring(a - L + 0.1, 0.84), ring(a - L, 0.45)], () => 'Paint', 50), 'Body');
    for (const z of [a - 0.9, a - L * 0.5, a - L + 0.9]) { t.box([0, y + 0.05, z], [rx * 1.5, 0.3, 0.14], 'Trim'); }
    if (lod.detail) for (const z of spread(a - 0.4, a - L + 0.4, 5)) claim(loft(M, [ring(z + 0.03, 1.006), ring(z + 0.025, 1.014), ring(z - 0.025, 1.014), ring(z - 0.03, 1.006)], () => 'Paint2', 50), 'Body');
    if (lod.detail) { const top = cy + ry; t.box([0, top + 0.01, a - L / 2], [0.62, 0.05, L - 1.3], 'Mechanical'); for (const z of spread(a - 1.6, a - L + 1.6, 3)) t.tube([[0, top, z], [0, top + 0.12, z], [0, top + 0.14, z]], [0.27, 0.27, 0.2], 'Rim', 'Body', 12); if (fine) for (const m of [1, -1]) t.tube([[m * 0.36, top, a - 0.95], [m * 0.36, top + 0.3, a - 1.15], [m * 0.36, top + 0.3, a - L + 1.1], [m * 0.36, top, a - L + 0.9]], 0.018, 'Rim', 'Body', 5); }
    if (fine) { const zr = a - L - 0.06; for (const m of [1, -1]) t.tube([[m * 0.2 + 0.55, 0.72, zr], [m * 0.2 + 0.55, cy + ry * 0.7, zr], [m * 0.2 + 0.55, cy + ry + 0.02, zr + 0.45]], 0.018, 'Rim', 'Body', 5); for (const h of spread(0.9, cy + ry * 0.62, 7)) t.box([0.55, h, zr], [0.4, 0.025, 0.03], 'Rim'); for (const m of [1, -1]) t.tube([[m * (W / 2 - 0.14), y - 0.2, o.axles[0] + o.R + 0.5], [m * (W / 2 - 0.14), y - 0.2, (o.legs ?? o.zk - 2.55) - 0.4]], 0.09, 'Plastic', 'Body', 9); t.box([W / 2 - 0.3, y - 0.36, o.axles[0] + o.R + 0.9], [0.4, 0.36, 0.7], 'Mechanical', 'Body', { chamfer: 0.03 }); } // hose tubes and the valve box
    if (lod.detail) for (const [m] of SIDES) t.box([m * (rx + 0.004), cy, a - L * 0.5], [0.012, 0.34, 0.34], 'LightIndicator', 'Body', { frame: { x: [m, 0, 0], y: [0, 0.7071, 0.7071], z: [0, -0.7071, 0.7071].map((q) => q * m) } });
  },
  dump(t, o) { // a long tub that tips over its tail
    const y = chassis(t, o), { W, z1, z0, H, rig } = o, hw = W / 2, L = z1 - z0 - 0.05, h = H - y, zh = z0 + 0.35, T = 0.05;
    const tub = t.node('Tub', 'Body', [0, y, zh], { part: 'tub', ...(!rig && { joint: { axis: X, min: -0.75, max: 0 }, cycle: [0, -0.75, -0.75, 0] }) }), front = z1 - 0.42, back = z0 + 0.06;
    t.slab([-hw + 0.02, hw - 0.02], [y + 0.02, y + 0.09], [back, front], 'Paint', tub); for (const m of [1, -1]) { t.slab([m * (hw - T), m * hw], [y + 0.02, H], [back, front], 'Paint', tub); t.box([m * (hw - 0.02), H, (front + back) / 2], [0.12, 0.09, front - back], 'Paint', tub); if (t.lod.detail) for (const z of spread(front - 0.25, back + 0.3, t.fine ? 9 : 5)) t.box([m * (hw + 0.012), (y + H) / 2, z], [0.05, h - 0.1, 0.1], 'Paint', tub); }
    t.slab([-hw, hw], [y + 0.02, H], [front - T, front], 'Paint', tub); const gate = t.node('Tailgate', tub, [0, H - 0.05, back], { part: 'tailgate', ...(!rig && { joint: { axis: X, min: 0, max: 0.75 }, cycle: [0, 0.75, 0.75, 0] }) }); t.slab([-hw + 0.01, hw - 0.01], [y + 0.04, H - 0.02], [back - 0.05, back - 0.005], 'Paint', gate); if (t.fine) for (const x of [-0.8, 0, 0.8]) t.box([x, (y + H) / 2, back - 0.07], [0.09, h - 0.2, 0.05], 'Paint', gate);
    if (!rig) ram(t, 'Tub', ['Body', [zh + 1.3, y - 0.42]], ['Tub', [zh + 2.6, y - 0.02]], [zh, y], [-0.75, 0], 0, 0.1, { mats: ['Mechanical', 'Chrome'] });
    cargo(t, o.cargo, { w: W - 0.14, L: front - back - 0.12, y: y + 0.09, mid: (front + back) / 2, h: h * 0.72 }, tub);
  },
  low(t, o) { // gooseneck, a deck close to the ground, ramps for whatever drives on
    const { W, z1, z0, y, zk, R, axles, rig } = o, D = 2 * R + 0.1, neck = zk - 1.9, foot = neck - 0.75, end = z0 + 0.25; chassis(t, { ...o, bare: true, deck: D, legs: neck - 1.05, guards: false });
    for (const m of [1, -1]) beam(t, [{ t: [z1 - 0.05, y + 0.22], b: [z1 - 0.05, y], w: 0.09 }, { t: [neck, y + 0.24], b: [neck, y], w: 0.09 }, { t: [foot, D], b: [foot + 0.12, D - 0.34], w: 0.09 }, { t: [end, D], b: [end, D - 0.3], w: 0.09 }], 'Paint', 'Body', m * 0.52);
    t.slab([-W / 2 + 0.12, W / 2 - 0.12], [y + 0.2, y + 0.25], [neck + 0.1, z1], 'Mechanical'); t.box([0, y + 0.5, z1 - 0.4], [1.5, 0.5, 0.5], 'Paint', 'Body', { chamfer: 0.03 }); if (t.fine) t.tube([[0.4, y + 0.85, z1 - 0.4], [-0.4, y + 0.85, z1 - 0.4]], 0.11, 'Mechanical', 'Body', 9);
    t.slab([-W / 2 + 0.06, W / 2 - 0.06], [D - 0.01, D + 0.05], [end, foot + 0.02], 'Wood'); for (const m of [1, -1]) { t.box([m * (W / 2 - 0.02), D - 0.04, (end + foot) / 2], [0.1, 0.2, foot - end], 'Paint'); if (t.fine) for (const z of spread(foot - 0.4, end + 0.4, 8)) t.box([m * (W / 2 + 0.035), D - 0.05, z], [0.03, 0.08, 0.1], 'Mechanical'); }
    for (const [m, s] of SIDES) { const x = m * (W / 2 - 0.42), q = t.node(`Ramp_${s}`, 'Body', [x, D, end], { part: 'ramp', hinge: { axis: X, max: -(Math.PI / 2 + Math.asin((D - 0.01) / 1.95)) } }); t.box([x, D + 0.97, end - 0.05], [0.7, 1.94, 0.09], 'Paint', q); if (t.fine) for (const h of spread(0.2, 1.8, 9)) t.box([x, D + h, end - 0.002], [0.62, 0.05, 0.03], 'Mechanical', q); }
    space(t, 'Body', { w: W - 0.12, y: D + 0.05, h: 4 - D, z0: end, z1: foot }, { kind: 'deck' });
    if (t.lod.detail) for (const m of [1, -1]) t.box([m * (W / 2 - 0.35), D + 0.02, z0 + 0.12], [0.5, 0.04, 0.3], 'LightTail'); if (!rig) t.hold = { floor: +(D + 0.05).toFixed(3), width: +(W - 0.12).toFixed(3), front: +foot.toFixed(3), rear: +end.toFixed(3) };
  },
  cars(t, o) { // two decks for cars, posts between them, ramps at the back
    const { W, z1, z0, y, zk, R, H, rig } = o, D = 2 * R + 0.1, neck = zk - 1.75, foot = neck - 0.7, end = z0 + 0.12, U = Math.max(D + 1.72, y + 1.75); chassis(t, { ...o, bare: true, deck: D, legs: neck - 1.0, guards: false });
    const tracks = (st, part = 'Body') => { for (const m of [1, -1]) beam(t, st.map(([z, h]) => ({ t: [z, h + 0.02], b: [z, h - 0.06], w: 0.27 })), 'Rim', part, m * 0.68); };
    for (const m of [1, -1]) { const x = m * (W / 2 - 0.06); beam(t, [{ t: [z1 - 0.05, y + 0.2], b: [z1 - 0.05, y], w: 0.055 }, { t: [neck, y + 0.2], b: [neck, y], w: 0.055 }, { t: [foot, D], b: [foot + 0.1, D - 0.26], w: 0.055 }, { t: [end, D], b: [end, D - 0.22], w: 0.055 }], 'Paint', 'Body', x); t.box([x, U, (z1 + end) / 2], [0.09, 0.2, z1 - end], 'Paint'); for (const z of [z1 - 0.12, neck - 0.1, lerp(neck, end, 0.38), lerp(neck, end, 0.7), end + 0.12]) { const from = z > neck - 0.05 ? y : z > foot ? y - 0.1 : D - 0.1; t.box([x, (from + U) / 2, z], [0.09, U - from, 0.13], 'Paint'); } if (t.fine) t.tube([[x, U + 0.08, z1 - 0.1], [x, U + 0.42, z1 - 0.1], [x, U + 0.42, end + 0.1], [x, U + 0.08, end + 0.1]], 0.016, 'Rim', 'Body', 5); }
    tracks([[z1 - 0.1, U + 0.06], [end + 0.05, U + 0.06]]); tracks([[z1 - 0.1, y + 0.22], [neck, y + 0.22], [foot, D + 0.03], [end, D + 0.03]]);
    for (const [zs, h] of [[spread(z1 - 0.3, end + 0.3, 7), U], [spread(foot - 0.2, end + 0.2, 4), D - 0.06]]) for (const z of zs) t.box([0, h, z], [W - 0.14, 0.07, 0.1], 'Trim');
    for (const [m, s] of SIDES) { const x = m * 0.68, q = t.node(`Ramp_${s}`, 'Body', [x, D + 0.03, end], { part: 'ramp', hinge: { axis: X, max: -(Math.PI / 2 + Math.asin((D + 0.01) / 1.95)) } }); t.box([x, D + 0.98, end - 0.05], [0.54, 1.9, 0.07], 'Rim', q); }
    space(t, 'Body', { w: W - 0.2, y: D + 0.05, h: U - D - 0.12, z0: end, z1: foot }, { kind: 'deck' }); space(t, 'Body', { w: W - 0.2, y: U + 0.08, h: 1.7, z0: end, z1: z1 - 0.1 }, { kind: 'deck', doors: [] });
    if (!rig) t.hold = { floor: +(D + 0.05).toFixed(3), width: +(W - 0.24).toFixed(3), height: +(U - D - 0.12).toFixed(3), front: +foot.toFixed(3), rear: +end.toFixed(3), upper: +(U + 0.08).toFixed(3) };
  },
};

/** o: { kind, L, W, H, R, y, zk, us, cargo, rig }. */
export function semi(t, o) {
  const z1 = o.zk + NOSE, z0 = z1 - o.L, us = !!o.us, n = us ? 2 : 3, gap = 2 * o.R + 0.28, stern = us ? o.R + 0.62 : Math.min(Math.max(o.R + 0.7, o.L * 0.24 - gap / 2), o.L - 2 * gap - o.R - 5.2), rear = /low|cars|dump/.test(o.kind) ? o.R + 0.55 : stern;
  const axles = Array.from({ length: n }, (_, i) => z0 + Math.max(o.R + 0.5, rear) + (n - 1 - i) * gap); BODIES[o.kind](t, { ...o, z1, z0, us, axles, twin: us, tw: us ? 0.26 : 0.36, guards: !us, legs: o.zk - (o.rig ? 2.7 : 2.55) }); return { z0, z1, axles };
}

/** A trailer by itself, for fleet.js. */
export function semitrailer(k) {
  const { d } = k, R = Math.min(0.56, d.wheelRadius), y = coupleHeight(R), zk = d.length / 2 - NOSE; k.on = 'road';
  const { axles } = semi(k, { kind: d.carries, L: d.length, W: d.width, H: Math.max(d.height, y + 1), R, y, zk, us: d.us, cargo: d.cargo ?? 'none' });
  k.couple = { type: 'kingpin', at: [0, +y.toFixed(3), +zk.toFixed(3)] }; k.wheelbase = zk - (axles[0] + axles.at(-1)) / 2; k.mass = Math.round(d.length * { box: 460, curtain: 480, flat: 380, tank: 520, dump: 480, low: 640, cars: 620 }[d.carries] / 10) * 10; return 0;
}
