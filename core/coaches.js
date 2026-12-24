/**
 * Two more buses for bus.js: the touring coach with holds under its floor, and the school bus with a bonnet and a STOP sign.
 * Each gets bus.js's own toolbox, its `wheel` and its `inside`. y = 0 is the road, nose +Z, doors on the right.
 */
import { space } from './holds.js';
import { lerp } from './mesh.js';
import { shell, row } from './shell.js';
import { lamp, spread } from './rail.js';
import { body } from './scifi.js';
import { SIDES, Y, beam, plate } from './rig.js';

const Z = [0, 0, 1], END = [-0.99, -0.95, -0.5, 0, 0.5, 0.95, 0.99];
/** A bumper that follows the nose or the tail and turns the corners. */
function bumper(k, name, hw, y, z, s, h, mat) { const P = END.map((u, i) => ({ p: [u * hw * 0.99, y, z(u * hw) - s * (i === 0 || i === 6 ? 0.2 : i === 1 || i === 5 ? 0.02 : 0)], n: i === 0 ? [-1, 0, 0] : i === 6 ? [1, 0, 0] : [0, 0, s] })); k.claim(k.M.sweep(P, [[-0.04, -h], [0.05, -h], [0.07, -h * 0.6], [0.07, h * 0.6], [0.05, h], [-0.04, h]], mat, {}, 30), k.node(name, 'Body', [0, 0, 0], { part: 'bumper' })); }
/** Tail lamps, one above the other. */
function tails(k, x, y, z, h) { for (const [m, s] of SIDES) { const part = k.node(`Taillight_${s}`, 'Body', [m * x, y, z], { light: 'tail' }); ['LightTail', 'LightIndicator', 'LightTail'].forEach((mat, i) => { if (k.lod.detail || !i) k.box([m * x, y + (k.lod.detail ? i - 1 : 0) * h, z], [0.15, k.lod.detail ? h * 0.9 : h * 2.9, 0.05], mat, part); }); } }
/** Strips along the flank from bay to bay, but not over doors or wheels. */
function rails(k, bays, zs, hw, ys, h, mat, skip = () => false) {
  for (const m of [1, -1]) { const way = []; bays.forEach((b, i) => { const ok = i && i < bays.length - 1 && !(m < 0 && b.kind?.r === 'door') && !skip(b); if (!ok) way.push(null); else if (way.at(-1)) way.at(-1)[1] = zs[i + 1]; else way.push([zs[i], zs[i + 1]]); }); for (const q of way) if (q && q[0] - q[1] > 0.12) for (const y of ys) k.box([m * (hw + 0.004), y, (q[0] + q[1]) / 2], [0.024, h, q[0] - q[1] - 0.03], mat); }
}
const arch = (aw, ra, R, z, xi) => ({ L: aw * 2, kind: 'win', arch: { z, y: R, r: ra, xi } });
const axles = (k, wheel, hw, R, zF, zR, wF = 0.29) => { for (const [z, id, w, twin] of [[zF, 'F', wF, false], [zR, 'R', 0.27, true]]) { for (const [m, s] of SIDES) wheel(k, `Wheel_${id}${s}`, [m * (hw - 0.06 - w / 2), R, z], R, w, twin); k.box([0, R, z], [hw * 2 - 1.25, 0.14, 0.16], 'Mechanical'); } if (k.lod.detail) k.box([0, R + 0.02, zR], [0.42, 0.4, 0.44], 'Mechanical', 'Body', { chamfer: 0.1 }); };

/** The high one for long roads. Between the axles every bay has a hold, dug into the skin by shell.js, behind a flap that swings up. */
export function touring(k, wheel, inside) {
  const { d, fine, lod } = k, hw = d.width / 2, L = d.length, R = d.wheelRadius, y0 = d.clearance, ra = R + 0.085, aw = ra + 0.07, low = R + ra + 0.06, D = low + 0.1, belt = D + 0.56, H = d.height = Math.max(d.height, belt + 1.2), top = H - 0.56, cant = H - 0.27, nose = 0.2;
  const zF = L / 2 - Math.max(nose + 1.4 + aw, d.frontOverhang), zR = Math.max(zF - Math.max(d.wheelbase, aw * 2 + 2), -L / 2 + aw + 0.9), a = L / 2 - nose - zF - aw, b = zF - zR - aw * 2, c = zR - aw + L / 2, dw = Math.min(0.95, a - 0.42), rest = a - 0.3 - dw;
  const prof = [[hw - 0.02, y0], [hw, low], [hw, belt], [hw - 0.05, top], [hw - 0.1, cant], [hw * 0.8, H - 0.09], [hw * 0.42, H - 0.015], [0, H]], n = Math.max(2, Math.min(Math.round(d.windows) - 1, Math.floor(b / 0.7))), z0 = L / 2 - 0.12, bow = 0.12;
  const bays = [{ L: nose - 0.12, s: 0.96 }, { L: 0.3 }, { L: dw, kind: { l: 'win', r: 'door' } }, { L: rest, kind: rest > 0.4 ? 'win' : 'wall' }, arch(aw, ra, R, zF, hw - 0.66), ...row(n, b, 'win').map((q) => ({ ...q, hold: hw * 0.72 })), arch(aw, ra, R, zR, hw - 0.78), { L: c - 0.16, kind: 'win' }, { L: 0.16 }];
  const S = shell(k, { z0, prof, win: [2, 3], doorWin: [1, 3], bays, front: { cuts: [-1, -0.93, 0, 0.93, 1], win: [[1, 2]], rows: [1, 3], bow, rake: (r) => [0.04, 0, 0.07, 0.36, 0.5, 0.68, 0.86, 0.92][r] }, rear: { s: 0.97, cuts: [-1, -0.76, 0.76, 1], win: [1], bow: 0.05, rake: (r) => [0.03, 0, 0.02, 0.1, 0.16, 0.26, 0.36, 0.38][r] }, mat: (r) => (r < 1 ? 'Paint2' : 'Paint'), lined: true, frame: 0.04, hinged: true, inside: 'Lining' });
  const zs = S.zs, tail = zs.at(-1), face = (x) => z0 + bow * (1 - (x / hw) ** 2), back = (x) => tail - 0.05 * (1 - (x / hw) ** 2), yl = lerp(y0, low, 0.6);
  axles(k, wheel, hw, R, zF, zR);
  // ---- the flaps over the holds
  if (lod.detail) bays.forEach((q, i) => { if (!q.hold) return; const w = zs[i] - zs[i + 1] - 0.05, z = (zs[i] + zs[i + 1]) / 2, h = [y0 + 0.03, low - 0.03]; for (const [m, s] of SIDES) { const part = k.node(`Flap_${i - 4}${s}`, 'Body', [m * hw, h[1], z], { part: 'luggage flap', hinge: { axis: Z, max: m * 1.45 } }); if (lod.open) space(k, 'Body', { x: m * hw * 0.64, w: hw * 0.72, y: y0, h: low - y0, z0: z - w / 2, z1: z + w / 2 }, { kind: 'trunk', doors: [part] }); k.box([m * (hw + 0.004), (h[0] + h[1]) / 2, z], [0.032, h[1] - h[0], w], 'Paint2', part); if (fine) k.box([m * (hw + 0.024), h[0] + 0.1, z], [0.012, 0.035, 0.16], 'Trim', part); } });
  if (lod.open) { // somebody's bags, in every other hold
    const bags = k.node('Luggage', 'Body', [0, y0, 0], { part: 'cargo' });
    bays.forEach((q, i) => { if (q.hold && i % 2) for (const m of [1, -1]) [['Seat', 0.42, 0.5], ['Cargo', 0.3, 0.36]].forEach(([mat, h, w], j) => k.box([m * (hw - 0.36), y0 + 0.07 + h / 2, (zs[i] + zs[i + 1]) / 2 + (j ? -0.27 : 0.17)], [0.3, h, w * Math.min(1, q.L)], mat, bags, fine ? { chamfer: 0.03 } : undefined)); });
    inside(k, { S, bays, hw, D, y0, top, from: zF + aw - 0.35, driver: true, high: true });
  }
  // ---- nose
  bumper(k, 'Bumper_Front', hw, y0 + 0.14, face, 1, 0.13, 'Paint2'); bumper(k, 'Bumper_Rear', hw, y0 + 0.14, back, -1, 0.13, 'Paint2');
  for (const [m, s] of SIDES) { const part = `Headlight_${s}`; lamp(k, [m * hw * 0.78, yl, face(hw * 0.78) + 0.01], 0.1, 1, part); if (lod.detail) { lamp(k, [m * hw * 0.58, yl, face(hw * 0.58) + 0.01], 0.085, 1, part); k.box([m * hw * 0.68, yl - 0.17, face(hw * 0.68)], [0.4, 0.05, 0.05], 'LightIndicator', part); } }
  k.box([0, yl, face(0) - 0.02], [hw * 0.8, 0.2, 0.06], 'Trim', 'Body', { chamfer: 0.02 }); if (fine) { for (const q of [-0.05, 0.05]) k.box([0, yl + q, face(0) + 0.012], [hw * 0.74, 0.022, 0.014], 'Chrome'); k.box([0, y0 + 0.14, face(0) + 0.075], [0.5, 0.12, 0.012], 'Plate', 'Bumper_Front'); }
  if (lod.detail) for (const [m, s] of SIDES) { // mirrors that hang down like ears
    const part = k.node(`Mirror_${s}`, 'Body', [m * hw * 0.86, top, z0 - 0.36], { part: 'mirror' }), p = [m * (hw + 0.1), top - 0.42, z0 + 0.26]; k.tube([[m * hw * 0.86, top + 0.04, z0 - 0.36], [m * (hw + 0.02), top + 0.06, z0 + 0.1], [p[0], top - 0.06, z0 + 0.26], [p[0], top - 0.2, p[2]]], 0.028, 'Trim', part, 6); k.box(p, [0.22, 0.46, 0.09], 'Trim', part, { chamfer: 0.03 }); k.box([p[0], p[1], p[2] - 0.047], [0.18, 0.4, 0.004], 'Chrome', part);
    if (fine) { const u = m * hw * 0.44; k.tube([[u - 0.34 * m, low + 0.02, face(u) + 0.012], [u + 0.16 * m, low + 0.5, face(u) - 0.02]], 0.012, 'Trim', 'Body', 4); }
  }
  // ---- tail and roof
  tails(k, hw * 0.86, low - 0.02, back(hw * 0.86) - 0.006, 0.17);
  if (lod.detail) {
    k.box([0, yl, back(0) - 0.004], [hw * 1.1, 0.46, 0.03], 'Trim'); if (fine) for (const q of spread(-0.17, 0.17, 6)) k.box([0, yl + q, back(0) - 0.024], [hw * 1.05, 0.03, 0.02], 'Paint2'); k.box([0, low + 0.14, back(0) - 0.002], [0.5, 0.12, 0.014], 'Plate');
    const zw = zR - aw - 0.1 - (c - 0.3) / 2; for (const m of [1, -1]) if (c > 0.9) k.box([m * (hw - 0.004), yl, zw], [0.03, 0.36, c - 0.5], 'Trim');
    rails(k, bays, zs, hw, [low + 0.03], 0.035, 'Chrome');
  }
  k.box([0, H + 0.05, lerp(z0, tail, 0.55)], [hw * 1.15, 0.2, Math.min(2.4, L * 0.2)], 'Paint', 'Body', { chamfer: 0.07 }); if (lod.detail) for (const t of [0.2, 0.82]) k.box([0, H + 0.0, lerp(z0, tail, t)], [0.72, 0.08, 0.72], 'Paint', 'Body', { chamfer: 0.025 });
  k.tube([[-hw * 0.5, y0 + 0.02, tail + 0.4], [-hw * 0.5, y0 + 0.02, tail - 0.04]], 0.05, 'Mechanical', 'Body', 8); return S.open;
}

/** S, T, O, P as bars [x, y, w, h] on a letter one unit high. */
const STOP = [[[0, 0.42, 0.5, 0.16], [0, 0, 0.5, 0.16], [0, -0.42, 0.5, 0.16], [-0.17, 0.21, 0.16, 0.3], [0.17, -0.21, 0.16, 0.3]], [[0, 0.42, 0.54, 0.16], [0, -0.08, 0.16, 0.84]], [[0, 0.42, 0.5, 0.16], [0, -0.42, 0.5, 0.16], [-0.17, 0, 0.16, 0.7], [0.17, 0, 0.16, 0.7]], [[-0.17, -0.08, 0.16, 0.84], [0, 0.42, 0.5, 0.16], [0, 0, 0.5, 0.16], [0.17, 0.21, 0.16, 0.3]]];

/** A lorry's nose on a tall box. At a stop the sign swings out of the left flank and a gate out of the bumper, so nobody walks where the driver can't see. */
export function school(k, wheel, inside) {
  const { d, fine, lod } = k, hw = d.width / 2, L = d.length, R = d.wheelRadius, y0 = d.clearance, ra = R + 0.085, aw = ra + 0.07, low = R + ra + 0.06, D = low, belt = D + 0.62, H = d.height = Math.max(d.height, belt + 1.05), top = H - 0.56, cant = H - 0.3;
  const zN = L / 2 - 0.1, zF = zN - Math.max(ra + 0.2, d.frontOverhang), z0 = zF - ra - 0.12, zR = Math.max(zF - Math.max(d.wheelbase, ra + aw + 2.6), -L / 2 + aw + 0.5), dw = 0.94, b = z0 - 0.3 - dw - (zR + aw), c = zR - aw + L / 2, pane = Math.max(0.6, 7 / d.windows), n = Math.max(2, Math.round(b / pane)), nc = Math.max(1, Math.round((c - 0.16) / pane));
  const prof = [[hw - 0.01, y0], [hw, low], [hw, belt], [hw - 0.03, top], [hw - 0.08, cant], [hw * 0.78, H - 0.12], [hw * 0.42, H - 0.025], [0, H]];
  const bays = [{ L: 0.14 }, ...row(2, dw, { l: 'win', r: 'door' }).map((q, i) => ({ ...q, join: i === 1 })), { L: 0.16 }, ...row(n, b, 'win'), arch(aw, ra, R, zR, hw - 0.78), ...row(nc, c - 0.16, c > 0.7 ? 'win' : 'wall'), { L: 0.16 }];
  const S = shell(k, { z0, prof, win: [2, 3], doorWin: [1, 3], bays, front: { cuts: [-1, -0.92, -0.5, 0, 0.5, 0.92, 1], win: [[1, 2], [3, 4]], rows: [2, 3], bow: 0.05, rake: (r) => [0, 0, 0, 0.07, 0.08, 0.13, 0.2, 0.22][r] }, rear: { cuts: [-1, -0.86, -0.36, 0.36, 0.86, 1], win: [1, 2, 3], bow: 0.02, rake: (r) => [0, 0, 0, 0.02, 0.03, 0.08, 0.14, 0.16][r] }, mat: () => 'Paint', lined: true, frame: 0.055, hinged: 'pair', inside: 'Lining' });
  const zs = S.zs, tail = zs.at(-1), back = (x) => tail - 0.02 * (1 - (x / hw) ** 2);
  axles(k, wheel, hw, R, zF, zR);
  if (lod.open) inside(k, { S, bays, hw, D, y0, top, from: z0 - 0.3 - dw - 0.45, driver: true, high: true });
  // ---- the nose: a bonnet between two fenders, which are as deep as the wheels need
  const w1 = hw * 0.6, w0 = hw * 0.5, yb = belt - 0.07, hood = (z, w, y) => ({ z, p: [[0, y0 + 0.12], [w - 0.04, y0 + 0.12], [w, y0 + 0.2], [w, y - 0.16], [w - 0.09, y - 0.04], [w * 0.45, y], [0, y + 0.015]] });
  body(k, [hood(z0 + 0.03, w1, yb), hood(lerp(z0, zN, 0.55), lerp(w1, w0, 0.5), yb - 0.07), hood(zN - 0.1, w0, yb - 0.19), hood(zN, w0 - 0.05, yb - 0.27)], (i, j) => (j < 1 ? 'Underbody' : 'Paint'), { crease: 40 });
  const N = [4, 6, 10][lod.detail], ft = R + ra + 0.1, zs1 = [zN - 0.02, zN - 0.16, ...Array.from({ length: N + 1 }, (_, i) => zF + Math.cos((i / N) * Math.PI) * ra), z0 + 0.01], under = (z) => Math.max(y0 + 0.06, Math.abs(z - zF) < ra ? R + Math.sqrt(ra * ra - (z - zF) ** 2) : 0);
  const over = (z) => lerp(ft + 0.02, ft - 0.13, Math.max(0, (z - zF) / (zN - zF)) ** 2) + (z < zF ? ((zF - z) / (zF - z0)) * 0.06 : 0);
  const mid = (hw + w0 - 0.06) / 2, half = (hw - w0 + 0.06) / 2 - 0.01; for (const m of [1, -1]) beam(k, zs1.filter((z, i, l) => !i || l[i - 1] - z > 0.004).map((z, i) => ({ t: [z, over(z) - (i ? 0 : 0.07)], b: [z, Math.min(under(z), over(z) - 0.03)], w: half })), 'Paint', 'Body', m * mid);
  const yg = lerp(y0 + 0.2, yb - 0.3, 0.55), hg = yb - 0.36 - y0 - 0.2; k.node('Grille', 'Body', [0, yg, zN], { part: 'grille' }); k.box([0, yg, zN + 0.004], [w0 * 1.6, hg * 0.8, 0.03], 'Trim', 'Grille'); if (fine) for (const q of spread(-hg * 0.32, hg * 0.32, 5)) k.box([0, yg + q, zN + 0.024], [w0 * 1.56, 0.035, 0.02], 'Chrome', 'Grille');
  for (const [m, s] of SIDES) { const y = ft - 0.27; lamp(k, [m * hw * 0.76, y, zN], 0.1, 1, `Headlight_${s}`); if (lod.detail) k.box([m * hw * 0.76, y - 0.17, zN - 0.005], [0.24, 0.07, 0.05], 'LightIndicator', `Headlight_${s}`); }
  const bz = () => zN + 0.03; bumper(k, 'Bumper_Front', hw, y0 + 0.12, bz, 1, 0.13, 'Trim'); bumper(k, 'Bumper_Rear', hw, y0 + 0.12, back, -1, 0.13, 'Trim'); if (fine) k.box([hw * 0.3, y0 + 0.12, bz() + 0.075], [0.5, 0.12, 0.012], 'Plate', 'Bumper_Front');
  // ---- black rails along the flanks, the lamps on the roof's edge, the door at the back
  if (lod.detail) {
    rails(k, bays, zs, hw, [low + 0.04, belt - 0.05], 0.06, 'Trim'); rails(k, bays, zs, hw, [lerp(y0, low, 0.35)], 0.06, 'Trim', (q) => q.arch);
    for (const [s, z] of [[1, z0 + 0.0], [-1, tail]]) for (const m of [1, -1]) [['LightTail', 0.72], ['LightIndicator', 0.5]].forEach(([mat, u]) => { const at = [m * hw * u, lerp(top, cant, 0.62), z - s * 0.05]; k.box([at[0], at[1], at[2] - s * 0.02], [0.24, 0.23, 0.1], 'Trim'); k.tube([[at[0], at[1], at[2]], [at[0], at[1], at[2] + s * 0.07]], [0.085, 0.07], mat, 'Body', 10); });
    const w = hw * 0.4, zd = back(0) - 0.006; for (const m of [1, -1]) k.box([m * w, lerp(y0 + 0.3, top, 0.5), zd], [0.022, top - y0 - 0.2, 0.02], 'Trim'); k.box([0, y0 + 0.31, zd], [w * 2, 0.022, 0.02], 'Trim'); k.box([w * 0.72, D + 0.38, zd - 0.02], [0.2, 0.05, 0.04], 'Chrome'); k.box([0, D + 0.12, zd], [0.5, 0.12, 0.014], 'Plate');
    for (const t of [0.25, 0.75]) k.box([0, H + 0.0, lerp(z0, tail, t)], [0.7, 0.1, 0.7], 'Paint', 'Body', { chamfer: 0.03 });
    for (const [m, s] of SIDES) { const part = k.node(`Mirror_${s}`, 'Body', [m * hw, belt, z0], { part: 'mirror' }), p = [m * (hw + 0.24), belt + 0.3, z0 + 0.2]; k.tube([[m * hw * 0.97, belt + 0.02, z0 - 0.05], [p[0], belt + 0.04, p[2]], [p[0], belt + 0.56, p[2]], [m * hw * 0.96, belt + 0.62, z0 - 0.1]], 0.014, 'Trim', part, 5); k.box(p, [0.2, 0.4, 0.05], 'Trim', part, { chamfer: 0.015 }); k.box([p[0], p[1], p[2] - 0.027], [0.17, 0.36, 0.004], 'Chrome', part); if (fine) { const q = [m * hw * 0.82, ft + 0.36, zN - 0.12]; k.tube([[q[0], over(zN - 0.2) - 0.02, zN - 0.2], q], 0.012, 'Trim', part, 5); k.tube([[q[0], q[1], q[2] - 0.03], [q[0], q[1], q[2]], [q[0], q[1], q[2] + 0.03]], [0.1, 0.085, 0.03], 'Chrome', part, 10); } }
    if (fine) for (const m of [1, -1]) { const u = m * hw * 0.4; k.tube([[u - 0.2 * m, belt + 0.03, z0 + 0.05], [u + 0.14 * m, belt + 0.4, z0 + 0.01]], 0.011, 'Trim', 'Body', 4); }
  }
  tails(k, hw * 0.82, low - 0.12, back(hw * 0.82) - 0.006, 0.16);
  // ---- the sign and the gate
  const out = [0, 0, -1.5, -1.5, -1.5, -1.5, -1.5, 0], zi = zs[4] - 0.12, yi = belt - 0.36, r = 0.24, x = hw + 0.075, cz = zi - 0.1 - r, sign = k.node('Stop_Sign', 'Body', [x, yi, zi], { part: 'stop sign', joint: { axis: Y, min: -1.5, max: 0 }, cycle: out }), oct = (q) => Array.from({ length: 8 }, (_, i) => { const t = ((i + 0.5) / 8) * Math.PI * 2; return [cz + Math.cos(t) * q, yi + Math.sin(t) * q]; });
  k.box([hw + 0.03, yi, zi + 0.02], [0.07, 0.3, 0.07], 'Trim'); plate(k, oct(r), [x - 0.012, x + 0.012], 'Plate', sign); plate(k, oct(r * 0.92), [x - 0.015, x + 0.015], 'LightTail', sign); k.box([x, yi, zi - 0.06], [0.02, 0.2, 0.14], 'Trim', sign);
  if (fine) for (const s of [1, -1]) STOP.forEach((bars, i) => { for (const [u, v, w, h] of bars) k.box([x + s * 0.0165, yi + v * 0.15, cz - s * ((i - 1.5) * 0.098 + u * 0.15)], [0.005, h * 0.15, w * 0.15], 'Plate', sign); });
  const zg = bz() + 0.115, g = k.node('Gate', 'Body', [-hw * 0.9, y0 + 0.2, zg], { part: 'crossing gate', joint: { axis: Y, min: -1.5, max: 0 }, cycle: out }), len = hw * 1.7; k.box([-hw * 0.9, y0 + 0.2, zg - 0.035], [0.1, 0.16, 0.07], 'Trim'); k.tube([[-hw * 0.9, y0 + 0.2, zg + 0.02], [-hw * 0.9 + len, y0 + 0.2, zg + 0.02]], 0.02, 'LightIndicator', g, 6);
  k.tube([[-hw * 0.5, y0 + 0.02, tail + 0.4], [-hw * 0.5, y0 + 0.02, tail - 0.06]], 0.045, 'Mechanical', 'Body', 8); return S.open;
}
