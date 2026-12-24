/**
 * A walking machine: two legs with knees that point backwards, a cab that turns on top, a gun on each side.
 * Its gait is worked out here: where each foot is at every moment, then the angles that put it there (reach() in scifi.js). A foot on the ground slides straight back and stays flat; joints.js plays it as `stride`.
 */
import { lerp } from './mesh.js';
import { lamp, spread } from './rail.js';
import { SIDES, X, Y, beam, plate, pin } from './rig.js';
import { hatch } from './armour.js';
import { onto } from './bus.js';
import { body, reach } from './scifi.js';

const Z = [0, 0, 1], KEYS = 24, BEATS = 3, DOWN = 0.62; // keys to a stride, beats it takes, share of it a foot is on the ground
/** Where a foot is at t, 0…1 of a stride: [how far ahead, -1…1, how high, 0…1]. */
export const foot = (t) => { t = ((t % 1) + 1) % 1; if (t < DOWN) return [1 - (2 * t) / DOWN, 0]; const q = (t - DOWN) / (1 - DOWN), s = q * q * (3 - 2 * q); return [-1 + 2 * s, Math.sin(q * Math.PI)]; };
/** The short way round: a leg hangs straight down, right where angles jump from half a turn to minus half a turn. */
const near = (v) => v - Math.round(v / Math.PI / 2) * Math.PI * 2;

export function walker(k) {
  const { d, lod, fine } = k, H = d.height, u = H / 4.5, half = d.width / 2, yh = 2.45 * u, ya = 0.34 * u, a = 1.12 * u, b = 1.5 * u, xl = Math.min(0.86, half - 0.42), step = 0.62 * u, lift = 0.42 * u, zc = 0; k.on = 'legs'; k.gauge = +(2 * xl).toFixed(3);
  const turns = Array.from({ length: KEYS }, (_, i) => i / KEYS), bob = (t) => 0.05 * u * Math.cos(t * Math.PI * 4 + 0.4), stride = (f) => ({ beats: BEATS, keys: turns.map((t) => +f(t).toFixed(4) + 0) }), range = (s, more = 0.1) => ({ min: +(Math.min(0, ...s.keys) - more).toFixed(3), max: +(Math.max(0, ...s.keys) + more).toFixed(3) });
  const sway = stride(bob), hull = k.node('Hull', 'Body', [0, yh, 0], { part: 'hull', joint: { axis: Y, slide: true, ...range(sway, 0.02) }, stride: sway }), rest = reach([0, yh], [zc, ya], a, b, 1), knee = rest[2];
  for (const [m, id] of SIDES) {
    const x = m * xl, at = (t) => { const [z, y] = foot(t + (m > 0 ? 0 : 0.5)); return reach([0, yh + bob(t)], [zc + z * step, ya + y * lift], a, b, 1); }, hip = stride((t) => near(at(t)[0] - rest[0])), bend = stride((t) => near(at(t)[1] - at(t)[0] - (rest[1] - rest[0]))), flat = stride((t) => -near(at(t)[1] - rest[1]));
    const T = k.node(`Thigh_${id}`, hull, [x, yh, 0], { part: 'leg', joint: { axis: X, ...range(hip) }, stride: hip }), S = k.node(`Shin_${id}`, T, [x, knee[1], knee[0]], { part: 'leg', joint: { axis: X, ...range(bend) }, stride: bend }), F = k.node(`Foot_${id}`, S, [x, ya, zc], { part: 'foot', joint: { axis: X, ...range(flat) }, stride: flat });
    // limbs as beams along their own line, thick at the hub
    const limb = (p, q, st, mat, part, w, xo = 0) => { const D = Math.hypot(q[0] - p[0], q[1] - p[1]), c = [(q[0] - p[0]) / D, (q[1] - p[1]) / D], n = [-c[1], c[0]]; beam(k, st.map(([t, o, ww]) => ({ t: [p[0] + c[0] * t * D + n[0] * o * u, p[1] + c[1] * t * D + n[1] * o * u], b: [p[0] + c[0] * t * D - n[0] * o * u, p[1] + c[1] * t * D - n[1] * o * u], w: (ww ?? 1) * w })), mat, part, x + xo); };
    limb([0, yh], knee, [[-0.1, 0.17], [0.12, 0.26], [0.62, 0.22], [1.02, 0.13]], 'Paint', T, 0.17 * u); if (lod.detail) limb([0, yh], knee, [[0.16, 0.17], [0.7, 0.14]], 'Paint2', T, 0.03 * u, m * 0.18 * u);
    limb(knee, [zc, ya], [[-0.08, 0.1], [0.1, 0.19], [0.45, 0.17], [1.0, 0.085]], 'Paint', S, 0.13 * u); if (lod.detail) limb(knee, [zc, ya], [[0.12, 0.12], [0.5, 0.1]], 'Paint2', S, 0.025 * u, m * 0.14 * u);
    pin(k, [0, yh], 0.27 * u, 0.24 * u, T, 'Mechanical', x); pin(k, knee, 0.22 * u, 0.16 * u, S, 'Mechanical', x); pin(k, [zc, ya], 0.19 * u, 0.12 * u, F, 'Mechanical', x); if (fine) for (const [p, r, q] of [[[0, yh], 0.15, T], [knee, 0.09, S]]) k.tube([[x + m * 0.26 * u, p[1], p[0]], [x + m * 0.3 * u, p[1], p[0]]], r * u, 'Paint2', q, 10);
    if (lod.detail) for (const q of [-0.05, 0.05]) k.tube([[x + q * u, lerp(knee[1], ya, 0.28), lerp(knee[0], zc, 0.28) - 0.2 * u], [x + q * u, lerp(knee[1], ya, 0.84), lerp(knee[0], zc, 0.84) - 0.12 * u]], [0.045 * u, 0.028 * u], 'Chrome', S, 7);
    // the foot: a block with two toes ahead and a heel
    const toe = (xo, turnBy, z0, z1, w) => { const c = Math.cos(turnBy), s = Math.sin(turnBy), P = (across, z) => [x + (xo + across * c + z * s) * u, zc + (z * c - across * s) * u], o = (e) => [P(-w, z0), P(w, z0), P(w * e, z1), P(-w * e, z1)], A = o(0.75), B = o(0.5); k.claim(k.M.solid([A.map(([q, z]) => [q, 0, z]), B.map(([q, z], i) => [q, (i < 2 ? 0.24 : 0.09) * u, z]), ...A.map((_, i) => { const j = (i + 1) % 4, top = (i2) => [B[i2][0], (i2 < 2 ? 0.24 : 0.09) * u, B[i2][1]]; return [[A[i][0], 0, A[i][1]], [A[j][0], 0, A[j][1]], top(j), top(i)]; })], 'Paint2', {}), F); };
    toe(0.09, 0.28, -0.08, 0.66, 0.11); toe(-0.09, -0.28, -0.08, 0.66, 0.11); toe(0, 0, 0.05, -0.46, 0.13); k.box([x, 0.18 * u, zc], [0.4 * u, 0.3 * u, 0.4 * u], 'Paint', F, { chamfer: 0.06 * u });
  }
  // ---- hips and the ring the cab turns on
  k.tube([[-xl + 0.1 * u, yh, 0], [xl - 0.1 * u, yh, 0]], 0.2 * u, 'Mechanical', hull, 14); k.box([0, yh + 0.02 * u, -0.02 * u], [0.9 * u, 0.5 * u, 0.86 * u], 'Paint2', hull, { chamfer: 0.12 * u }); const yt = yh + 0.4 * u; k.tube([[0, yh + 0.2 * u, 0], [0, yt + 0.02, 0]], 0.42 * u, 'Mechanical', hull, 18);
  const T = k.node('Turret', hull, [0, yt, 0], { part: 'turret', joint: { axis: Y, min: -2.6, max: 2.6 }, cycle: [0, 0.35, 0.35, 0, -0.35, -0.35, -0.35, 0] }), on = onto(k, T), e = d.length / 2, wc = Math.min(0.78 * u, half - 0.62 * u), top = H - 0.34 * u, y = (t) => lerp(yt, top, t), sec = (z, [x1, y1, x2, y2, x3, y3, x4, y4]) => ({ z: z * e, p: [[0, y(y1)], [x1 * wc, y(y1)], [x2 * wc, y(y2)], [x3 * wc, y(y3)], [x4 * wc, y(y4)], [0, y(y4)]] });
  // ---- the cab: a chin, a slit of glass, a sloping roof, the engine behind
  const C = [sec(0.99, [0.36, 0.2, 0.46, 0.3, 0.46, 0.42, 0.4, 0.48]), sec(0.72, [0.62, 0.06, 0.86, 0.26, 0.84, 0.52, 0.72, 0.62]), sec(0.42, [0.74, 0, 1, 0.24, 0.96, 0.62, 0.74, 0.96]), sec(-0.2, [0.76, 0, 1, 0.24, 0.98, 0.66, 0.74, 1]), sec(-0.52, [0.72, 0.03, 0.94, 0.26, 0.92, 0.62, 0.68, 0.9])]; body(k, C, (i, j) => (i === 1 && j >= 3 ? 'GlassDark' : j < 2 && i < 2 ? 'Paint2' : 'Paint'), { part: T, crease: 18 });
  if (lod.detail) { const p = (i, j, m) => [m * C[i].p[j][0], C[i].p[j][1], C[i].z]; for (const m of [1, -1]) { for (const j of [3, 4]) on.tube([p(1, j, m), p(2, j, m)], 0.028 * u, 'Paint', T, 5); on.tube([p(1, 3, m), p(1, 4, m)], 0.028 * u, 'Paint', T, 5); } on.tube([p(1, 5, 1), p(2, 5, 1)], 0.024 * u, 'Paint', T, 5); }
  on.box([0, y(0.46), -0.72 * e], [1.36 * wc, (top - yt) * 0.66, 0.46 * e], 'Paint2', T, { chamfer: 0.1 * u }); if (lod.detail) { for (const q of fine ? spread(0.24, 0.68, 6) : [0.46]) on.box([0, y(q), -0.955 * e], [1.0 * wc, (fine ? 0.045 : 0.4) * u, 0.05], 'Trim', T); for (const m of [1, -1]) on.tube([[m * 0.42 * wc, y(0.74), -0.76 * e], [m * 0.44 * wc, y(1.05), -0.8 * e], [m * 0.46 * wc, y(1.16), -0.92 * e]], 0.075 * u, 'Mechanical', T, 10); }
  hatch(k, 'Hatch', T, [0, top - 0.012, -0.0], 0.3 * u); if (lod.detail) { on.tube([[-0.5 * wc, top - 0.05, -0.3 * e], [-0.52 * wc, H, -0.42 * e]], [0.016, 0.006], 'Trim', T, 5); const R = k.node('Sensor', T, [0.5 * wc, top + 0.1 * u, -0.2 * e], { part: 'radar', spin: { axis: Y }, run: 1.8 }); k.tube([[0.5 * wc, top - 0.04, -0.2 * e], [0.5 * wc, top + 0.12 * u, -0.2 * e]], 0.04 * u, 'Mechanical', T, 7); k.box([0.5 * wc, top + 0.2 * u, -0.2 * e], [0.34 * u, 0.17 * u, 0.09 * u], 'Trim', R, { chamfer: 0.03 }); }
  // ---- a gun each side, on a shoulder that tips
  const shot = { L: [0, 0, 1, 0, 0, 0, 1, 0], R: [0, 0, 0, 1, 0, 1, 0, 0] }; for (const [m, id] of SIDES) {
    const x = m * (half - 0.25 * u), yg = y(0.44), z = 0.02 * e, tip = Math.min(0.96 * e, z + 1.5 * u); k.tube([[m * wc * 0.9, yg, z], [x, yg, z]], 0.14 * u, 'Mechanical', T, 12); const G = k.node(`Gun_${id}`, T, [x, yg, z], { part: 'gun', joint: { axis: X, min: -0.5, max: 0.5 }, cycle: [0, -0.18, -0.18, 0.1, 0.1, -0.12, -0.12, 0] }), B = k.node(`Barrel_${id}`, G, [x, yg, z + 0.4 * u], { part: 'barrel', joint: { axis: Z, slide: true, min: -0.24 * u, max: 0 }, cycle: shot[id].map((v) => (v ? -0.22 * u : 0)) });
    k.box([x, yg, z - 0.02 * e], [0.44 * u, 0.5 * u, 0.96 * u], 'Paint', G, { chamfer: 0.09 * u }); if (lod.detail) { k.box([x + m * 0.2 * u, yg, z - 0.02 * e], [0.09 * u, 0.3 * u, 0.66 * u], 'Paint2', G); k.box([x, yg - 0.31 * u, z - 0.12 * u], [0.28 * u, 0.2 * u, 0.42 * u], 'Trim', G); }
    for (const o of [0.09, -0.09]) { const q = (s) => [x, yg + o * u, lerp(z + 0.42 * u, tip, s)]; k.tube([q(-0.1), q(0.7), q(0.71), q(0.97)], [0.045, 0.04, 0.062, 0.062].map((v) => v * u), 'Mechanical', B, 9); k.tube([q(0.95), q(1)], 0.034 * u, 'Underbody', B, 8); } lamp(on, [m * wc * 0.62, y(0.2), 0.76 * e], 0.075 * u, 1, `Headlight_${id}`, 'LightHead', 'Trim'); lamp(on, [m * wc * 0.52, y(0.16), -0.94 * e], 0.05 * u, -1, `Taillight_${id}`, 'LightTail', 'Trim');
  }
  k.mass = Math.round(26 * d.length * d.width * d.height / 5) * 50; return 0;
}
