/**
 * Hulls and what every boat carries. y = 0 is the water, bow +Z, z = 0 in the middle; the keel lies `draught` below.
 * vessel(): one closed skin from a few long lines ("rows"), rail to keel, with the bulwark's inside and the decks in one piece with it.
 * Everything else here is a fitting: rails, portholes, screws, fenders. The boats themselves are in boats.js.
 */
import { add, sub, mul, dot, cross, norm, lerp, clamp } from './mesh.js';
import { SIDES, hoop } from './rig.js';

/**
 * How wide a row is at t, from 0 at the stern to 1 at the bow, as a share of its greatest width.
 * stern = share left at the transom, sa = where the stern begins to narrow, ba = where the bow does; p high = full, low = fine; round = a round stern.
 */
export const plan = ({ stern = 1, sa = 0.3, ba = 0.5, p = 2, round = false }) => (t) => { const v = clamp(1 - t / sa, 0, 1), u = clamp((t - ba) / (1 - ba), 0, 1); return (stern + (1 - stern) * (round ? Math.sqrt(1 - v * v) : 1 - v * v)) * (1 - u ** p) ** (p > 2 ? 0.75 : 1); };
/** The sweep of a deck line: lowest at `at`, rising to `aft` and `bow`. */
export const sheer = (low, aft, bow, at = 0.35) => (t) => (t < at ? lerp(low, aft, (1 - t / at) ** 2) : lerp(low, bow, ((t - at) / (1 - at)) ** 2));

/**
 * rows   [{ z0, z1, y(t), w(t), mat }…] from the rail down to the keel, where w is 0; `mat` colours the strip below the row
 * decks  [{ to, y(z), mat, camber }…] from the stern forward: each reaches up to z = `to`. A deck level with the rail is flush, a lower one has walls round it
 * cuts   places along the hull where the rail bends sharply and needs a station
 * cap    width of the rail's top
 * If the top row is still wide at t = 1, the bow is cut off square like the stern, for a ramp.
 * Returns { rail(z), half(z, y), deck(z), line(row, n, out), open }: how high the rail is, how wide the hull is at a point, how high you stand there.
 */
export function vessel(k, { rows, decks, cuts = [], cap = 0.1, capMat = 'Paint2', wall = 'Paint2', crease = 32 }) {
  const { M, lod, claim } = k, top = rows[0], n = [8, 13, 22][lod.detail], T = (r, z) => clamp((z - r.z0) / (r.z1 - r.z0), 0, 1), Zt = (r, t) => lerp(r.z0, r.z1, t);
  const rail = (z) => top.y(T(top, z)), half = (z, y) => { const q = rows.map((r) => [r.y(T(r, z)), z > r.z1 || z < r.z0 ? 0 : r.w(T(r, z))]); if (y >= q[0][0]) return q[0][1]; for (let i = 0; i + 1 < q.length; i++) if (y >= q[i + 1][0]) return lerp(q[i + 1][1], q[i][1], (y - q[i + 1][0]) / (q[i][0] - q[i + 1][0] || 1)); return 0; };
  const edges = [...decks.slice(0, -1).map((d) => d.to), ...cuts].map((z) => T(top, z)), even = Array.from({ length: n + 1 }, (_, i) => lerp(i / n, 0.5 - 0.5 * Math.cos((i / n) * Math.PI), 0.55)), ts = [...even.filter((t) => t === 0 || t === 1 || !edges.some((e) => Math.abs(e - t) < 0.3 / n)), ...edges].sort((a, b) => a - b);
  const blunt = top.w(1) > 0.01, fs = [], put = (pts, mat, out, tag = {}) => { const f = M.face(pts.map((p) => M.vert(p)), mat, tag); if (!f) return; const flip = !!out && dot(M.areaNormal(f), out) < 0; if (flip) f.v.reverse(); fs.push(f); return flip; }, both = (fn) => SIDES.forEach(([m]) => fn(m, ([x, y, z]) => [m * x, y, z]));
  // ---- outside
  const P = ts.map((t) => rows.map((r) => [t === 1 && !blunt ? 0 : r.w(t), r.y(t), Zt(r, t)])), N = ts.length - 1;
  both((m, at) => { for (let i = 0; i < N; i++) for (let r = 0; r + 1 < rows.length; r++) put([P[i][r], P[i + 1][r], P[i + 1][r + 1], P[i][r + 1]].map(at), rows[r].mat, [m, r + 2 === rows.length ? -1 : 0, 0], { chart: 'side', side: m }); });
  for (let r = 0; r + 1 < rows.length; r++) for (const [i, way] of blunt ? [[0, -1], [N, 1]] : [[0, -1]]) { const [a, b] = [P[i][r], P[i][r + 1]], o = ([x, y, z]) => [-x, y, z]; put([a, o(a), o(b), b], rows[r].mat, [0, 0, way]); }
  // ---- the rail's top, then down to the decks
  const Q = []; let end = N; for (let i = 0; i <= N; i++) { // `cap` further in, square to the edge
    const a = P[Math.max(0, i - 1)][0], b = P[Math.min(N, i + 1)][0], d = Math.hypot(b[0] - a[0], b[2] - a[2]), nx = (b[2] - a[2]) / d, nz = -(b[0] - a[0]) / d, p = P[i][0], square = !i || (blunt && i === N), z = square ? p[2] + (i ? -cap : cap) : p[2] - nz * cap, x = p[0] - (square ? 1 : nx) * cap;
    if (x <= 0.02 || (i && z <= Q[i - 1][2])) { if (i > N / 2) { end = i; const z1 = Math.max(Math.min(z, top.z1 - cap), Q[i - 1][2] + 0.02); Q.push([0, rail(z1), z1]); break; } Q.push([Math.max(0.03, x), rail(z), Math.max(z, Q[i - 1][2] + 0.001)]); } else Q.push([x, rail(z), z]);
  }
  while (Q.length <= N) Q.push(Q[end]);
  const tip = (h, t, end) => { const q = rows.map((r) => [r.y(t), r[end]]); for (let i = 0; i + 1 < q.length; i++) if (h <= q[i][0] && h >= q[i + 1][0]) return lerp(q[i + 1][1], q[i][1], (h - q[i + 1][0]) / (q[i][0] - q[i + 1][0] || 1)); return q[0][1]; }; // where the stem or the stern stands at height h: a deck must not reach past it
  const zone = (z) => decks.find((d, i) => z < d.to || i === decks.length - 1), foot = (i, d) => { const [x, y, z] = Q[i], h = Math.min(y, d.y(z)); if (h > y - 0.02) return Q[i]; const z0 = tip(h, 0, 'z0') + 0.05, z1 = tip(h, 1, 'z1') - 0.05, wide = Math.min(x, half(z, h) - 0.04); return z > z1 || z < z0 || (wide < 0.03 && i && i < N) ? [0, h, i > N / 2 ? z1 : z0] : [Math.max(0, wide), h, z]; }, mid = (f, d) => [0, f[1] + (d.camber ?? 0.02) * f[0], f[2]];
  const over = Array.from({ length: N }, (_, i) => zone(lerp(P[i][0][2], P[i + 1][0][2], 0.5)));
  both((m, at) => { for (let i = 0; i < N; i++) {
    put([P[i][0], P[i + 1][0], Q[i + 1], Q[i]].map(at), capMat, [0, 1, 0]); if (i >= end) continue; const d = over[i], a = foot(i, d), b = foot(i + 1, d);
    put([Q[i], Q[i + 1], b, a].map(at), wall, [-m, 0, 0]); put([a, b, mid(b, d), mid(a, d)].map(at), d.mat, [0, 1, 0]);
    const e = over[i + 1]; if (i + 1 < end && e !== d) { const c = foot(i + 1, e), face = [0, 0, c[1] > b[1] ? -1 : 1]; const step = [b, c, mid(c, e), mid(b, d)].map(at), over = put(step, wall, face), seam = [Q[i + 1], c, b].map(at); put(over ? seam.reverse() : seam, wall, null); }
  } });
  for (const [i, d, way] of blunt ? [[0, over[0], 1], [N, over[N - 1], -1]] : [[0, over[0], 1]]) { const o = ([x, y, z]) => [-x, y, z], a = foot(i, d), p = P[i][0], q = Q[i]; put(a !== q ? [p, o(p), o(q), q] : [p, o(p), o(q), mid(q, d), q], capMat, [0, 1, 0]); if (a !== q) put([q, o(q), o(a), mid(a, d), a], wall, [0, 0, way]); }
  const open = M.rim(fs).length; M.shade(fs, crease); claim(fs, 'Body');
  const outline = [[top.z0, 0], [lerp(top.z0, top.z1, 0.35), 0], [lerp(top.z0, top.z1, 0.75), 0], ...(blunt ? [[top.z1, 0]] : []), [top.z1, 1]], keel = rows.at(-1).y(0.3); // five corners, for physics
  k.hull = prism(outline.map(([z, tip]) => [tip ? 0 : top.w(T(top, z)), z]), keel, rail(0));
  return { rail, half, open, deck: (z) => { const d = zone(z); return Math.min(rail(z), d.y(z)); },
    /** Points along a row, `out` metres outside it, stern to bow; without a count, one at each of the hull's own stations, so it follows the skin at every level of detail. */
    line: (r, count, out = 0, [a, b] = [0, 1]) => (count ? Array.from({ length: count + 1 }, (_, i) => lerp(a, b, i / count)) : ts).map((t) => { const q = rows[r], e = 0.01, w = (s) => (s >= 1 && !blunt ? 0 : q.w(s)), dx = w(Math.min(1, t + e)) - w(Math.max(0, t - e)), dz = (Math.min(1, t + e) - Math.max(0, t - e)) * (q.z1 - q.z0), l = Math.hypot(dx, dz); return [w(t) + (dz / l) * out, q.y(t), Zt(q, t) - (dx / l) * out]; }) };
}
/** half = [[x, z]…] from the stern to the bow, mirrored and pulled up from y0 to y1. */
function prism(half, y0, y1) {
  const ring = [...half.map(([x, z]) => [x, z]), ...half.slice(0, -1).reverse().map(([x, z]) => [-x, z])], n = ring.length, pos = [...ring.flatMap(([x, z]) => [x, y0, z]), ...ring.flatMap(([x, z]) => [x, y1, z])], idx = [];
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; idx.push(i, i + n, j + n, i, j + n, j); if (i > 0 && i + 1 < n) idx.push(0, i, i + 1, n, n + i + 1, n + i); }
  return { pos: new Float32Array(pos), idx: new Uint16Array(idx) };
}

/** A thin sheet through four corners: a window pane, a bent plate. */
export function pane({ M, claim }, q, t, mat, part) { const n = mul(norm(cross(sub(q[1], q[0]), sub(q[3], q[0]))), t / 2), A = q.map((p) => add(p, n)), B = q.map((p) => sub(p, n)); return claim(M.solid([A, B, ...A.map((_, i) => { const j = (i + 1) % 4; return [A[i], A[j], B[j], B[i]]; })], mat, {}), part); }
/** `n` numbers from a to b, both ends included: posts of a rail. (`spread` in rail.js keeps half a gap at the ends: windows.) */
export const posts = (a, b, n) => Array.from({ length: n }, (_, i) => lerp(a, b, i / (n - 1)));
/** A guard rail along the points at its feet: posts, a hand rail, and wires between. */
export function guard(k, pts, h, { wires = 1, r = 0.02, mat = 'Rim', part = 'Body', every = 1 } = {}) {
  if (!k.lod.detail) return; const up = (p, f) => [p[0], p[1] + h * f, p[2]]; k.tube(pts.map((p) => up(p, 1)), r, mat, part, 5); if (k.fine) for (let i = 1; i <= wires; i++) k.tube(pts.map((p) => up(p, i / (wires + 1))), r * 0.6, mat, part, 4);
  pts.forEach((p, i) => { if (i % every === 0 || i === pts.length - 1) k.tube([p, up(p, 1)], r * 0.9, mat, part, 4); });
}
/** A round window on a wall that faces `n`. */
export function port(k, p, n, r = 0.16, part = 'Body') { if (!k.lod.detail) return; const at = (q) => add(p, mul(n, q)); k.tube([at(-0.02), at(0.03)], r * 1.25, 'Chrome', part, 12); k.tube([at(0), at(0.036)], r, 'GlassDark', part, 12); }
/** A ship's screw on its shaft, and the rudder behind it. */
export function screw(k, id, [x, y, z], r, { blades = 4, run = 7, shaft = 1.2, rudder = r * 1.25, parent = 'Body', mat = 'Bronze' } = {}) {
  const P = k.node(`Propeller${id}`, parent, [x, y, z], { part: 'propeller', spin: { axis: [0, 0, 1] }, run }); k.tube([[x, y, z + r * 0.2], [x, y, z - r * 0.2], [x, y, z - r * 0.42]], [r * 0.2, r * 0.18, r * 0.05], mat, P, 10); if (shaft) k.tube([[x, y, z + shaft], [x, y, z + r * 0.2]], r * 0.13, 'Mechanical', parent, 7);
  for (let i = 0; i < blades; i++) { const a = (i / blades) * Math.PI * 2, u = [Math.sin(a), Math.cos(a), 0], v = [Math.cos(a), -Math.sin(a), 0], w = norm(add(mul(v, 0.75), [0, 0, 0.66])), at = (q, s) => add(add([x, y, z], mul(u, q * r)), mul(w, s * r)); pane(k, [at(0.12, -0.12), at(0.12, 0.12), at(0.72, 0.3), at(0.72, -0.3)], r * 0.05, mat, P); pane(k, [at(0.72, -0.3), at(0.72, 0.3), at(1, 0.12), at(1, -0.12)], r * 0.04, mat, P); }
  if (rudder) { const R = k.node(`Rudder${id}`, parent, [x, y, z - r * 0.75], { part: 'rudder', joint: { axis: [0, 1, 0], min: -0.6, max: 0.6 }, cycle: TURN.map((q) => q * 0.4) }); k.box([x, y + r * 0.1, z - r * 0.75 - rudder * 0.32], [r * 0.13, r * 2.3, rudder], 'Antifoul', R, { chamfer: r * 0.05 }); k.tube([[x, y + r, z - r * 0.75], [x, y + r * 2, z - r * 0.75]], r * 0.1, 'Mechanical', R, 6); }
}
/** The helm in eight beats: ahead, to port, back, to starboard. Everything on a boat keeps to these eight. */
export const TURN = [0, 0, 1, 1, 0, -1, -1, 0];
/** An old tyre over the side; [x, y, z] is its middle, `m` the side. */
export function bumper(k, [x, y, z], r, m) { hoop(k, [x + m * r * 0.24, y, z], r, r * 0.55, r * 0.24, 'Rubber', 'Body', [6, 9, 12][k.lod.detail]); if (k.fine) for (const s of [-0.3, 0.3]) k.tube([[x + m * r * 0.2, y + r * 0.8, z + s * r], [x, y + r * 2, z + s * r * 1.6]], 0.018, 'Trim', 'Body', 4); }
/** Two posts for a rope. */
export function bollard(k, [x, y, z], s = 1, along = true) { if (!k.lod.detail) return; for (const q of [-0.16, 0.16]) { const p = along ? [x, y, z + q * s] : [x + q * s, y, z]; k.tube([p, add(p, [0, 0.26 * s, 0]), add(p, [0, 0.27 * s, 0]), add(p, [0, 0.33 * s, 0])], [0.06 * s, 0.06 * s, 0.085 * s, 0.085 * s], 'Mechanical', 'Body', 8); } k.box([x, y + 0.02 * s, z], along ? [0.2 * s, 0.04 * s, 0.56 * s] : [0.56 * s, 0.04 * s, 0.2 * s], 'Mechanical'); }
/** A lifebuoy flat against a wall that faces sideways. */
export const buoy = (k, [x, y, z], m, r = 0.34) => { if (k.lod.detail) hoop(k, [x + m * 0.05, y, z], r, r * 0.6, 0.05, 'LifeRed', 'Body', k.fine ? 14 : 8); };
/** A radar bar that goes round on its foot. */
export function radar(k, [x, y, z], w, name = 'Radar') { k.tube([[x, y, z], [x, y + 0.28, z]], [0.12, 0.09], 'Plate', 'Body', 8); const R = k.node(name, 'Body', [x, y + 0.3, z], { part: 'radar', spin: { axis: [0, 1, 0] }, run: 1.6 }); k.box([x, y + 0.36, z], [w, 0.14, 0.12], 'Plate', R, k.fine ? { chamfer: 0.03 } : {}); }
/** An anchor at home against the bow. */
export function anchor(k, [x, y, z], s, m) { if (!k.lod.detail) return; k.box([x, y, z], [0.1 * s, 0.9 * s, 0.12 * s], 'Mechanical'); for (const q of [1, -1]) k.box([x + m * 0.04 * s, y - 0.3 * s, z + q * 0.24 * s], [0.12 * s, 0.34 * s, 0.16 * s], 'Mechanical', 'Body', { chamfer: 0.03 * s }); k.box([x, y - 0.44 * s, z], [0.16 * s, 0.14 * s, 0.7 * s], 'Mechanical'); }
/** A life raft in its white drum, across the deck or along it. */
export function raft(k, [x, y, z], along) { if (!k.lod.detail) return; const d = along ? [0, 0, 0.55] : [0.55, 0, 0]; k.tube([sub([x, y + 0.34, z], d), add([x, y + 0.34, z], d)], 0.3, 'Plate', 'Body', 12); for (const q of [-0.6, 0.6]) k.box(add([x, y + 0.06, z], mul(d, q)), along ? [0.5, 0.12, 0.08] : [0.08, 0.12, 0.5], 'Mechanical'); }
