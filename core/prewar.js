/**
 * Cars of the 1920s and 1930s: a narrow hood behind an upright radiator, the wheels out beside it under fenders of their own, a running board between them.
 * `fender` picks the kind: 'blade' (1920s, a thin curved sheet) or 'full' (1930s, a rounded shell that reaches down round the wheel). `own.prow` and `own.stern`
 * say how much of the width is left at the nose and at the tail (body.js). Each function takes the toolbox `k` of extras.js.
 */
import { add, sub, mul, norm, lerp, dot, cross } from './mesh.js';
import { tube } from './parts.js'; import { columnAt } from './hood.js'; import { track } from './vintage.js';

const flip = (p, m) => [p[0] * m, p[1], p[2]], SIDES = [[1, 'L'], [-1, 'R']], D = Math.PI / 180;
const board = (d) => Math.min(d.stepY ?? d.clearance - 0.1, d.clearance); // top of the running board
const around = (d) => d.wheelRadius + d.archGap + (d.fender === 'full' ? 0.045 : 0.03);
/** The outline of a fender from the side, front to back, as [z, y]. */
function outline(d, zc, front) {
  const R = d.wheelRadius, Q = around(d), y = board(d) + 0.012, H = R + Q - y, full = d.fender === 'full', on = (a, q = 1) => [zc + Math.cos(a * D) * Q * q, R + Math.sin(a * D) * Q * (a > 0 && a < 180 ? 1 : 1)];
  if (front) return [...(full ? [on(-14, 1.05), on(12, 1.1), on(38, 1.08), on(64, 1.03), on(90)] : [on(24), on(46), on(68), on(90)]), ...(full ? [[0.5, 0.95], [1.0, 0.66], [1.45, 0.31], [1.85, 0.08], [2.15, 0]] : [[0.5, 0.9], [0.95, 0.56], [1.35, 0.22], [1.7, 0.05], [2.0, 0]]).map(([z, h]) => [zc - z * Q, y + H * h])];
  const low = Math.asin(Math.max(-0.9, Math.min(0.5, (y - R) / Q))) / D, end = full ? 200 : 158; return [0, 0.16, 0.32, 0.5, 0.68, 0.84, 1].map((t) => { const a = lerp(low, end, t); return on(a, full && a > 100 ? 1 + 0.12 * Math.min(1, (a - 100) / 70) : 1); });
}
/** A smooth line through all the points. */
function through(P, n) {
  const at = (i) => P[Math.max(0, Math.min(P.length - 1, i))]; return Array.from({ length: n + 1 }, (_, k) => { const u = (k / n) * (P.length - 1), i = Math.min(P.length - 2, Math.floor(u)), t = u - i, [a, b, c, e] = [-1, 0, 1, 2].map((o) => at(i + o)); return [0, 1].map((q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - e[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + e[q]) * t ** 3)); });
}
export const reach = (k) => track(k.S, k.X, k.d) + (k.d.fender === 'full' ? 0.055 : 0.03);
/** Height of the front fender's back above z. */
const crest = (d, zc, z) => { const P = through(outline(d, zc, true), 40); let best = 0; for (let i = 0; i + 1 < P.length; i++) if ((P[i][0] - z) * (P[i + 1][0] - z) <= 0) best = Math.max(best, P[i][1], P[i + 1][1]); return best; };

export function fenders(k) {
  const { M, S, X, Z, d, lod, node, claim } = k, full = d.fender === 'full', fine = lod.detail > 1, xo = reach(k), T = 0.016;
  const beside = (z) => { let x = Infinity; for (const c of S.band.slice(X.noseEnd, X.tailEnd + 1)) if (Math.abs(c[2][2] - z) < 0.26) x = Math.min(x, c[1][0], c[3][0]); return Math.max(0.12, Math.min(x === Infinity ? 0.3 : x, xo - 0.17) - 0.05); };
  // across: [share of the width, height over the outline], from the body out and round the edge
  const across = full ? (fine ? [[0, -0.03], [0.42, 0.02], [0.78, 0], [0.96, -0.06], [1, -0.15]] : [[0, -0.03], [0.5, 0.02], [0.88, -0.025], [1, -0.14]]) : fine ? [[0, 0], [0.5, 0.022], [0.9, 0], [1, -0.055]] : [[0, 0], [0.6, 0.018], [1, -0.045]];
  for (const [ax, zc] of d.cab && !k.bedBetween ? [['F', Z.F]] : [['F', Z.F], ['R', Z.R]]) {
    const P = through(outline(d, zc, ax === 'F'), [5, 7, 12][lod.detail]), bed = ax === 'R' && d.cab ? k.bedBetween : null;
    for (const [m, s] of SIDES) {
      const rings = P.map(([z, y], i) => {
        const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), nz = (b[1] - a[1]) / l, ny = -(b[0] - a[0]) / l, x0 = bed ?? beside(z), w = xo - x0, u = i / (P.length - 1);
        const flat = ax === 'F' ? Math.min(1, (1 - u) * 5 + 0.1) : Math.min(1, u * 5 + 0.25), put = (x, h) => flip([x, y + ny * h * flat, z + nz * h * flat], m);
        return [...across.map(([t, h]) => put(x0 + w * t, h)), ...across.map(([t, h], q) => put(x0 + w * t - (q > across.length / 2 ? T : 0), h - (q === across.length - 1 ? 0 : T))).reverse()];
      });
      claim(shell(M, rings, across.length, 48), node(`Fender_${ax}${s}`, 'Body', [0, 0, 0], { part: 'fender' }));
    }
  }
  // ---- running boards, and the apron that closes the gap between them and the body
  const Q = around(d), y = board(d), z0 = Z.F - (full ? 2.0 : 1.86) * Q, z1 = d.cab && !k.bedBetween ? Math.min(...S.band[X.C].map((p) => p[2])) - 0.02 : Z.R + Q * 0.94; if (z0 - z1 < 0.2) return;
  const inner = Math.min(k.bedBetween ?? 9, ...S.band.slice(X.doorF, X.C + 1).map((c) => c[0][0])) - 0.05, w = xo - 0.012 - inner;
  for (const [m, s] of SIDES) {
    const part = node(`Step_${s}`, 'Body', [0, 0, 0], { part: 'step' }), mid = (z0 + z1) / 2, L = z0 - z1;
    claim(M.box([m * (inner + w / 2), y - 0.017, mid], [w, 0.034, L], 'Paint', {}, { chamfer: 0.01 }), part);
    if (d.clearance + 0.04 - y > 0.02) claim(M.box([m * (inner + 0.02), (y + d.clearance + 0.04) / 2, mid], [0.02, d.clearance + 0.04 - y, L], 'Paint', {}), part);
    if (fine) { claim(M.box([m * (xo - 0.012 - w * 0.36), y + 0.003, mid], [w * 0.62, 0.008, L - 0.08], 'Rubber', {}), part); claim(M.box([m * (xo - 0.01), y - 0.014, mid], [0.012, 0.03, L], d.trim, {}), part); }
  }
}
/** A closed sheet: every ring holds n points of its outside and then the same n of its inside, backwards. */
function shell(M, rings, n, deg) {
  const ids = rings.map((r) => r.map((p) => M.loose(p))), N = 2 * n, fs = []; let vol = 0;
  for (let i = 0; i + 1 < ids.length; i++) for (let q = 0; q < N; q++) { const j = (q + 1) % N; fs.push(M.face([ids[i][q], ids[i][j], ids[i + 1][j], ids[i + 1][q]], q < n ? 'Paint' : 'Underbody', {})); }
  for (const [r, back] of [[ids[0], true], [ids.at(-1), false]]) for (let q = 0; q + 1 < n; q++) { const v = [r[q], r[q + 1], r[N - 2 - q], r[N - 1 - q]]; fs.push(M.face(back ? v.reverse() : v, 'Paint', {})); }
  const all = fs.filter(Boolean); for (const f of all) for (let i = 1; i + 1 < f.v.length; i++) vol += dot(M.p[f.v[0]], cross(M.p[f.v[i]], M.p[f.v[i + 1]]));
  if (vol < 0) all.forEach((f) => f.v.reverse()); M.shade(all, deg); return all;
}

/** Widest point of the nose near z. */
const flank = (S, X, z) => { let x = 0; for (const c of S.band.slice(0, X.A + 1)) for (const p of c.slice(2, 6)) if (Math.abs(p[2] - z) < 0.25) x = Math.max(x, p[0]); return x || 0.3; };
/** A headlamp: 1920s ones stand on a bar between the fenders, 1930s ones beside the grille, `lampOn: 'fender'` lets them grow out of the fender. car.js puts the mirror and the bulb in. */
export function lamp(k, m, part) {
  const { S, X, Z, d, lod, claim } = k, fine = lod.detail > 1, seg = [6, 9, 11][lod.detail], full = d.fender === 'full', grown = d.lampOn === 'fender', xo = reach(k), r = Math.min(d.lampSize ?? 0.105, (xo - flank(S, X, Z.nose - 0.1)) / 2 - 0.02);
  const z = grown ? Z.F + around(d) * 0.72 : Z.nose - (full ? 0.05 : 0.0), x = grown ? xo - r - 0.075 : Math.min(flank(S, X, z) + r + 0.05, xo - r), y = grown ? crest(d, Z.F, z) + r * 0.25 : Math.max(lerp(d.clearance, d.noseY, 0.66), crest(d, Z.F, Math.min(z, Z.F + around(d) * 0.9)) + r * 0.6), c = [m * x, y, z], at = (o, q = 0) => add(c, [0, q, o]), mat = d.lampPaint ? 'Paint' : d.trim, L = grown ? 2.1 : full ? 1.5 : 1;
  claim(tube(k, fine ? [at(-0.2 * L), at(-0.17 * L), at(-0.085 * L), at(0)] : lod.detail ? [at(-0.19 * L), at(-0.08 * L), at(-0.004)] : [at(-0.16 * L), at(-0.004)], fine ? [r * 0.12, r * 0.5, r * 0.88, r * 0.98] : lod.detail ? [r * 0.35, r * 0.9, r] : [r * 0.5, r], mat, seg, !fine), part);
  if (!grown) { const foot = Math.max(d.clearance, crest(d, Z.F, z - 0.06) - 0.04), low = y - r * 0.8; if (low - foot > 0.02) claim(tube(k, [[c[0], foot, z - 0.06], [c[0], low, z - 0.06]], [0.02, 0.026], mat, fine ? 8 : 4), part); }
  if (!full && m > 0 && lod.detail && !grown) { const b = y - r - 0.012, e = xo - 0.1, up = Math.max(b, crest(d, Z.F, z - 0.06)); claim(tube(k, [[-e, up, z - 0.06], [-x, b, z - 0.06], [0, b - 0.02, Z.nose + 0.03], [x, b, z - 0.06], [e, up, z - 0.06]], 0.013, d.trim, fine ? 6 : 4), 'Body'); }
  return { p: c, n: [0, 0, 1], r };
}
/** Small round tail lamps on the rear fenders. */
export function tailLamp(k, m, part) {
  const { Z, d, lod, claim } = k, P = through(outline(d, Z.R, false), 40), Q = around(d), i = P.findIndex(([z, y]) => z < Z.R - Q * 0.7 && y < d.wheelRadius + Q * 0.72), [z, y] = P[i < 0 ? 40 : i], c = [m * (reach(k) - 0.12), y + 0.035, z - 0.05], at = (o) => add(c, [0, 0, o]), seg = lod.detail > 1 ? 8 : 5;
  claim(tube(k, [at(0.09), at(0)], [0.02, 0.042], d.trim, seg), part); claim(tube(k, [at(0.002), at(-0.014)], [0.035, 0.026], 'LightTail', seg), part);
}
/** Bumpers that stand clear of the car on springs: one bar with two guards, or two thin ones. The number plate goes with them. */
export function bumper(k, part, dir) {
  const { M, S, Z, d, lod, claim } = k, front = dir > 0, half = reach(k) - 0.02, zc = front ? Z.F : Z.R, z = front ? Math.max(Z.nose, zc + around(d) * (d.fender === 'full' ? 1.12 : 1)) + 0.08 : Math.min(Z.tail, zc - around(d) * (d.fender === 'full' ? 1.12 : 1)) - 0.08, y = Math.min(board(d) + 0.09, d.clearance + 0.06), mat = d.bumper === 'steel' ? 'Trim' : d.bumperPaint ? 'Paint' : 'Chrome', fine = lod.detail > 1;
  const plate = (p) => fine && claim(M.box(p, [0.4, 0.1, 0.012], 'Plate', {}), part);
  if (d.bumper === 'none') { if (front) plate([0, S.bandAt(0, 1).p[1] + 0.02, S.bandAt(0, 1).p[2] + 0.035]); return; }
  const n = fine ? 6 : 4, path = Array.from({ length: n + 1 }, (_, i) => { const t = (i / n) * 2 - 1, a = Math.abs(t); return { p: [t * half * dir, 0, z + dir * (0.05 * (1 - t * t) - 0.05 * Math.max(0, (a - 0.72) / 0.28) ** 2)], n: norm([0.25 * t * a * dir, 0, dir]) }; });
  const bar = (at, h) => claim(M.sweep(path.map((q) => ({ p: [q.p[0], at, q.p[2]], n: q.n })), fine ? [[-0.012, -h], [0.004, -h], [0.012, -h * 0.4], [0.012, h * 0.4], [0.004, h], [-0.012, h]] : [[-0.012, -h], [0.012, -h], [0.012, h], [-0.012, h]], mat, {}, 34), part);
  if (d.bumper === 'bars') { bar(y + 0.05, 0.022); bar(y - 0.05, 0.022); } else bar(y, 0.045);
  if (!lod.detail) return; const x = Math.min(0.36, half * 0.5), back = front ? Math.min(Z.nose - 0.1, z - 0.1) : Math.max(Z.tail + 0.1, z + 0.1);
  for (const m of [1, -1]) { claim(M.box([m * x, y, (z + back) / 2], [0.035, 0.05, Math.abs(z - back) + 0.06], 'Trim', {}), part); claim(M.box([m * x, y + 0.012, z + dir * 0.052], [0.04, d.bumper === 'bars' ? 0.16 : 0.18, 0.035], mat, {}, { chamfer: 0.01 }), part); }
  if (front) plate([0, y + 0.0, z + 0.075]);
}
/** Upright slits down both sides of the hood. */
export function louvres(k) {
  const { M, S, X, d, lod, claim } = k, a = S.z.nose - 0.24, b = S.z.A + 0.16, n = Math.min(d.spare === 'fender' ? 6 : 12, Math.floor((a - b) / 0.055)); if (lod.detail < 2 || n < 2 || d.engineAt === 'rear') return;
  for (const m of [1, -1]) for (let i = 0; i < n; i++) {
    const z = lerp(a, b, (i + 0.5) / n), P = [3.1, 3.9].map((r) => S.bandAt(columnAt(S, X.noseEnd, X.doorF, r, z), r, m)), up = sub(P[1].p, P[0].p), y = norm(up), x = norm(cross(P[0].n, y)), zz = cross(x, y);
    const ends = P.map((q) => [[-0.018, -0.002], [0.016, -0.002], [0.012, 0.02]].map(([u, v]) => add(q.p, add(mul(x, u), mul(zz, v))))); claim(M.solid([ends[0], ends[1], ...[0, 1, 2].map((j) => [ends[0][j], ends[0][(j + 1) % 3], ends[1][(j + 1) % 3], ends[1][j]])], 'Paint', {}), 'Body');
  }
}
/** The ends of the frame, sticking out in front below the radiator, with the springs under them. */
export function frame(k) {
  const { M, S, Z, d, lod, claim } = k; if (!lod.detail) return; const y = d.clearance - 0.02, x = Math.min(0.34, flank(S, k.X, Z.F) - 0.02), R = d.wheelRadius, seg = lod.detail > 1 ? 6 : 4;
  for (const m of [1, -1]) { claim(tube(k, [[m * x, y + 0.02, Z.F - 0.55], [m * x, y + 0.02, Z.F], [m * x, y - 0.02, Math.max(Z.nose, Z.F + 0.32) + 0.03]], 0.032, 'Trim', seg), 'Body'); claim(tube(k, [[m * x, y - 0.02, Math.max(Z.nose, Z.F + 0.32)], [m * x, R + 0.05, Z.F], [m * x, y - 0.02, Z.F - 0.5]], 0.022, 'Trim', 4), 'Body'); }
  claim(tube(k, [[-track(S, k.X, d) + d.tyreWidth, R, Z.F], [-0.3, R - 0.05, Z.F], [0.3, R - 0.05, Z.F], [track(S, k.X, d) - d.tyreWidth, R, Z.F]], 0.028, 'Trim', seg), 'Body');
  claim(tube(k, [[-track(S, k.X, d) + d.tyreWidth, R, Z.R], [track(S, k.X, d) - d.tyreWidth, R, Z.R]], 0.045, 'Underbody', seg), 'Body');
}
/** Spare wheels standing in the front fenders, one on each side. */
export function sideMounts(k, wheel) {
  const { M, S, X, Z, d, node } = k, z = Z.F - around(d) * 1.32, R = d.wheelRadius, y = Math.max(board(d) + R + 0.02, crest(d, Z.F, z) + R * 0.62), x = Math.max(flank(S, X, z), S.bandAt(X.A, 4).p[0]) + d.tyreWidth / 2 + 0.015;
  for (const [m, s] of SIDES) wheel([m * x, y, z], m, node(`Spare_${s}`, 'Body', [m * x, y, z], { part: 'spare' }));
}
/** The hub, drum, rim and spokes of a wheel you can look through. `L` lays a lathe round the hub (see car.js). */
export function spokes(k, { hub, m, part, r, w, look, L, fix }) {
  const { M, lod, claim } = k, wood = look === 'artillery', mat = wood ? 'Wood' : 'Frame', at = (x, a, q) => add(hub, [m * x, Math.cos(a) * q, Math.sin(a) * q]), spare = /^Spare/.test(part), fine = lod.detail > 1 && !spare;
  fix(L([[w - 0.012, r], [w - 0.02, r * 0.91], ...(/^Spare_/.test(part) ? [] : [[-w + 0.012, r * 0.93]])], wood ? 'Trim' : 'Frame', 40));
  fix(L([[-w * 0.3, r * 0.5], [-w * 0.3, 0]], 'Trim', 0)); if (fine) claim(tube(k, [-w * 1.05, -w * 0.3].map((x) => add(hub, [m * x, 0, 0])), r * 0.5, 'Trim', 9), part);
  claim(tube(k, (fine ? [-w * 0.3, w * 0.7, w * 0.95] : [-w * 0.3, w * 0.9]).map((x) => add(hub, [m * x, 0, 0])), fine ? [r * 0.21, r * 0.18, r * 0.1] : [r * 0.21, r * 0.14], wood ? 'Trim' : 'Chrome', fine ? 8 : 5), part);
  const n = wood ? (lod.detail > 1 ? 12 : 8) : fine ? 20 : lod.detail > 1 ? 12 : spare ? 6 : 10; for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, b = wood ? a : a + (i % 2 ? 1 : -1) * Math.min(0.3, 1.8 / n), A = at(wood ? 0 : i % 4 < 2 ? w * 0.4 : -w * 0.2, a, r * 0.15), B = at(wood ? 0 : w * 0.1, b, r * 0.93);
    if (wood) { const u = norm(sub(B, A)), t = cross([1, 0, 0], u), wide = (q, s) => [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([c, e]) => add(q, add(mul(t, c * s * r), [e * 0.017, 0, 0]))), p = wide(A, 0.042), q = wide(B, 0.056); claim(M.solid(p.map((_, j) => [p[j], p[(j + 1) % 4], q[(j + 1) % 4], q[j]]), mat, {}), part); } else claim(tube(k, [A, B], 0.0065, mat, 3, false), part);
  }
}
/** The folded roof of an open car, lying behind the seats, or its hoops. */
export function folded(k) {
  const { S, d, lod, claim } = k; if (d.foldedTop === false || !lod.detail) return; const h = S.house.at(-1)[0], x = h[0] - 0.02, y = h[1], z = h[2] - 0.02, fine = lod.detail > 1, bow = [[-x, y + 0.03, z + 0.2], [-x * 0.98, y + 0.06, z - 0.04], [-x * 0.5, y + 0.08, z - 0.12], [0, y + 0.085, z - 0.14], [x * 0.5, y + 0.08, z - 0.12], [x * 0.98, y + 0.06, z - 0.04], [x, y + 0.03, z + 0.2]];
  claim(tube(k, bow, [0.045, 0.07, 0.085, 0.09, 0.085, 0.07, 0.045], 'Canvas', fine ? 9 : 5), 'Body');
}
