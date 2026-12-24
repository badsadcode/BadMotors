/**
 * Everything to sleep in: a roof that pops up, a high roof, the living box of a motorhome, a camper or a canopy on a pickup, an awning,
 * and the big American motorhome that bus.js puts on its wheels. The boxes are shells (shell.js), so their windows are real and there is a home behind them.
 */
import { place } from './seats.js';
import { lerp } from './mesh.js';
import { shell } from './shell.js'; import { tools } from './bodies.js'; import { lamp, spread } from './rail.js';

const SIDES = [[1, 'L'], [-1, 'R']], X = [1, 0, 0], Y = [0, 1, 0];
/** loads.js and car.js draw with their own `box`; this is the same kit bus.js uses. */
export const kit = (k) => tools(k, (c, s, mat, part = 'Body', o) => k.claim(k.M.box(c, s, mat, {}, o), part), k.lod.detail > 1);
/** A side view [[z, y]…] pulled out across the car: `w` half its width, the last `r` of it narrowing to `s` of its size. */
function block(k, view, w, mat, part, r = 0.05, s = 0.94) {
  const c = [0, 1].map((i) => view.reduce((q, p) => q + p[i], 0) / view.length), ring = (x, f) => view.map(([z, y]) => [x, lerp(c[1], y, f), lerp(c[0], z, f)]), R = k.lod.detail ? [ring(-w, s), ring(-w + r, 1), ring(w - r, 1), ring(w, s)] : [ring(-w, 1), ring(w, 1)], n = view.length, q = [R[0], R.at(-1)];
  for (let i = 0; i + 1 < R.length; i++) for (let j = 0; j < n; j++) q.push([R[i][j], R[i][(j + 1) % n], R[i + 1][(j + 1) % n], R[i + 1][j]]);
  return k.claim(k.M.solid(q, mat, {}, 34), part);
}
const pane = (k, c, [w, h], side, part) => { const s = (a, t) => (side ? [t, h + a, w + a] : [w + a, h + a, t]); k.box(c, s(0.07, 0.024), 'Trim', part); k.box(c, s(0, 0.034), 'GlassDark', part); };

/** Lid and canvas fold down into one another: every fold is a wedge on the lid's own hinge and turns by its share of the angle, like the hood of a pram. */
const FOLDS = 6, UP = 0.4;
export function roof(k0) {
  const k = kit(k0), { d, S, Z, lod } = k, zf = Z.RF - 0.16, zb = Math.max(Z.RR + 0.12, zf - 2.7), L = zf - zb, hw = Math.min(S.roofX(zf - 0.2), S.roofX(zb)) - 0.05, y = Math.max(S.roofY(zf), S.roofY((zf + zb) / 2)) - 0.012, high = d.poptop === 'high', deep = 0.05;
  if (high) { // one moulding, with small windows in its flanks
    const zr = Math.max(Z.RR - 0.02, Z.tail + 0.1), H = 0.46, w = hw + 0.02; block(k, [[Z.RF + 0.08, y - deep], [Z.RF - 0.1, y + 0.16], [Z.RF - 0.5, y + H - 0.03], [Z.RF - 0.8, y + H], [zr + 0.16, y + H - 0.02], [zr + 0.02, y + H - 0.14], [zr - 0.02, y - deep]], w, 'Paint', 'Body', 0.16, 0.8);
    if (lod.detail) { for (const m of [1, -1]) for (const t of [0.38, 0.72]) pane(k, [m * (w - 0.075), y + 0.17, lerp(Z.RF - 0.3, zr, t)], [0.5, 0.16], true, 'Body'); vent(k, y + H, lerp(zf, zb, 0.6)); } return;
  }
  const at = [0, y, zb], step = UP / FOLDS, T = L * Math.sin(step) + 0.02;
  k.box([0, y - deep / 2 + 0.006, (zf + zb) / 2], [hw * 2 - 0.06, deep, L - 0.1], 'Trim');
  const lid = k.node('PopTop', 'Body', at, { part: 'pop-up roof', hinge: { axis: X, max: -UP } }); block(k, [[zf + 0.03, y - 0.03], [zf - 0.02, y + T * 0.8], [zf - 0.1, y + T * 1.06], [zb + 0.12, y + T * 0.86], [zb - 0.02, y + T * 0.4], [zb - 0.02, y - 0.03]], hw + 0.03, 'Paint2', lid, 0.07, 0.86);
  if (lod.detail) vent(k, y + T * 0.94, lerp(zf, zb, 0.62), lid);
  if (lod.detail) for (let i = 0; i < FOLDS; i++) {
    const part = k.node(`Canvas_${i + 1}`, 'Body', at, { part: 'canvas', hinge: { axis: X, max: +(-step * i).toFixed(4) || -0.0001 } }), w = [hw - 0.05, hw - 0.085], l = [L - 0.07, L - 0.115], c = Math.cos(step), s = Math.sin(step);
    const A = [[w[0], y + 0.002, zb + l[0]], [-w[0], y + 0.002, zb + l[0]], [-w[0], y + 0.002, zb], [w[0], y + 0.002, zb]], m = [w[1], y + 0.002 + s * 0.5 * l[1], zb + l[1]], B = [[w[0], y + 0.002 + s * l[0], zb + c * l[0]], [-w[0], y + 0.002 + s * l[0], zb + c * l[0]]], C = [m, [-m[0], m[1], m[2]]];
    k.claim(k.M.solid([A, [A[3], A[2], B[1], B[0]], [A[0], A[1], C[1], C[0]], [C[0], C[1], B[1], B[0]], [A[3], A[0], C[0]], [A[3], C[0], B[0]], [A[2], A[1], C[1]], [A[2], C[1], B[1]]], 'Fabric', {}), part);
  }
}
function vent(k, y, z, part = 'Body') { k.box([0, y + 0.02, z], [0.42, 0.07, 0.46], 'Plate', part, { chamfer: 0.025 }); }

/** Rolled up in its case, or out on two legs. It hangs on the side with the door. */
export function awning(k, { x, y, z0, z1, ground = 0 }) {
  if (!k.lod.detail || !k.d.awning || k.d.awning === 'none') return; const L = z0 - z1, z = (z0 + z1) / 2, part = k.node('Awning', 'Body', [x, y, z], { part: 'awning' });
  k.box([x - 0.05, y, z], [0.12, 0.12, L], 'Plate', part, { chamfer: 0.03 }); for (const q of [z0, z1]) k.box([x - 0.05, y, q], [0.13, 0.13, 0.03], 'Trim', part); if (k.d.awning !== 'out') return;
  const out = 2.05, a = [x - 0.08, y - 0.01], b = [x - out, y - 0.36], n = Math.max(5, Math.round(L / 0.3) | 1);
  for (let i = 0; i < n; i++) { const p = z1 + 0.04 + ((L - 0.08) * i) / n, q = z1 + 0.04 + ((L - 0.08) * (i + 1)) / n, mat = i % 2 ? 'Plate' : 'Fabric', sheet = (t) => [[a[0], a[1] + t, p], [a[0], a[1] + t, q], [b[0], b[1] + t, q], [b[0], b[1] + t, p]], A = sheet(0), B = sheet(0.012), slab = (A, B) => k.claim(k.M.solid([A, B, ...A.map((_, e) => [A[e], A[(e + 1) % 4], B[(e + 1) % 4], B[e]])], mat, {}), part);
    slab(A, B); if (k.fine) k.box([b[0], b[1] - 0.075, (p + q) / 2], [0.012, 0.15, q - p], mat, part); }
  k.tube([[b[0], b[1], z1 + 0.02], [b[0], b[1], z0 - 0.02]], 0.025, 'Rim', part, 7);
  for (const q of [z0 - 0.06, z1 + 0.06]) { k.tube([[b[0], b[1], q], [b[0], ground, q]], 0.018, 'Rim', part, 6); k.tube([[a[0] - 0.02, y - 0.75, q], [lerp(a[0], b[0], 0.72), lerp(a[1], b[1], 0.72) - 0.02, q]], 0.014, 'Rim', part, 5); }
}

/** The room over a cab: as wide as the box behind it, with windows in its cheeks. `y` its floor, `H` its roof, from `z0` behind to `z1` in front. */
function alcove(k, { w, y, H, z0, z1, mat = 'Paint' }) {
  const h = H - y; block(k, [[z0, y], [z1 - 0.34, y], [z1 - 0.02, y + h * 0.36], [z1, y + h * 0.52], [z1 - 0.16, H - 0.09], [z1 - 0.42, H], [z0, H]], w, mat, 'Body', 0.05, 0.95);
  if (k.lod.detail && z1 - z0 > 0.95) for (const m of [1, -1]) pane(k, [m * (w - 0.006), y + h * 0.54, lerp(z0, z1, 0.45)], [Math.min(0.62, (z1 - z0) * 0.42), Math.min(0.26, h * 0.4)], true, 'Body');
  if (k.fine) for (const x of [-0.55, 0, 0.55]) k.box([x * w, H - 0.055, z1 - 0.2], [0.09, 0.035, 0.05], 'LightIndicator');
}
/** Furniture. All of it stands on `D`; `hw` is the wall. */
const bed = (k, { x = 0, z, w, l, D, h = 0.42 }) => { const long = l > w; for (const q of Math.min(w, l) > 1.1 ? [1, -1] : [0]) place(k, 'Body', [x + (long ? q * w * 0.25 : 0), D + h + 0.14, z + (long ? 0 : q * l * 0.25)], { pose: 'lie', turn: long ? 0 : Math.PI / 2 }); k.box([x, D + h / 2, z], [w, h, l], 'WoodPale'); k.box([x, D + h + 0.07, z], [w - 0.02, 0.14, l - 0.02], 'Seat', 'Body', { chamfer: 0.04 }); };
const bench = (k, x, z, w, l, D, back = 0) => { const n = Math.max(1, Math.round(w / 0.55)); for (let i = 0; i < n; i++) place(k, 'Body', [x + (0.5 - (i + 0.5) / n) * w, D + 0.5, z - back * 0.05], { turn: back > 0 ? Math.PI : 0 }); k.box([x, D + 0.2, z], [w, 0.4, l], 'WoodPale'); k.box([x, D + 0.45, z], [w, 0.1, l], 'Seat'); if (back) k.box([x, D + 0.72, z + back * (l / 2 - 0.05)], [w, 0.46, 0.1], 'Seat', 'Body', { chamfer: 0.03 }); };
const galley = (k, x, z, l, D, w = 0.5, h = 0.86) => { k.box([x, D + h / 2, z], [w, h, l], 'WoodPale'); k.box([x, D + h + 0.015, z], [w + 0.02, 0.03, l + 0.02], 'Rim'); if (k.fine) { for (const q of [0.12, 0.36]) k.tube([[x, D + h + 0.03, z + l * (0.5 - q)], [x, D + h + 0.042, z + l * (0.5 - q)]], 0.085, 'Trim', 'Body', 9); k.box([x, D + h + 0.032, z - l * 0.26], [w * 0.62, 0.012, l * 0.3], 'Mechanical'); } };
const table = (k, x, z, w, l, D) => { k.box([x, D + 0.72, z], [w, 0.03, l], 'WoodPale'); k.tube([[x, D, z], [x, D + 0.71, z]], 0.03, 'Rim', 'Body', 6); };

/** A van's living room: a galley along the left wall, a bench that becomes a bed across the back. */
export function vanLife(k0, { fy, w, zs }) { const k = kit(k0), zb = k.Z.tail + 0.2, z = Math.max(zb + 0.62, k.Z.R + 0.1), top = k.d.beltRearY - fy - 0.06; bench(k, 0, z, Math.min(w * 1.8, k.S.wellX * 2 - 0.04), 0.62, fy, -1); const a = zs - 0.5, b = z + 0.42; if (a - b > 0.4) galley(k, w - 0.24, (a + b) / 2, a - b, fy, 0.42, Math.min(0.86, top)); }

/** A motorhome's box: wheels in its flanks, a door on the right, the bed over the cab in front. Returns where the tail lamps go. */
export function home(k0, _, { w, y, L, front, back }) {
  const k = kit(k0), { d, Z, S, lod } = k, hw = w / 2, R = d.wheelRadius, ra = R + 0.08, aw = ra + 0.07, inside = !!d.loadW && d.axles < 2 && front - Z.R - aw > 0.12 && Z.R - aw - back - 0.05 > 0.06, fine = k.fine && inside, // no room for the arches: the box stands above the wheels, and a big rig has details enough
     H = Math.max(d.loadTop ?? 0, d.height + 0.72, y + 1.95), y0 = inside ? Math.max(d.clearance + 0.06, Math.min(y - 0.24, R + 0.1)) : Math.max(y, R * 2 + 0.09), low = inside ? R + ra + 0.05 : y0 + 0.2, s0 = Math.max(low + 0.12, y + 0.56), belt = s0 + 0.16, top = Math.min(belt + 0.68, H - 0.45), D = inside ? Math.max(y, R + ra + 0.05) : y0 + 0.08, tail = back + 0.05;
  const prof = [[hw - 0.03, y0], [hw, low], [hw, s0], [hw, belt], [hw, top], [hw, H - 0.12], [hw - 0.08, H - 0.03], [0, H]], a = front - Z.R - aw, b = Z.R - aw - tail, door = Math.min(0.64, a - 0.5), rest = a - 0.1 - door - 0.08;
  const bays = [{ L: 0.1 }, ...(door > 0.4 ? [{ L: rest * 0.55, kind: rest > 0.7 ? 'win' : 'wall' }, { L: door, kind: { l: 'wall', r: 'door' } }, { L: 0.08 }, { L: rest * 0.45, kind: rest > 1.1 ? { l: 'win', r: 'wall' } : 'wall' }] : [{ L: Math.max(0.05, a - 0.1), kind: 'wall' }]), { L: aw * 2, kind: { l: 'win', r: 'win' }, ...(inside && { arch: { z: Z.R, y: R, r: ra, xi: Math.max(0.3, hw - 0.14 - d.tyreWidth) } }) }, ...(b > 0.8 ? [{ L: 0.12 }, { L: b - 0.26, kind: 'win' }, { L: 0.14 }] : [{ L: Math.max(0.05, b) }])];
  k.fine = fine; const E = shell(k, { z0: front, prof, win: [3, 4], bays, front: {}, rear: { cuts: [-1, -0.6, 0.6, 1], win: [1], rows: [3, 4], bow: 0.03, rake: (r) => (r > 5 ? 0.06 : 0) }, mat: (r) => (r === 2 ? 'Paint2' : 'Paint'), lined: true, frame: 0.05, hinged: true, name: '_H', inside: 'Lining' });
  alcove(k, { w: hw - 0.004, y: Math.max(S.roofY(front), S.roofY(Z.RF), d.height) + 0.035, H: H - 0.022, z0: front - 0.03, z1: Z.RF + 0.42 });
  if (lod.open) { k.box([0, D - 0.02, (front + tail) / 2], [w - 0.24, 0.04, L - 0.24], 'WoodPale'); bed(k, { z: tail + 0.52, w: w - 0.3, l: 0.86, D }); const zd = front - 0.1 - rest * 0.55; galley(k, hw - 0.36, Z.R + 0.1, Math.min(1.3, aw * 2), D, 0.5, Math.min(0.86, belt - D - 0.02)); bench(k, hw - 0.42, front - 0.34, 0.62, 0.42, D, 1); if (a > 1.6) { table(k, hw - 0.42, front - 0.84, 0.6, 0.46, D); bench(k, hw - 0.42, front - 1.34, 0.62, 0.42, D, -1); } k.box([-hw + 0.36, lerp(D, H, 0.45), Math.min(Z.R + 0.05, zd - door - 0.5)], [0.52, (H - D) * 0.86, 0.72], 'Lining'); }
  if (lod.detail) {
    for (const z of [lerp(front, tail, 0.3), lerp(front, tail, 0.78)]) vent(k, H - 0.005, z); k.box([0, H + 0.075, lerp(front, tail, 0.54)], [0.72, 0.19, 0.86], 'Plate', 'Body', { chamfer: 0.06 });
    if (door > 0.4) { const z = front - 0.1 - rest * 0.55 - door / 2; k.box([-hw + 0.05, y0 - 0.06, z], [0.32, 0.03, door - 0.06], 'Mechanical'); } // a step
    if (fine) { const xl = hw * 0.66, z = tail - 0.075; for (const q of [-0.16, 0.16]) k.tube([[xl + q, y0 + 0.35, z], [xl + q, H + 0.03, z], [xl + q, H + 0.06, z + 0.12], [xl + q, H - 0.01, z + 0.3]], 0.015, 'Rim', 'Body', 5); for (const h of spread(y0 + 0.5, H - 0.14, 6)) k.tube([[xl - 0.16, h, z], [xl + 0.16, h, z]], 0.012, 'Rim', 'Body', 5);
      for (const q of [Z.R - aw - 0.35, front - 0.45]) k.box([hw - 0.008, lerp(y0, low, 0.5), q], [0.02, 0.2, 0.42], 'Plate'); for (const m of [1, -1]) for (const q of [front - 0.12, tail + 0.12]) k.box([m * (hw + 0.004), H - 0.2, q], [0.02, 0.04, 0.09], 'LightIndicator'); }
  }
  awning(k, { x: -hw, y: H - 0.17, z0: front - 0.25, z1: Math.max(tail + 0.3, front - 3.4) }); k0.homeOpen = E.open; return { y: y0 + 0.17, z: back - 0.01 };
}

/** On the bed of a pickup: a canopy as high as the cab, or a whole camper with the bed over the roof. */
export function onBed(k0) {
  const k = kit(k0), { d, S, X: I, Z, lod, fine } = k, zc = Math.min(...S.band[I.C].map((p) => p[2])) - 0.06, zt = Z.tail, rail = Math.max(d.beltRearY, d.tailY) + 0.02, floor = d.beltRearY - d.bed + 0.02, L = zc - zt;
  if (d.camper === 'canopy') {
    const hw = d.width / 2 - 0.08, H = Math.max(rail + 0.36, d.height - 0.05), h = H - rail, lean = (r) => [0, 0.05, h * 0.42, h * 0.55, h * 0.6][r];
    shell(k, { z0: zc, prof: [[hw, rail], [hw - 0.015, rail + 0.07], [hw - 0.1, H - 0.12], [hw - 0.2, H - 0.03], [0, H]], win: [1, 2], bays: [{ L: 0.14 }, { L: (L - 0.4) / 2, kind: 'win' }, { L: 0.06 }, { L: (L - 0.4) / 2, kind: 'win' }, { L: 0.16 }], front: { cuts: [-1, -0.7, 0.7, 1], win: [1] }, rear: { cuts: [-1, -0.86, 0.86, 1], win: [1], bow: 0.02, rake: lean }, mat: () => 'Paint', frame: 0.03, name: '_H' });
    if (fine) { for (const m of [1, -1]) k.box([m * (hw - 0.3), H - 0.004, lerp(zc, zt, 0.52)], [0.035, 0.035, L * 0.7], 'Trim'); k.box([0, rail + 0.075, zt + 0.0], [0.16, 0.05, 0.05], 'Trim'); } return;
  }
  const hw = d.width / 2 + 0.05, H = Math.max(d.height + 0.62, rail + 1.2), y0 = rail + 0.035, s0 = y0 + 0.2, belt = s0 + 0.12, top = Math.min(belt + 0.5, H - 0.4), z1 = zt - 0.06, b = zc - z1, in0 = Math.min(S.wellX - 0.04, 0.62);
  if (lod.detail) k.box([0, (floor + y0) / 2 + 0.02, (zc + zt + 0.16) / 2 - 0.02], [in0 * 2, y0 - floor + 0.06, zc - zt - 0.24], 'Paint'); // the part that stands between the wheel boxes
  if (!lod.detail) { block(k, [[zc, y0], [zc, H], [z1, H], [z1, y0]], hw, 'Paint', 'Body'); for (const m of [1, -1]) k.box([m * hw, (belt + top) / 2, (zc + z1) / 2], [0.02, top - belt, b - 0.4], 'GlassDark'); }
  else shell(k, { z0: zc, prof: [[hw - 0.02, y0], [hw, s0], [hw, belt], [hw, top], [hw, H - 0.11], [hw - 0.08, H - 0.03], [0, H]], win: [2, 3], bays: [{ L: 0.18 }, { L: b * 0.5 - 0.2, kind: 'win' }, { L: b * 0.5 - 0.16 - 0.02, kind: { l: 'win', r: 'wall' } }, { L: 0.2 }], front: {}, rear: { bow: 0 }, mat: (r) => (r === 1 ? 'Paint2' : 'Paint'), lined: true, frame: 0.045, name: '_H', inside: 'Lining' });
  alcove(k, { w: hw - 0.004, y: Math.max(S.roofY(zc), S.roofY(Z.RF), d.height) + 0.04, H: H - 0.022, z0: zc - 0.03, z1: Math.min(Z.RF + 0.25, zc + 1.75) });
  if (!lod.detail) return; const dw = 0.6, dh = H - y0 - 0.16, door = k.node('Door_Camper', 'Body', [-dw / 2, y0, z1], { part: 'door', hinge: { axis: Y, max: 1.75 } }), yd = y0 + 0.03 + dh / 2; k.box([0, yd, z1 - 0.004], [dw - 0.06, dh - 0.06, 0.012], 'Interior'); k.box([0, yd, z1 - 0.024], [dw, dh, 0.026], 'Paint', door);
  if (lod.detail) { pane(k, [0, y0 + dh * 0.7, z1 - 0.026], [0.36, 0.34], false, door); k.box([0, lerp(s0, belt, 0.5), z1 - 0.026], [dw - 0.004, belt - s0, 0.028], 'Paint2', door); k.box([dw / 2 - 0.07, y0 + dh * 0.4, z1 - 0.045], [0.05, 0.09, 0.03], 'Chrome', door); for (const m of [1, -1]) k.box([m * (hw - 0.14), H - 0.2, z1 - 0.008], [0.12, 0.06, 0.03], 'LightTail'); }
  if (lod.open) { place(k, 'Body', [hw - 0.42, y0 + 0.35, lerp(zc, z1, 0.5)], { pose: 'lie' }); k.box([hw - 0.42, y0 + 0.2, lerp(zc, z1, 0.5)], [0.52, 0.3, b - 0.5], 'Seat'); galley(k, -hw + 0.36, lerp(zc, z1, 0.32), b * 0.4, y0 + 0.04, 0.42, 0.32); }
  if (lod.detail) { vent(k, H - 0.005, lerp(zc, z1, 0.3)); vent(k, H - 0.005, lerp(zc, z1, 0.78)); for (const m of [1, -1]) for (const z of [zc - 0.12, z1 + 0.14]) { k.box([m * (hw + 0.03), y0 + 0.12, z], [0.07, 0.3, 0.09], 'Mechanical'); k.tube([[m * (hw + 0.03), y0 + 0.02, z], [m * (hw + 0.03), y0 - 0.2, z]], 0.025, 'Rim', 'Body', 6); } } // the jacks it stands on without the truck
  awning(k, { x: -hw, y: H - 0.16, z0: zc - 0.05, z1: z1 + 0.1, ground: -(d.lift ?? 0) });
}

/**
 * The American one, as long as a bus. One of its rooms slides out of the left flank (`slide`, like a door). `wheel` comes from bus.js.
 */
export function land(k, wheel) {
  const { d, fine, lod } = k, hw = d.width / 2, L = d.length, H = d.height, R = d.wheelRadius, y0 = d.clearance, ra = R + 0.085, aw = ra + 0.07, low = R + ra + 0.06, s0 = low + 0.24, belt = s0 + 0.19, top = Math.min(belt + 0.95, H - 0.42), D = R + ra + 0.05, z0 = L / 2 - 0.08;
  const zF = L / 2 - Math.max(0.45 + aw, d.frontOverhang), zR = Math.max(zF - Math.max(d.wheelbase, aw * 2 + 2.4), -L / 2 + aw + 0.5), a = z0 - zF - aw, b = zF - zR - aw * 2, q = b / 4.9, c = zR - aw + L / 2;
  const prof = [[hw - 0.05, y0], [hw, low], [hw, s0], [hw, belt], [hw, top], [hw - 0.03, H - 0.2], [hw - 0.16, H - 0.05], [0, H]], arch = (z, xi, kind) => ({ L: aw * 2, kind, arch: { z, y: R, r: ra, xi } });
  const bays = [{ L: 0.12, s: 0.96 }, { L: a - 0.12, kind: 'win' }, arch(zF, hw - 0.66, 'win'), { L: 0.3 * q }, { L: 0.8 * q, kind: { l: 'wall', r: 'door' } }, { L: 0.2 * q }, { L: 1.4 * q, kind: { l: 'wall', r: 'win' } }, { L: 0.6 * q }, { L: 1.2 * q, kind: 'win' }, { L: 0.4 * q }, arch(zR, hw - 0.78, { l: 'win', r: 'wall' }), { L: 0.2 }, { L: c - 0.45, kind: c > 1.1 ? 'win' : 'wall' }, { L: 0.25 }];
  const rake = (r) => [0.06, 0, 0.0, 0.02, 0.2, 0.34, 0.5, 0.58][r], E = shell(k, { z0, prof, win: [3, 4], doorWin: [3, 4], bays, front: { cuts: [-1, -0.92, 0, 0.92, 1], win: [[1, 2]], rows: [3, 5], bow: 0.12, rake }, rear: { s: 0.98, cuts: [-1, -0.5, 0.5, 1], win: [1], bow: 0.04, rake: (r) => [0.05, 0, 0, 0, 0.02, 0.08, 0.18, 0.22][r] }, mat: (r) => (r < 1 || r === 2 ? 'Paint2' : 'Paint'), lined: true, frame: 0.045, hinged: true, inside: 'Lining' }), zs = E.zs, tail = zs.at(-1), face = (x) => z0 + 0.12 * (1 - (x / hw) ** 2);
  for (const [z, id, w, twin] of [[zF, 'F', 0.28, false], [zR, 'R', 0.26, true]]) { for (const [m, s] of SIDES) wheel(k, `Wheel_${id}${s}`, [m * (hw - 0.07 - w / 2), R, z], R, w, twin); k.box([0, R, z], [d.width - 1.25, 0.14, 0.16], 'Mechanical'); }
  // ---- the room that slides: a wall that stands proud of the flank, with the sofa behind it
  const s1 = zs[4], s2 = zs[7], zm = (s1 + s2) / 2, l = s1 - s2, ys = [D + 0.04, H - 0.32], room = k.node('Slideout', 'Body', [hw, D, zm], { part: 'slide-out room', slide: { axis: X, max: 0.72 } }), ym = (ys[0] + ys[1]) / 2;
  k.box([hw + 0.022, ym, zm], [0.05, ys[1] - ys[0] + 0.08, l + 0.08], 'Paint', room, { chamfer: 0.012 }); k.box([hw - 0.4, ym, zm], [0.8, ys[1] - ys[0], l], 'Plate', room);
  if (lod.detail) { pane(k, [hw + 0.042, lerp(belt, top, 0.5), zm], [l * 0.62, (top - belt) * 0.74], true, room); k.box([hw + 0.046, (s0 + belt) / 2, zm], [0.008, belt - s0, l + 0.076], 'Paint2', room); }
  // ---- inside
  if (lod.open) {
    k.slab([-hw + 0.09, hw - 0.09], [D - 0.04, D], [tail + 0.12, z0 - 0.3], 'WoodPale'); const zd = zs[1] - 0.24, x = hw * 0.46; k.box([0, D + 0.34, zd + 0.1], [hw * 1.7, 0.66, 0.4], 'Plastic', k.node('Desk', 'Body', [0, D, zd], { part: 'interior' }), { chamfer: 0.06 });
    for (const [m, n] of [[1, 'Seat_Driver'], [-1, 'Seat_Guest']]) { const st = k.node(n, 'Body', [m * x, D, zd - 0.7], { part: 'seat' }); k.box([m * x, D + 0.22, zd - 0.7], [0.26, 0.44, 0.26], 'Mechanical', st); k.box([m * x, D + 0.5, zd - 0.7], [0.56, 0.16, 0.54], 'Seat', st, { chamfer: 0.04 }); k.box([m * x, D + 0.88, zd - 0.96], [0.54, 0.7, 0.14], 'Seat', st, { chamfer: 0.05 }); }
    const sw = k.node('SteeringWheel', 'Body', [x, D + 0.82, zd - 0.26], { part: 'steering' }); k.tube(Array.from({ length: 13 }, (_, i) => { const t = (i / 12) * Math.PI * 2; return [x + Math.cos(t) * 0.22, D + 0.82 + Math.sin(t) * 0.1, zd - 0.26 + Math.sin(t) * 0.19]; }), 0.016, 'Trim', sw, 5, false); k.box([x, D + 0.82, zd - 0.26], [0.4, 0.02, 0.05], 'Trim', sw); k.tube([[x, D + 0.82, zd - 0.26], [x, D + 0.62, zd - 0.08]], 0.03, 'Trim', 'Desk', 6);
    galley(k, -hw + 0.4, (zs[6] + zs[7]) / 2, 1.3 * q, D, 0.56, Math.min(0.88, belt - D)); bench(k, hw - 0.42, zs[8] - 0.24, 0.62, 0.44, D, 1); table(k, hw - 0.42, (zs[8] + zs[9]) / 2, 0.6, 0.42, D); bench(k, hw - 0.42, zs[9] + 0.24, 0.62, 0.44, D, -1);
    for (const m of [1, -1]) k.box([m * (hw * 0.66), lerp(D, H, 0.45), zs[10] - 0.1], [hw * 0.5, (H - D) * 0.86, 0.05], 'WoodPale'); bed(k, { z: tail + 1.15, w: 1.55, l: 1.95, D });
  }
  // ---- nose
  const yl = lerp(y0, low, 0.68); for (const [m, s] of SIDES) { const part = `Headlight_${s}`; lamp(k, [m * hw * 0.78, yl, face(hw * 0.78) - 0.01], 0.1, 1, part); if (lod.detail) { lamp(k, [m * hw * 0.58, yl, face(hw * 0.58) - 0.01], 0.1, 1, part); k.box([m * hw * 0.68, yl - 0.18, face(hw * 0.68) - 0.02], [0.4, 0.06, 0.05], 'LightIndicator', part); } }
  k.box([0, yl, face(0) - 0.045], [hw * 0.78, 0.26, 0.08], 'Trim', 'Body', { chamfer: 0.03 }); if (fine) for (const o of [-0.08, 0, 0.08]) k.box([0, yl + o, face(0) - 0.002], [hw * 0.74, 0.026, 0.014], 'Chrome');
  const bumper = (z, s, part) => { k.node(part, 'Body', [0, 0, 0], { part: 'bumper' }); const P = [-0.99, -0.95, -0.5, 0, 0.5, 0.95, 0.99].map((u, i) => ({ p: [u * hw * 0.985, y0 + 0.08, z(u * hw) - s * (i === 0 || i === 6 ? 0.22 : i === 1 || i === 5 ? 0.03 : 0)], n: i === 0 ? [-1, 0, 0] : i === 6 ? [1, 0, 0] : [0, 0, s] })); k.claim(k.M.sweep(P, [[-0.06, -0.12], [0.05, -0.12], [0.07, -0.08], [0.07, 0.08], [0.05, 0.12], [-0.06, 0.12]], 'Chrome', {}, 30), part); }, zt = (x) => tail - 0.04 * (1 - (x / hw) ** 2);
  bumper(face, 1, 'Bumper_Front'); bumper(zt, -1, 'Bumper_Rear');
  if (lod.detail) for (const [m, s] of SIDES) { const part = k.node(`Mirror_${s}`, 'Body', [m * hw * 0.95, belt, z0 - 0.1], { part: 'mirror' }), p = [m * (hw + 0.2), belt + 0.34, z0 + 0.12]; k.tube([[m * hw * 0.93, belt - 0.06, z0 - 0.1], [p[0], belt, p[2]], [p[0], belt + 0.12, p[2]]], 0.018, 'Trim', part, 5); k.box(p, [0.22, 0.44, 0.1], 'Paint2', part, { chamfer: 0.035 }); k.box([p[0], p[1], p[2] - 0.052], [0.18, 0.38, 0.004], 'Chrome', part); if (fine) { const u = m * hw * 0.4; k.tube([[u - 0.3 * m, belt - 0.03, face(u) + 0.0], [u + 0.12 * m, belt + 0.42, face(u) - 0.1]], 0.012, 'Trim', 'Body', 4); } }
  // ---- tail, roof and lockers
  for (const [m, s] of SIDES) { const part = k.node(`Taillight_${s}`, 'Body', [m * hw * 0.84, 1, tail], { light: 'tail' }), x = m * hw * 0.84; [['LightTail', 0], ['LightIndicator', 0.17], ['LightTail', 0.34]].forEach(([mat, y]) => { if (lod.detail || !y) k.box([x, low - 0.32 + y, zt(x) - 0.004], [0.16, lod.detail ? 0.15 : 0.5, 0.05], mat, part); }); }
  if (lod.detail) {
    for (const z of [lerp(z0, tail, 0.3), lerp(z0, tail, 0.74)]) k.box([0, H + 0.1, z], [0.78, 0.26, 1.0], 'Plate', 'Body', { chamfer: 0.09 }); for (const t of [0.14, 0.5, 0.9]) vent(k, H - 0.005, lerp(z0, tail, t));
    const xl = -hw * 0.62, z = tail - 0.12; if (fine) { for (const o of [-0.17, 0.17]) k.tube([[xl + o, low, z], [xl + o, H + 0.02, z], [xl + o, H + 0.08, z + 0.22], [xl + o, H - 0.03, z + 0.42]], 0.016, 'Rim', 'Body', 5); for (const h of spread(low + 0.12, H - 0.12, 6)) k.tube([[xl - 0.17, h, z], [xl + 0.17, h, z]], 0.013, 'Rim', 'Body', 5); }
    k.box([0, lerp(y0, low, 0.7), zt(0) - 0.004], [hw * 0.8, 0.3, 0.03], 'Trim'); k.box([0, low + 0.09, zt(0) - 0.004], [0.5, 0.13, 0.014], 'Plate');
    if (fine) { for (const m of [1, -1]) for (const [p, r] of [[zs[3], zs[10]]]) { const n = 4, e = (p - r) / n; for (let i = 0; i < n; i++) { const zz = p - e * (i + 0.5); if (m < 0 && zz < zs[4] + 0.1 && zz > zs[5] - 0.1) continue; k.box([m * (hw - 0.03), lerp(y0, low, 0.52), zz], [0.03, (low - y0) * 0.62, e - 0.09], 'Paint'); k.box([m * (hw - 0.012), lerp(y0, low, 0.72), zz], [0.02, 0.025, 0.1], 'Chrome'); } } for (const x of [-0.7, -0.35, 0, 0.35, 0.7]) k.box([x * hw, H - 0.1, z0 - 0.38], [0.1, 0.04, 0.07], 'LightIndicator'); }
    if (fine) k.box([0, y0 + 0.08, face(0) + 0.075], [0.5, 0.12, 0.012], 'Plate', 'Bumper_Front');
  }
  k.tube([[-hw * 0.5, y0 + 0.0, tail + 0.4], [-hw * 0.5, y0 + 0.0, tail - 0.08]], 0.05, 'Mechanical', 'Body', 8);
  awning(k, { x: -hw, y: H - 0.24, z0: zs[3], z1: zs[9] }); return E.open;
}
