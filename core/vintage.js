/**
 * What cars had before the body swallowed everything: rounded fenders standing free over the wheels, running boards between them,
 * headlamps on pods, a winch between the frame ends. Each takes the toolbox `k` of extras.js.
 */
import { add, sub, mul, dot, cross, norm, lerp } from './mesh.js';
import { tube } from './parts.js'; import { curve } from './body.js'; import { columnAt } from './hood.js';

const flip = (p, m) => [p[0] * m, p[1], p[2]];
/** How far out the wheels stand, the same in front and at the back: just clear of the narrow body between them. */
export const track = (S, X, d) => { let x = d.fender ? 0.2 : 0.4; for (const c of S.band.slice(0, X.A)) for (const p of c) if (Math.hypot(p[2] - S.z.F, p[1] - d.wheelRadius) < d.wheelRadius + 0.03) x = Math.max(x, p[0]); return d.fender ? Math.max(x + d.tyreWidth + 0.16, d.width / 2 + 0.025) - d.wheelInset : x + d.tyreWidth + 0.03 - d.wheelInset; };
/** A box with sides stands between the back wheels; everything else is a wide deck above them. */
export const between = (d) => /planks|canvas|express/.test(d.load ?? '');
export const bedWidth = (S, X, d) => (between(d) ? Math.max(0.9, 2 * (track(S, X, d) - d.tyreWidth - 0.05)) : 2 * track(S, X, d) + 0.04);
export const bedY = (d) => (between(d) ? d.loadY : Math.max(d.loadY, d.wheelRadius * 2 + 0.2));

/** A closed skin through rings of points. Its own volume tells which way is out. `mat(k)` names the material between point k and k + 1. */
export function loft(M, rings, mat, smooth) {
  const ids = rings.map((r) => r.map((p) => M.loose(p))), n = ids[0].length, fs = [];
  for (let i = 0; i + 1 < ids.length; i++) for (let k = 0; k < n; k++) { const j = (k + 1) % n; fs.push(M.face([ids[i][k], ids[i][j], ids[i + 1][j], ids[i + 1][k]], mat(k), {})); }
  fs.push(M.face([...ids[0]].reverse(), mat(0), {}), M.face([...ids.at(-1)], mat(0), {}));
  const all = fs.filter(Boolean); let vol = 0; for (const f of all) for (let i = 1; i + 1 < f.v.length; i++) vol += dot(M.p[f.v[0]], cross(M.p[f.v[i]], M.p[f.v[i + 1]]));
  if (vol < 0) all.forEach((f) => f.v.reverse()); M.shade(all, smooth); return all;
}

/** The front fender seen from the side, as height by distance from the hub: a shelf over the wheel that sweeps down behind it into the running board. */
const shelf = (d) => { const R = d.wheelRadius, T = R * 2 + d.archGap + 0.08, y = Math.min(d.clearance, T - 0.3), h = T - y; return curve([[R * 1.2, T - 0.13], [R * 1.12, T - 0.085], [R * 0.6, T - 0.025], [0, T], [-R * 0.45, T - h * 0.1], [-R * 0.95, T - h * 0.42], [-R * 1.3, T - h * 0.74], [-R * 1.6, y + 0.05], [-R * 1.8, y + 0.034]]); };
/** The line a fender follows, front to back, as [z, y]. The back one is a plain arch. */
function sweepLine(d, lod, zc, front) {
  const R = d.wheelRadius, n = [5, 7, 12][lod.detail];
  if (front) { const y = shelf(d); return Array.from({ length: n + 1 }, (_, i) => { const u = R * lerp(1.2, -1.8, i / n); return [zc + u, y(u)]; }); }
  const Q = R + d.archGap + 0.02, a0 = Math.asin(Math.max(-0.4, Math.min(0.6, (d.clearance - R) / Q)));
  return Array.from({ length: n + 1 }, (_, i) => { const a = lerp(a0, Math.PI + 0.12, i / n); return [zc + Math.cos(a) * Q, R + Math.sin(a) * Q]; });
}
export function fenders(k) {
  const { M, S, X, Z, d, lod, node, claim } = k, xo = track(S, X, d, lod) + 0.035, bed = between(d) ? bedWidth(S, X, d) / 2 - 0.02 : null, fine = lod.detail > 1;
  const body = (z) => { let x = Infinity; for (const c of S.band.slice(X.noseEnd, X.tailEnd + 1)) if (Math.abs(c[2][2] - z) < 0.3) x = Math.min(x, c[1][0], c[3][0]); return Math.min(x, xo - 0.12) - 0.04; };
  let foot = 0;
  for (const [ax, zc] of d.load && !bed ? [['F', Z.F]] : [['F', Z.F], ['R', Z.R]]) { // a wide deck covers the back wheels by itself
    const P = sweepLine(d, lod, zc, ax === 'F'); if (ax === 'F') foot = P.at(-1)[0];
    for (const [m, s] of [[1, 'L'], [-1, 'R']]) {
      const rings = P.map(([z, y], i) => {
        const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), nz = (b[1] - a[1]) / l, ny = -(b[0] - a[0]) / l, x0 = ax === 'R' && bed ? bed : body(z), w = xo - x0;
        const prof = fine ? [[x0, 0], [x0 + w * 0.5, 0.02], [xo - 0.075, 0.008], [xo - 0.022, -0.022], [xo, -0.085], [xo - 0.016, -0.085], [xo - 0.04, -0.035], [x0, -0.025]] : [[x0, 0], [x0 + w * 0.6, 0.015], [xo - 0.03, -0.012], [xo, -0.08], [xo - 0.03, -0.05], [x0, -0.025]];
        const flat = ax === 'F' ? Math.min(1, 0.12 + (z - foot) / (d.wheelRadius * 0.7)) : 1; // the rolled edge fades out into the running board
        return prof.map(([x, h]) => flip([x, y + ny * h * flat, z + nz * h * flat], m));
      });
      const top = fine ? 5 : 3; claim(loft(M, rings, (q) => (q < top ? 'Paint' : 'Underbody'), 46), node(`Fender_${ax}${s}`, 'Body', [0, 0, 0], { part: 'fender' }));
    }
  }
  // running boards, from the front fender's foot to the back one
  const Q = d.wheelRadius + d.archGap, z0 = foot + 0.12, z1 = d.load && !bed ? Math.min(...S.band[X.C].map((p) => p[2])) - 0.02 : Z.R + Q * 0.98, y = d.clearance + 0.012; if (z0 - z1 < 0.25) return;
  const x0 = Math.min(bed ?? 9, ...S.band.slice(X.A, X.C + 1).map((c) => c[0][0] - 0.06));
  for (const [m, s] of [[1, 'L'], [-1, 'R']]) {
    const part = node(`Step_${s}`, 'Body', [0, 0, 0], { part: 'step' }), mid = [m * (x0 + xo - 0.01) / 2, y, (z0 + z1) / 2], w = xo - 0.01 - x0;
    claim(M.box(mid, [w, 0.05, z0 - z1], 'Paint', {}, { chamfer: 0.012 }), part);
    if (fine) for (let i = 0; i < 3; i++) claim(M.box([m * lerp(x0 + w * 0.42, xo - 0.05, i / 2), y + 0.028, mid[2]], [0.018, 0.01, z0 - z1 - 0.12], 'Rubber', {}), part);
  }
}

/** Where a headlamp on a pod goes: on the inner slope of the fender if there is one, otherwise beside the nose. Returns the centre of its lens and its radius. */
function podAt(k, m) {
  const { S, X, Z, d, lod } = k; let r = podSize(d);
  if (d.wings !== 'round') { const q = S.bandAt(3.4, 3.6, m).p; return { c: [q[0], q[1], q[2] + 0.09], r }; }
  const z = Math.min(Z.nose - 0.04, Z.F + d.wheelRadius * 1.02); let nose = 0; // beside the grille, on the front of the fender
  for (const c of S.band.slice(0, X.A)) for (const p of c.slice(3, 6)) if (p[2] > z - 0.2) nose = Math.max(nose, p[0]);
  r = Math.max(0.055, Math.min(r, (track(S, X, d) + 0.035 - nose - 0.03) / 2)); // a wide nose leaves less room
  return { c: [m * (nose + r + 0.035), shelf(d)(z - 0.07 - Z.F) + r + 0.045, z], r };
}
const podSize = (d) => Math.min(0.115, Math.max(d.wings === 'round' ? 0.112 : 0.075, (d.lampTop - d.lampBottom) * 0.5));
export function pod(k, m, part) {
  const { c, r } = podAt(k, m), { lod, d, claim } = k, seg = [6, 8, 14][lod.detail], z = (o) => add(c, [0, 0, o]);
  const fine = lod.detail > 1; // close up the front stays open: car.js puts a mirror in there
  claim(tube(k, fine ? [z(-0.205), z(-0.2), z(-0.165), z(-0.09), z(0)] : lod.detail ? [z(-0.2), z(-0.17), z(-0.09), z(-0.005)] : [z(-0.17), z(-0.005)], fine ? [0.002, r * 0.32, r * 0.66, r * 0.92, r * 0.97] : lod.detail ? [r * 0.3, r * 0.62, r * 0.93, r] : [r * 0.5, r], 'Paint', seg, !fine), part);
  if (d.wings === 'round') claim(tube(k, [add(c, [0, -r - 0.1, -0.07]), add(c, [0, -r * 0.7, -0.07])], [0.05, 0.03], 'Paint', lod.detail ? 6 : 4), part);
  if (d.wings === 'round' && fine) { // an amber lamp on a stalk, further out
    const { S, X, Z } = k, x = m * (track(S, X, d) - 0.045), z0 = c[2] - 0.12, y = shelf(d)(z0 - Z.F), at = (o) => [x, y + 0.085, z0 + o], s2 = 8;
    claim(tube(k, [[x, y - 0.01, z0], [x, y + 0.05, z0]], 0.012, 'Trim', 4, false), part); claim(tube(k, [at(-0.035), at(0.012)], [0.03, 0.05], 'Trim', s2), part); claim(tube(k, [at(0.01), at(0.026), at(0.036)], [0.046, 0.04, 0.02], 'LightIndicator', s2), part);
  }
  return { p: c, n: [0, 0, 1], r };
}
/** A round mirror on a long arm that starts at the door's hinge. */
export function armMirror(k, m, foot, part) {
  const { lod, claim } = k, fine = lod.detail > 1, c = add(foot, [m * 0.17, 0.2, 0.07]), at = (o) => add(c, [0, 0, o]), seg = fine ? 10 : 6;
  claim(tube(k, [foot, add(foot, [m * 0.05, 0.02, 0.03]), add(c, [0, 0, 0.02])], 0.009, 'Trim', 4), part);
  claim(tube(k, [at(0.035), at(0.02), at(-0.012)], [0.03, 0.078, 0.086], 'Trim', seg), part); claim(tube(k, [at(-0.011), at(-0.014)], 0.076, 'Chrome', seg), part);
}
/** A round lamp in a painted collar that grows out of the corner of the fender, its top level with the fender's. Returns the lens for car.js. */
export function hooded(k, m, part) {
  const { S, d, lod, claim } = k, seg = [6, 10, 16][lod.detail], r = Math.min(0.11, Math.max(0.07, (d.noseY - d.bumperTop) * 0.3)), R = r * 1.26, q = S.bandAt(3.5, 5, m).p, y = q[1] + d.shoulderH * 0.5 - R, x = Math.min(Math.abs(q[0]), S.band[4 + 1][4][0] - R * 0.8) * m;
  let inner = 3.5; while (inner > 0.5 && Math.abs(S.bandAt(inner, 4).p[0]) > Math.abs(x) - r * 0.8) inner -= 0.1; // a pointed nose must not swallow the lamp's inner half
  const face = Math.max(S.bandAt(3.5, 4, m).p[2], S.bandAt(inner, 4, m).p[2] - 0.035), at = (o) => [x, y, face + o], fine = lod.detail > 1;
  claim(tube(k, fine ? [at(-0.24), at(-0.08), at(0.02), at(0.045), at(0.05)] : [at(-0.2), at(0.05)], fine ? [R * 0.8, R, R, R * 0.95, r * 0.98] : [R * 0.85, R], 'Paint', seg, !fine), part); return { p: at(fine ? 0.042 : 0.052), n: [0, 0, 1], r };
}
/** Three broad painted slats and a post over a dark opening. */
export function slats(k) {
  const { M, S, lod, claim } = k; if (lod.detail < 2) return;
  const at = (c, r) => S.bandAt(Math.abs(c), r, c < 0 ? -1 : 1).p, h = (at(0, 4)[1] - at(0, 3)[1]) / 3;
  for (let i = 0; i < 3; i++) claim(M.sweep([-1.93, -1, 0, 1, 1.93].map((c) => ({ p: add(at(c, 3 + (i + 0.5) / 3), [0, 0, -0.012]), n: [0, 0, 1] })), [[-0.012, -h * 0.2], [0.03, -h * 0.3], [0.036, -h * 0.1], [0.006, h * 0.27]], 'Paint', {}, 0), 'Grille');
  claim(M.sweep([-1.7, 0, 1.7].map((c) => ({ p: at(c, 2.45), n: [0, 0, 1] })), [[-0.006, -0.016], [0.014, -0.01], [0.014, 0.01], [-0.006, 0.016]], 'Paint', {}, 0), 'Body'); // the pressed rib underneath
  const a = at(0, 3), b = at(0, 4); claim(M.box(add(lerp3(a, b), [0, 0, -0.02]), [0.07, b[1] - a[1], 0.02], 'Paint', {}), 'Grille');
}
const lerp3 = (a, b) => mul(add(a, b), 0.5);
/** The rain gutter round the edge of the roof, and the strip along the top of the fenders. */
export function mouldings(k) {
  const { M, S, X, d, claim } = k;
  if (d.gutter && d.top === 'hard') {
    const nF = S.nF, lip = d.gutterLip ?? 1, side = S.house.map((h, j) => ({ p: mul(add(h[3], h[4]), 0.5), n: norm([1, 0, j ? 0 : 0.8]), s: 1 })).filter((_, j, a) => j === 0 || j === a.length - 1 || j % 2 === 0), front = Array.from({ length: nF }, (_, i) => ({ p: add(S.roof[i][0], [0, -0.004, 0]), n: [0, 0, 1], s: lip }));
    side[0].s = (1 + lip) / 2; const half = [...front, ...side], other = half.slice(1).reverse().map(({ p, n, s }) => ({ p: flip(p, -1), n: flip(n, -1), s }));
    claim(M.sweep([...other, ...half], [[-0.014, -0.01], [0.022, -0.012], [0.024, 0.002], [-0.014, 0.012]], d.gutter, {}, 30), 'Body');
  }
  if (d.fenderTrim) for (const m of [1, -1]) for (const [a, b] of [[4.6, X.A], [X.C, X.tailEnd + 0.8]]) {
    const n = Math.max(3, Math.ceil((b - a) / 2)), path = Array.from({ length: n + 1 }, (_, i) => { const q = S.bandAt(lerp(a, b, i / n), 5.72, m); return { p: q.p, n: norm([q.n[0], 0.3, q.n[2]]) }; });
    claim(M.sweep(path, [[-0.006, -0.009], [0.011, 0], [-0.006, 0.009]], 'Trim', {}, 0), 'Body');
  }
}
/** Small things that make it a truck of its time: a lamp on each side of the cowl, the radiator's cap on the nose. */
export function trinkets(k) {
  const { S, X, d, lod, claim } = k; if (lod.detail < 2) return;
  for (const m of [1, -1]) { const q = S.bandAt(columnAt(S, X.noseEnd, X.B, 4.9, S.band[X.doorF][5][2] + 0.1), 4.9, m), at = (o, f) => add(q.p, [m * o, 0, f]); claim(tube(k, [at(0, -0.02), at(0.035, 0.0)], 0.012, 'Trim', 4, false), 'Body'); claim(tube(k, [at(0.04, -0.035), at(0.04, 0.02)], [0.016, 0.036], 'Chrome', 7), 'Body'); claim(tube(k, [at(0.04, 0.019), at(0.04, 0.03)], [0.031, 0.02], 'LightHead', 7), 'Body'); }
  if (d.scoop !== 'none' || d.blower !== 'none') return; const n = S.band[0][6]; claim(tube(k, [add(n, [0, -0.02, 0.012]), add(n, [0, 0.022, 0.012]), add(n, [0, 0.034, 0.012])], [0.034, 0.036, 0.022], 'Trim', 6), 'Body');
}
/** What shows under a high nose: a live front axle on leaf springs. */
export function frontAxle(k) {
  const { M, S, X, Z, d, lod, claim } = k, y = d.wheelRadius, w = track(S, X, d) - d.tyreWidth + 0.02, z = Z.F, top = Math.max(y + 0.06, S.floorY - 0.02); if (!lod.detail) return;
  claim(tube(k, [[-w, y, z], [w, y, z]], 0.045, 'Underbody', 6), 'Body'); claim(M.box([-0.14, y, z], [0.28, 0.28, 0.3], 'Underbody', {}, { chamfer: 0.08 }), 'Body');
  for (const m of [1, -1]) claim(tube(k, [[m * 0.36, top, z + 0.5], [m * 0.36, y + 0.06, z], [m * 0.36, top, z - 0.5]], 0.032, 'Trim', 4), 'Body');
}

/** A winch out in the open: a drum of rope between the frame ends, its gearbox beside it, and a bumper in two halves so the rope can run out between them. */
export function winch(k, part) {
  const { M, S, X, Z, d, lod, claim } = k, y = lerp(d.clearance, d.bumperTop, 0.5), z = Z.nose, half = track(S, X, d) - 0.03, gap = 0.17, fine = lod.detail > 1, seg = fine ? 12 : 7, box = (c, s, mat, o) => claim(M.box(c, s, mat, {}, o), part);
  for (const m of [1, -1]) {
    const w = half - gap, face = [[gap, 0.4], [half - 0.1, 0.4], [half - 0.03, 0.375], [half, 0.31], [half, 0.2]].map(([x, o]) => [m * x, y, z + o]), n = [[0, 0, 1], [0, 0, 1], [m * 0.45, 0, 0.9], [m * 0.9, 0, 0.45], [m, 0, 0]], pick = lod.detail ? [0, 1, 2, 3, 4] : [0, 2, 4];
    claim(M.sweep(pick.map((i) => ({ p: face[i], n: n[i] })), [[-0.03, -0.115], [-0.004, -0.115], [0, -0.1], [0, 0.1], [-0.012, 0.115], [-0.03, 0.115]], w > 0.2 ? 'Paint' : 'Trim', { bumper: true }, 38), part);
    box([m * 0.34, y + 0.01, z + 0.16], [0.07, 0.13, 0.44], 'Trim');
  }
  if (!lod.detail) return; const cy = y + 0.17, cz = z + 0.17, at = (x) => [x, cy, cz];
  for (const o of [0.12, -0.1]) box([0, y + 0.075, cz + o], [0.8, 0.035, 0.045], 'Trim');
  claim(tube(k, [at(-0.2), at(0.2)], 0.08, 'WoodPale', seg, false), part);
  for (const m of [1, -1]) claim(tube(k, [at(m * 0.2), at(m * 0.225)], 0.115, 'Trim', seg), part);
  box([0.31, cy + 0.005, cz], [0.15, 0.19, 0.2], 'Mechanical', { chamfer: 0.045 }); if (!fine) return;
  claim(tube(k, [at(0.38), at(0.45)], [0.05, 0.035], 'Mechanical', 8), part); box([-0.27, cy - 0.02, cz], [0.07, 0.13, 0.15], 'Trim', { chamfer: 0.02 });
  claim(tube(k, [[0.03, cy + 0.03, cz + 0.07], [0.02, y + 0.12, z + 0.4], [0, y + 0.02, z + 0.42]], 0.011, 'WoodPale', 4), part); // the rope's end and its hook
  claim(tube(k, [[0, y + 0.03, z + 0.42], [0, y - 0.03, z + 0.45], [0, y - 0.085, z + 0.425], [0, y - 0.07, z + 0.375], [0, y - 0.03, z + 0.375]], [0.012, 0.017, 0.018, 0.013, 0.006], 'LightTail', 4), part);
  // the chain, looped from one frame end over the hook to the other
  const n = 14, link = Array.from({ length: n + 1 }, (_, i) => { const u = i / n, half2 = Math.abs(2 * u - 1), sag = Math.sin(half2 * Math.PI) * 0.055; return [lerp(-0.33, 0.33, u), y + 0.1 - (1 - half2) * 0.1 - sag, z + 0.425]; });
  claim(tube(k, link, link.map((_, i) => (i % 2 ? 0.019 : 0.008)), 'Mechanical', 3), part);
}
