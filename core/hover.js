/**
 * Hovercraft: a small open one and a landing craft that carries a tank. They stand on the ground at y = 0 on a full skirt, nose +Z, and cross water the same way.
 * ring(): a rounded outline whose points keep their place when it grows, shrinks or changes shape, so loops of it join into one skin. skirt() and duct() are made of such loops.
 */
import { space } from './holds.js';
import { add, sub, mul, cross, dot, norm, lerp, clamp } from './mesh.js';
import { lamp, spread } from './rail.js';
import { SIDES, X, Y, plate, helm } from './rig.js';
import { hatch } from './armour.js';
import { foil } from './hull.js';
import { airscrew, nav, upright } from './wings.js';
import { guard, posts, radar, raft, buoy, TURN } from './ships.js';

/** One point of an outline { x: half width, z0, z1, f: [across, along] of the front corners, r: [across, along] of the rear ones }, `o` metres outside it. Quarter q: front edge, corner, side, corner, rear edge. */
const spot = ({ x, z0, z1, f, r }, o, q, t) => { const a = t * Math.PI / 2, s = Math.sin(a), c = Math.cos(a), g = ([u, v]) => [Math.max(0.01, u + o), Math.max(0.01, v + o)], [fx, fz] = g(f), [rx, rz] = g(r), W = x + o, F = z1 + o, R = z0 - o; return [[lerp(0, W - fx, t), F], [W - fx + fx * s, F - fz + fz * c], [W, lerp(F - fz, R + rz, t)], [W - rx + rx * c, R + rz - rz * s], [lerp(W - rx, 0, t), R]][q]; };
/** Where n points lie evenly round an outline, as [side, quarter, t]: the same list fits every outline of this kind. */
function evenly(P, n) {
  const m = 24, seg = [0, 1, 2, 3, 4].flatMap((q) => Array.from({ length: m }, (_, i) => [q, i / m])), at = [...seg, [4, 1]].map(([q, t]) => spot(P, 0, q, t)), run = [0]; for (let i = 1; i < at.length; i++) run.push(run[i - 1] + Math.hypot(at[i][0] - at[i - 1][0], at[i][1] - at[i - 1][1]));
  const all = run.at(-1); return Array.from({ length: n }, (_, i) => { const u = (i / n) * 2, m1 = u <= 1 ? 1 : -1, s = (u <= 1 ? u : 2 - u) * all; let j = 0; while (j < seg.length - 1 && run[j + 1] < s) j++; return [m1, seg[j][0], seg[j][1] + clamp((s - run[j]) / (run[j + 1] - run[j] || 1), 0, 1) / m]; });
}
/** The same kind of list with its points where an outline bends: `c` steps to a corner, `s` along a side, two across each end. */
const bends = (c, s) => { const half = [[0, 0], ...[[1, c], [2, s], [3, c]].flatMap(([q, n]) => Array.from({ length: n }, (_, i) => [q, i / n])), [4, 0]]; return [...half.map((p) => [1, ...p]), [1, 4, 1], ...half.slice(1).reverse().map((p) => [-1, ...p])]; };
const ring = (P, pts, o, y) => pts.map(([m, q, t], i) => { const [x, z] = spot(P, typeof o === 'function' ? o(i) : o, q, t); return [m * x, typeof y === 'function' ? y(x, z) : y, z]; });
/** Loops of equal length joined into a skin; mats[i] colours the strip after loop i, `caps` close the first and last, `wrap` joins the last to the first, `flip` turns it inside out. */
function skin(k, loops, mats, { caps = [], wrap, crease = 40, part = 'Body', flip } = {}) {
  const { M } = k, L = loops.map((l) => l.map((p) => M.loose(p))), n = L[0].length, fs = [], N = wrap ? L.length : L.length - 1;
  for (let i = 0; i < N; i++) for (let j = 0; j < n; j++) { const a = L[i], b = L[(i + 1) % L.length], v = [a[j], a[(j + 1) % n], b[(j + 1) % n], b[j]], f = M.face(flip ? v.reverse() : v, mats[i] ?? mats.at(-1), {}); if (f) fs.push(f); }
  if (caps[0]) fs.push(M.face(flip ? [...L[0]] : [...L[0]].reverse(), caps[0], {})); if (caps[1]) fs.push(M.face(flip ? [...L.at(-1)].reverse() : [...L.at(-1)], caps[1], {})); M.shade(fs, crease); return k.claim(fs, part);
}
/** The skirt: a round bag, and a row of rubber fingers below it that touch the ground. S = its height, B = how far it bulges out of the hull. */
function skirt(k, P, S, B, wide) {
  const [q, step, m] = [[2, 2.4, 3], [2, 1.4, 5], [3, 1, 9]][k.lod.detail], len = 4 * (P.x + (P.z1 - P.z0) / 2), n = Math.max(8, 2 * Math.round(len / wide / step / 2)) * q, pts = evenly(P, n), round = bends(m, 1), puff = (o, a) => (i) => o - a * (1 - Math.sin(((i % q) / q) * Math.PI)); // each finger is a little arch
  skin(k, [[-0.06, S], [B * 0.62, S * 0.97], [B * 0.95, S * 0.82], [B, S * 0.68], [B * 0.86, S * 0.52], [B * 0.5, S * 0.43]].filter((_, i) => k.lod.detail || (i !== 1 && i !== 4)).map(([o, y]) => ring(P, round, o, y)), ['Rubber'], { flip: true, crease: 60 }); // its open edges are inside the hull and the fingers
  skin(k, [ring(P, pts, puff(B * 0.76, B * 0.1), S * 0.62), ring(P, pts, puff(B * 0.68, B * 0.3), S * 0.24), ring(P, pts, puff(B * 0.45, B * 0.25), 0)].filter((_, i) => k.lod.detail || i !== 1), ['Plastic'], { flip: true, caps: [null, 'Underbody'], crease: 50 });
}
/** The tunnel round a fan: r inside, `long` from front to back. */
function duct(k, [x, y, z], r, long, wall, mat, part = 'Body') {
  const n = [10, 16, 26][k.lod.detail], prof = [[0, 0.35], [0.03, 0.8], [0.16, 1], [0.6, 0.72], [1, 0.12], [1, 0], [0.5, 0], [0.1, 0.02]].filter((_, i) => k.lod.detail || i % 2 === 0), loops = prof.map(([t, w]) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2, R = r + wall * w; return [x + Math.sin(a) * R, y + Math.cos(a) * R, z + long * (0.5 - t)]; })), inside = prof.map(([, w], i) => (w < 0.15 && prof[(i + 1) % prof.length][1] < 0.5 && i !== prof.length - 1 ? 'Trim' : mat));
  skin(k, loops, inside, { wrap: true, part, crease: 45 });
}
/** A wall panel over a dark hole that swings on its front edge; `n` = which way it faces along x. */
function door(k, name, [x, y, z], n, w, h, mat = 'Paint') { k.box([x, y, z], [0.03, h, w], 'Underbody'); const D = k.node(name, 'Body', [x + n * 0.03, y, z + w / 2], { part: 'door', hinge: { axis: Y, max: n * 1.7 } }); k.box([x + n * 0.035, y, z], [0.05, h - 0.03, w - 0.03], mat, D); if (k.fine) { k.box([x + n * 0.075, y, z - w * 0.36], [0.04, 0.18, 0.05], 'Trim', D); k.tube([[x + n * 0.05, y + h * 0.26, z], [x + n * 0.068, y + h * 0.26, z]], w * 0.2, 'GlassDark', D, 12); } }
/** Rudders behind a duct, all on one beat. */
function rudders(k, id, [x, y, z], r, xs, chord, mat) { xs.forEach((q, i) => { const X0 = x + q * r, h = r * Math.sqrt(1 - q * q) * 0.97, R = k.node(`Rudder${id}${i + 1}`, 'Body', [X0, y, z], { part: 'rudder', joint: { axis: Y, min: -0.6, max: 0.6 }, cycle: TURN.map((v) => v * 0.45 + 0) }); foil(k, upright([[y - h, z + chord * 0.2, chord], [y + h, z + chord * 0.2, chord]], X0), [0, 1], mat, R); }); }

/** A small open hovercraft: two seats in a tub, one engine, one fan in its duct, three rudders. */
export function hovercraft(k) {
  const { d, lod, fine } = k, S = 0.34, B = Math.min(0.2, d.width * 0.09), w = d.width / 2 - B, e = d.length / 2 - B, P = { x: w, z0: -e, z1: e, f: [w, Math.min(1.35, e * 0.68)], r: [0.36, 0.3] }, H = Math.max(d.height, 1.5), pts = bends([4, 7, 12][lod.detail], [1, 2, 3][lod.detail]);
  k.on = 'cushion'; k.gauge = +(2 * w).toFixed(3); skirt(k, P, S, B, 0.27);
  // ---- hull and cockpit in one skin: rubbing strip, side, sloping deck, coaming, down to the floor
  const zf = 0.21 * e, zb = -0.36 * e, C = { x: w * 0.68, z0: zb, z1: zf, f: [w * 0.5, 0.32], r: [0.14, 0.14] }, yc = (x, z) => 0.8 - 0.1 * clamp((zf - z) / (zf - zb), 0, 1), low = S + 0.09;
  const rows = [[P, -0.12, S - 0.1], [P, 0, S - 0.02], [P, 0.045, S + 0.02], [P, 0.045, S + 0.09], [P, 0, S + 0.12], [P, -0.04, S + 0.2], [P, -0.12, S + 0.255], [C, 0.05, (x, z) => yc(x, z) - 0.05], [C, 0.025, yc], [C, -0.015, yc], [C, -0.04, low]], keep = lod.detail ? rows : rows.filter((_, i) => ![2, 4, 6, 8].includes(i));
  skin(k, keep.map(([Q, o, y]) => ring(Q, pts, o, y)), keep.map((r) => ({ 0: 'Paint2', 1: 'Trim', 2: 'Trim', 3: 'Trim', 9: 'Interior', 7: 'Trim', 8: 'Trim' })[rows.indexOf(r)] ?? 'Paint'), { flip: false, caps: ['Underbody', 'Plastic'], crease: 32 });
  // ---- seats, dashboard, screen
  const zs = zb + 0.36, sx = C.x * 0.46; for (const [m, s] of SIDES) { const q = k.node(m > 0 ? 'Seat_Driver' : 'Seat_Passenger', 'Body', [m * sx, low, zs], { part: 'seat' }), sw = C.x * 0.8; k.box([m * sx, low + 0.1, zs], [sw * 0.9, 0.2, 0.4], 'Plastic', q); k.box([m * sx, low + 0.24, zs + 0.02], [sw, 0.1, 0.46], 'Seat', q, { chamfer: 0.04 }); k.box([m * sx, low + 0.52, zs - 0.21], [sw, 0.52, 0.1], 'Seat', q, { chamfer: 0.05 }); }
  const zd = zf - 0.1; k.box([0, 0.73, zd], [C.x * 1.5, 0.2, 0.2], 'Plastic', 'Body', { chamfer: 0.04 }); if (lod.detail) { k.tube([[sx, 0.68, zd - 0.02], [sx, 0.83, zd - 0.24]], 0.02, 'Mechanical', 'Body', 6); helm(k, [sx, 0.84, zd - 0.25], 0.15, 0.7, 'Body'); } if (fine) for (const x of [-0.07, 0.05, 0.17]) k.tube([[sx + x - 0.05, 0.775, zd - 0.09], [sx + x - 0.05, 0.777, zd - 0.106]], 0.042, 'GlassDark', 'Body', 10);
  const gw = C.x * 0.98, G = k.node('Windshield', 'Body', [0, 0.78, zf], { part: 'glass' }), foot = [[gw, zf - 0.4], [gw * 0.8, zf - 0.02], [gw * 0.3, zf + 0.09], [-gw * 0.3, zf + 0.09], [-gw * 0.8, zf - 0.02], [-gw, zf - 0.4]].map(([x, z]) => [x, 0.79, z]), top = foot.map(([x, y, z], i) => [x * 0.9, i % 5 ? 1.12 : 0.98, z - 0.2]);
  for (let i = 0; i < 5; i++) { const q = [foot[i], foot[i + 1], top[i + 1], top[i]], v = mul(norm(cross(sub(q[1], q[0]), sub(q[3], q[0]))), 0.006), a = q.map((p) => add(p, v)), b = q.map((p) => sub(p, v)); k.claim(k.M.solid([a, b, ...a.map((_, j) => { const u = (j + 1) % 4; return [a[j], a[u], b[u], b[j]]; })], 'Glass', {}), G); } if (lod.detail) k.tube(top, 0.014, 'Trim', G, 5);
  // ---- fan: as large as the height leaves room for
  const yd = 0.7, wall = 0.07, r = Math.min((H - yd) / 2 - wall, w * 0.86), y = H - r - wall, z = -e + 0.62, long = 0.42; duct(k, [0, y, z], r, long, wall, 'Paint2'); k.box([0, (0.5 + y - r) / 2 - 0.005, z], [r * 1.1, y - r - 0.5 + 0.05, long * 0.7], 'Paint', 'Body', { chamfer: 0.03 }); for (const m of [1, -1]) k.tube([[m * r * 0.72, y - r * 0.8, z + 0.05], [m * w * 0.8, 0.56, z + 0.14]], 0.028, 'Mechanical', 'Body', 6);
  airscrew(k, 'Propeller', [0, y, z + 0.02], r * 0.965, { n: lod.detail ? 5 : 4, hub: 0.09, long: 0.16, wide: 0.15, mat: 'Mechanical', run: 13, lean: !fine }); k.tube([[0, y, z - 0.07], [0, y, z - long * 0.46]], 0.075, 'Mechanical', 'Body', 10); if (lod.detail) for (const a of [0, 1, 2]) { const t = a * Math.PI * 2 / 3; k.tube([[0, y, z - long * 0.38], [Math.sin(t) * r * 1.02, y + Math.cos(t) * r * 1.02, z - long * 0.38]], 0.018, 'Mechanical', 'Body', 5); }
  if (lod.detail) { const zg = z + long / 2 + 0.03; for (const q of fine ? [0.3, 0.55, 0.8, 1.03] : [1.0]) k.tube(Array.from({ length: fine ? 21 : 13 }, (_, i) => { const a = (i / (fine ? 20 : 12)) * Math.PI * 2; return [Math.sin(a) * r * q, y + Math.cos(a) * r * q, zg]; }), 0.007, 'Mechanical', 'Body', 3, false); for (let i = 0; i < (fine ? 12 : 6); i++) { const a = (i / (fine ? 12 : 6)) * Math.PI * 2; k.tube([[Math.sin(a) * r * 0.08, y + Math.cos(a) * r * 0.08, zg], [Math.sin(a) * r * 1.03, y + Math.cos(a) * r * 1.03, zg]], 0.007, 'Mechanical', 'Body', 3, false); } }
  rudders(k, '_', [0, y, z - long / 2 - 0.1], r, [-0.55, 0, 0.55], 0.3, 'Paint'); for (const s of [1, -1]) k.box([0, y + s * r * 0.99, z - long / 2 - 0.09], [r * 1.35, 0.03, 0.05], 'Mechanical');
  // ---- engine between the seats and the fan
  const ze = lerp(zb, z + long / 2, 0.42), ey = 0.62; k.box([0, ey + 0.13, ze], [0.42, 0.34, 0.36], 'Mechanical', 'Body', { chamfer: 0.04 }); if (lod.detail) { for (const m of [1, -1]) { k.box([m * 0.27, ey + 0.17, ze], [0.18, 0.18, 0.26], 'Mechanical', 'Body', { chamfer: 0.03 }); if (fine) for (const q of [0.03, 0.09, 0.15, 0.21]) k.box([m * 0.28, ey + 0.05 + q, ze], [0.24, 0.014, 0.3], 'Trim'); k.tube([[m * 0.3, ey + 0.1, ze], [m * 0.42, ey + 0.08, ze - 0.02], [m * 0.46, ey + 0.1, ze - 0.24], [m * 0.46, ey + 0.13, ze - 0.42]], [0.03, 0.035, 0.05, 0.05], 'Mechanical', 'Body', 8); } k.tube([[0, ey + 0.28, ze], [0, ey + 0.38, ze]], 0.11, 'Trim', 'Body', 12); }
  // ---- lamps, cleats, grab rails, a paddle for the day it all goes wrong
  const nose = (t) => { const [x, q] = spot(P, -0.04, 1, t); return [x, S + 0.22, q]; }; for (const [m, s] of SIDES) { const a = nose(0.34); lamp(k, [m * a[0], a[1] + 0.03, a[2] - 0.08], 0.065, 1, `Headlight_${s}`, 'LightHead', 'Trim'); lamp(k, [m * w * 0.62, S + 0.17, -e + 0.03], 0.045, -1, `Taillight_${s}`, 'LightTail', 'Trim'); if (!lod.detail) continue; const b = nose(0.72); nav(k, m, [m * b[0], b[1] + 0.05, b[2] - 0.02], 'Body'); const x = m * w * 0.87, yy = S + 0.27; k.tube([[x, yy, zf - 0.35], [x, yy + 0.1, zf - 0.41], [x, yy + 0.1, zb + 0.16], [x, yy, zb + 0.1]], 0.014, 'Mechanical', 'Body', 6); }
  if (lod.detail) { k.box([0, S + 0.29, e - 0.24], [0.05, 0.08, 0.16], 'Mechanical'); k.tube([[0, S + 0.33, e - 0.31], [0, S + 0.33, e - 0.17]], 0.02, 'Mechanical', 'Body', 6); if (fine) { const x = -w * 0.76; k.tube([[x, 0.73, zb + 0.15], [x, 0.73, zf - 0.28]], 0.013, 'WoodPale', 'Body', 6); k.box([x, 0.73, zf - 0.18], [0.11, 0.02, 0.26], 'WoodPale', 'Body', { chamfer: 0.008 }); } }
  k.mass = Math.round(46 * d.length * d.width / 10) * 10; return 0;
}

/** A landing craft on a cushion: an open deck between two rows of engine rooms, a ramp at each end, two big fans behind. */
export function lander(k) {
  const { d, lod, fine } = k, S = 1.2, B = Math.min(0.75, d.width * 0.055), w = d.width / 2 - B, e = d.length / 2 - B, D = 1.62, P = { x: w, z0: -e, z1: e, f: [1.5, 1.5], r: [1.1, 1.1] }, H = Math.max(d.height, 5.6), pts = bends([2, 4, 7][lod.detail], 1), box = k.box;
  k.on = 'cushion'; k.gauge = +(2 * w).toFixed(3); skirt(k, P, S, B, 1.2);
  skin(k, [[-0.1, S - 0.2], [0, S - 0.06], [0, D - 0.12], [0.05, D - 0.1], [0.05, D - 0.02], [0, D]].map(([o, y]) => ring(P, pts, o, y)), ['Paint', 'Paint', 'Trim', 'Trim', 'Trim'], { caps: ['Underbody', 'DeckGrey'], crease: 30 });
  // ---- how it's shared out: lane in the middle, rooms beside it, fans behind the rooms
  const mw = clamp(w * 0.3, 1.35, 2.1), xo = w - 0.22, xi = xo - mw, r = Math.min((H - 1.0 - D - 0.35) / 2, w * 0.3, 2.0), wall = r * 0.1, fx = w - 0.1 - r - wall, fy = D + 0.3 + r + wall, fz = -e + r * 0.72 + 0.75, z0 = fz + r * 0.4 + 0.5, z1 = e - 2.5, yr = D + Math.min(2.15, (H - D) * 0.42), slant = 0.42;
  space(k, 'Body', { w: 2 * xi - 0.3, y: D + 0.02, h: 5, z0: z0 + 0.7, z1: e - 1.5 }, { kind: 'deck', doors: ['Ramp_F', 'Ramp_R'] }); k.hold = { floor: +(D + 0.02).toFixed(3), width: +(2 * xi - 0.3).toFixed(3), height: 9, front: +(e - 1.5).toFixed(3), rear: +(z0 + 0.7).toFixed(3) };
  for (const [m, s] of SIDES) {
    const X0 = (x) => m * x, room = [[X0(xi), D - 0.02], [X0(xo), D - 0.02], [X0(xo), yr - 0.6], [X0(xo - slant), yr], [X0(xi), yr]]; plate(k, room, [z0, z1], 'Paint', 'Body', 'front');
    // the front of the row leans back towards the thruster
    const nose = room.map(([x, y]) => [x, y]); k.claim(k.M.solid([nose.map(([x, y]) => [x, y, z1 - 0.002]), nose.map(([x, y]) => [x, y, z1 + 0.75 * (1 - (y - D) / (yr - D)) + 0.05]), ...nose.map(([x, y], i) => { const [u, v] = nose[(i + 1) % 5], q = (h) => z1 + 0.75 * (1 - (h - D) / (yr - D)) + 0.05; return [[x, y, z1 - 0.002], [u, v, z1 - 0.002], [u, v, q(v)], [x, y, q(y)]]; })], 'Paint', {}), 'Body');
    if (lod.detail) {
      const N = clamp(Math.round((z1 - z0) / 2.6), 3, 7), pitch = (z1 - z0) / N; for (let i = 0; i < N; i++) { const z = z0 + (i + 0.5) * pitch; if (fine) box([X0(xo + 0.005), (D + yr - 0.6) / 2, z - pitch / 2 + 0.04], [0.05, yr - 0.62 - D, 0.07], 'Paint'); if (i % 2 === 0 && i < N - 1) { box([X0(xo + 0.01), lerp(D, yr - 0.6, 0.54), z], [0.04, (yr - 0.6 - D) * 0.6, pitch * 0.62], 'Trim'); if (fine) for (const q of spread(-1, 1, 5)) box([X0(xo + 0.03), lerp(D, yr - 0.6, 0.54 + q * 0.27), z], [0.04, 0.04, pitch * 0.6], 'Paint2'); } }
      door(k, `Door_F${s}`, [X0(xi), D + 0.98, lerp(z0, z1, 0.8)], -m, 0.8, Math.min(1.75, yr - D - 0.15)); door(k, `Door_R${s}`, [X0(xi), D + 0.98, lerp(z0, z1, 0.22)], -m, 0.8, Math.min(1.75, yr - D - 0.15));
      const xr = (xi + xo - slant) / 2, wr = mw - slant; // on the roof: air intakes, exhausts, a raft
      for (const t of [0.12, 0.36]) { const z = lerp(z0, z1, t); box([X0(xr), yr + 0.2, z], [wr * 0.8, 0.42, 1.5], 'Paint', 'Body', { chamfer: 0.08 }); for (const q of [1, -1]) box([X0(xr + q * wr * 0.4), yr + 0.22, z], [0.02, 0.26, 1.25], 'Trim'); if (fine) for (const q of spread(-0.62, 0.62, 5)) for (const u of [1, -1]) box([X0(xr + u * wr * 0.41), yr + 0.22, z + q], [0.02, 0.26, 0.04], 'Paint'); }
      for (const t of [0.22, 0.29]) { const z = lerp(z0, z1, t); k.tube([[X0(xr + 0.1), yr - 0.1, z], [X0(xr + 0.12), yr + 0.4, z - 0.02], [X0(xr + 0.32), yr + 0.68, z - 0.06], [X0(xo + 0.05), yr + 0.8, z - 0.1]], [0.21, 0.21, 0.21, 0.19], 'Mechanical', 'Body', 12); k.tube([[X0(xo + 0.04), yr + 0.797, z - 0.099], [X0(xo + 0.056), yr + 0.803, z - 0.101]], 0.15, 'Underbody', 'Body', 12); }
      raft(k, [X0(xr), yr, lerp(z0, z1, 0.52)], true); const rail = posts(lerp(z0, z1, 0.45), lerp(z0, z1, 0.68), fine ? 5 : 3).map((z) => [X0(xi + 0.08), yr, z]); guard(k, rail, 0.75, { r: 0.022, mat: 'Mechanical' });
      if (fine) for (const q of spread(0, 1, 6)) k.tube([[X0(xi - 0.02), lerp(D + 0.25, yr - 0.05, q), lerp(z0, z1, 0.6) - 0.2], [X0(xi - 0.08), lerp(D + 0.25, yr - 0.05, q), lerp(z0, z1, 0.6) - 0.2], [X0(xi - 0.08), lerp(D + 0.25, yr - 0.05, q), lerp(z0, z1, 0.6) + 0.2], [X0(xi - 0.02), lerp(D + 0.25, yr - 0.05, q), lerp(z0, z1, 0.6) + 0.2]], 0.014, 'Mechanical', 'Body', 4); buoy(k, [X0(xi - 0.03), D + 1.35, lerp(z0, z1, 0.45)], -m);
    }
    // ---- the thruster on the bow: a bent nozzle that swivels
    const tx = X0((xi + xo) / 2 - 0.02), tz = e - 1.05, T = k.node(`Thruster_${s}`, 'Body', [tx, D, tz], { part: 'thruster', joint: { axis: Y, min: -Math.PI, max: Math.PI }, cycle: TURN.map((v) => v * 0.9 + 0) }); k.tube([[tx, D - 0.02, tz], [tx, D + 0.14, tz]], 0.66, 'Mechanical', 'Body', 16); k.tube([[tx, D + 0.1, tz], [tx, D + 0.5, tz], [tx, D + 0.88, tz - 0.12], [tx, D + 1.08, tz - 0.42], [tx, D + 1.1, tz - 0.86]], [0.52, 0.52, 0.52, 0.48, 0.42], 'Paint2', T, 14); k.tube([[tx, D + 1.1, tz - 0.85], [tx, D + 1.1, tz - 0.875]], 0.36, 'Underbody', T, 14);
    // ---- the big fan behind, on its own feet, with two rudders
    const c = [X0(fx), fy, fz], long = r * 0.8; duct(k, c, r, long, wall, 'Paint2'); for (const q of [-0.6, 0.6]) box([c[0] + q * r, lerp(D, fy - r * 0.8, 0.5), fz], [0.16, fy - r * 0.8 - D + 0.02, long * 0.62], 'Paint');
    airscrew(k, `Propeller_${s}`, [c[0], fy, fz + 0.05], r * 0.965, { n: 4, hub: r * 0.17, long: r * 0.34, wide: r * 0.24, mat: 'Mechanical', run: 9, start: 0.4, lean: !fine, tips: 'Paint2' }); k.tube([[c[0], fy, fz - 0.05], [c[0], fy, fz - long * 0.42], [c[0], fy, fz - long * 0.62]], [r * 0.16, r * 0.16, r * 0.05], 'Mechanical', 'Body', 12); for (let i = 0; i < (lod.detail ? 6 : 3); i++) { const a = (i / (lod.detail ? 6 : 3)) * Math.PI * 2 + 0.5; k.tube([[c[0], fy, fz - long * 0.32], [c[0] + Math.sin(a) * r * 1.03, fy + Math.cos(a) * r * 1.03, fz - long * 0.32]], r * 0.028, 'Mechanical', 'Body', 5); }
    rudders(k, `_${s}`, [c[0], fy, fz - long / 2 - r * 0.1], r, [-0.42, 0.42], r * 0.42, 'Paint'); for (const q of [1, -1]) box([c[0], fy + q * r * 0.985, fz - long / 2 - r * 0.1], [r * 1.0, 0.06, r * 0.12], 'Mechanical');
    k.tube([[c[0], fy - r * 0.0, z0 - 0.02], [c[0], fy, fz + r * 0.36]], r * 0.07, 'Mechanical', 'Body', 8); if (fy + r * 0.1 > yr) box([c[0], (yr + fy) / 2 + r * 0.06, z0 + 0.3], [0.6, fy - yr + r * 0.3, 0.7], 'Paint', 'Body', { chamfer: 0.06 }); // shaft and its gearbox
    lamp(k, [X0(w - 1.3), D + 0.14, -e + 0.16], 0.1, -1, `Taillight_${s}`, 'LightTail', 'Trim'); lamp(k, [X0(xi + 0.3), yr - 0.32, z1 + 0.18], 0.13, 1, `Headlight_${s}`, 'LightHead', 'Trim'); nav(k, m, [X0(xo - slant * 0.4), yr - 0.2, z1 + 0.02], 'Body');
  }
  // ---- the cabin on the right, a lookout with a gun on the left
  const xm = (xi + xo - slant) / 2, cw = mw - slant * 0.4, cl = 2.7, yt = Math.min(yr + 1.55, H - 0.9), yg = yr + 0.32, cz = z1 - 0.15, xc = -(xi + cw / 2), q = (o, y, f) => [[xc - cw / 2 + o, cz - cl + o], [xc + cw / 2 - o, cz - cl + o], [xc + cw / 2 - o, cz - o - f], [xc - cw / 2 + o, cz - o - f]].map(([x, z]) => [x, y, z]), tier = (a, b, mat, part) => k.claim(k.M.solid([a, b, ...a.map((_, i) => { const j = (i + 1) % 4; return [a[i], a[j], b[j], b[i]]; })], mat, {}), part ?? 'Body');
  tier(q(0, yr - 0.03, 0), q(0, yg, 0), 'Paint'); const g0 = q(0.03, yg, 0), g1 = q(0.14, yt - 0.14, 0.12), W = k.node('Windshield', 'Body', [xc, yg, cz], { part: 'glass' }); tier(g0, g1, 'GlassDark', W); tier(q(0.0, yt - 0.14, 0.06), q(0.1, yt, 0.16), 'Paint');
  for (let i = 0; i < 4; i++) { k.tube([g0[i], g1[i]], 0.06, 'Paint', 'Body', 5); if (lod.detail) { const j = (i + 1) % 4, n = 2; for (let t = 1; t <= n; t++) k.tube([[0, 1, 2].map((a) => lerp(g0[i][a], g0[j][a], t / (n + 1))), [0, 1, 2].map((a) => lerp(g1[i][a], g1[j][a], t / (n + 1)))], 0.035, 'Paint', 'Body', 5); } }
  k.tube([[xc, yt - 0.02, cz - cl * 0.6], [xc, H - 0.36, cz - cl * 0.6]], [0.09, 0.06], 'Mechanical', 'Body', 8); { const y = H - 0.38, R = k.node('Radar', 'Body', [xc, y, cz - cl * 0.6], { part: 'radar', spin: { axis: Y }, run: 1.6 }); k.tube([[xc, y - 0.02, cz - cl * 0.6], [xc, y + 0.22, cz - cl * 0.6]], 0.12, 'Mechanical', R, 8); box([xc, y + 0.3, cz - cl * 0.6], [1.5, 0.16, 0.13], 'Plate', R); }
  if (lod.detail) { for (const x of [-0.5, 0.5]) { k.tube([[xc + x * cw * 0.7, yt - 0.04, cz - cl + 0.35], [xc + x * cw * 0.72, Math.min(H - 0.1, yt + 1.1), cz - cl + 0.2]], [0.02, 0.008], 'Trim', 'Body', 4); lamp(k, [xc + x * cw * 0.6, yt + 0.1, cz - 0.45], 0.1, 1, `Light_Search_${x > 0 ? 'L' : 'R'}`, 'LightHead', 'Trim'); } hatch(k, 'Hatch_Cabin', 'Body', [xc, yt - 0.01, cz - 1.05], 0.3); }
  const xg = xm, zg = z1 - 0.95, T = k.node('Turret', 'Body', [xg, yr, zg], { part: 'turret', joint: { axis: Y, min: -Math.PI, max: Math.PI }, cycle: [0, 0.5, 0.5, 0.5, -0.4, -0.4, 0, 0] }), rg = Math.min(0.62, (mw - slant) / 2); k.tube([[xg, yr - 0.02, zg], [xg, yr + 0.12, zg]], rg, 'Paint', T, 16); k.tube([[xg, yr + 0.1, zg], [xg, yr + 0.72, zg + 0.16]], 0.05, 'Mechanical', T, 7);
  for (const m of [1, -1]) k.box([xg + m * 0.3, yr + 0.64, zg + 0.36], [0.42, 0.72, 0.03], 'Paint', T); k.box([xg, yr + 0.76, zg + 0.2], [0.11, 0.17, 0.62], 'Trim', T); k.tube([[xg, yr + 0.78, zg + 0.5], [xg, yr + 0.78, zg + 1.35]], 0.025, 'Trim', T, 7); if (lod.detail) k.box([xg - 0.17, yr + 0.7, zg + 0.2], [0.2, 0.22, 0.3], 'Paint2', T);
  // ---- ramps: shut, they lean in over the deck; open, they reach the ground past the skirt
  const gap = Math.min(xi - 0.1, fx - r - wall - 0.15);
  for (const [f, id, half, lean] of [[1, 'F', xi - 0.12, 0.42], [-1, 'R', gap, 0.3]]) {
    const L = f > 0 ? 3.9 : 3.3, hy = D - 0.02, hz = f * (e + 0.3), c = Math.cos(lean), v = Math.sin(lean), fr = { x: X, y: [0, c, -f * v], z: [0, v, f * c] }, R = k.node(`Ramp_${id}`, 'Body', [0, hy, hz], { part: 'ramp', hinge: { axis: X, max: +(f * (lean + Math.PI / 2 + Math.asin((hy - 0.05) / L))).toFixed(3) } }), put = (x, up, out, size, mat) => k.box(add([x, hy, hz], add(mul(fr.y, up), mul(fr.z, out))), size, mat, R, { frame: fr });
    k.box([0, D - 0.13, f * (e + 0.12)], [half * 2, 0.22, 0.34], 'Mechanical'); put(0, L / 2, 0, [half * 2, L, 0.09], 'Paint');
    if (lod.detail) { for (const x of fine ? [-0.96, -0.48, 0, 0.48, 0.96] : [-0.96, 0.96]) put(x * half, L / 2, 0.08, [0.12, L * 0.97, 0.08], 'Paint'); for (const u of fine ? [0.3, 0.62, 0.95] : [0.95]) put(0, L * u, 0.075, [half * 1.95, 0.1, 0.06], 'Paint'); if (fine) for (const u of spread(0.06, 0.94, 9)) put(0, L * u, -0.055, [half * 1.7, 0.05, 0.025], 'Mechanical'); }
  }
  if (lod.detail) { // the deck: lanes to keep to and eyes to tie things to
    for (const m of [1, -1]) box([m * (xi - 0.35), D + 0.004, (z0 + e - 1.2) / 2], [0.1, 0.012, e - 1.2 - z0], 'Paint2'); if (fine) for (const x of [-0.6, 0, 0.6]) for (const z of spread(z0, e - 1.5, 6)) box([x * xi, D + 0.008, z], [0.2, 0.02, 0.2], 'Mechanical');
  }
  k.mass = Math.round(0.24 * d.length * d.width) * 1000; return 0;
}
