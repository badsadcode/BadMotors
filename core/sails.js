/**
 * Cloth and rope for anything that sails. Everything is a closed solid, cloth too: a sail is seen from both sides.
 * A sail is a function (u, v) -> point, u from -1 to 1 across and v from 0 at the foot to 1 at the head. `sheet` covers it, `badge` paints on it with thin cloth.
 */
import { add, sub, mul, dot, cross, norm, lerp } from './mesh.js';
const Y = [0, 1, 0];

/** A thin closed skin over a grid of points, rows[j][i], `t` thick to both sides together. */
export function sheet({ M, claim }, rows, t, mat, part, crease = 50) {
  const n = rows.length, m = rows[0].length, at = (j, i) => rows[Math.max(0, Math.min(n - 1, j))][Math.max(0, Math.min(m - 1, i))], side = [1, -1].map((s) => rows.map((r, j) => r.map((p, i) => { const q = cross(sub(at(j, i + 1), at(j, i - 1)), sub(at(j + 1, i), at(j - 1, i))); return M.loose(add(p, mul(norm(q), (s * t) / 2))); }))), out = [], put = (...v) => { const f = M.face(v, mat, {}); if (f) out.push(f); }, [A, B] = side;
  for (let j = 0; j + 1 < n; j++) for (let i = 0; i + 1 < m; i++) { put(A[j][i], A[j][i + 1], A[j + 1][i + 1], A[j + 1][i]); put(B[j][i], B[j + 1][i], B[j + 1][i + 1], B[j][i + 1]); }
  for (let i = 0; i + 1 < m; i++) { put(A[0][i], B[0][i], B[0][i + 1], A[0][i + 1]); put(A[n - 1][i], A[n - 1][i + 1], B[n - 1][i + 1], B[n - 1][i]); }
  for (let j = 0; j + 1 < n; j++) { put(A[j][0], A[j + 1][0], B[j + 1][0], B[j][0]); put(A[j][m - 1], B[j][m - 1], B[j + 1][m - 1], A[j + 1][m - 1]); }
  M.shade(out, crease); return claim(out, part);
}
const grid = (S, m, n) => Array.from({ length: n + 1 }, (_, j) => Array.from({ length: m + 1 }, (_, i) => S((i / m) * 2 - 1, j / n)));
/** One-sided cloth laid on another, facing `out`: paint that needs no texture. */
export function decal({ M, claim }, rows, out, mat, part, crease = 60) {
  const id = rows.map((r) => r.map((p) => M.loose(p))), fs = []; for (let j = 0; j + 1 < rows.length; j++) for (let i = 0; i + 1 < rows[0].length; i++) { const f = M.face([id[j][i], id[j][i + 1], id[j + 1][i + 1], id[j + 1][i]], mat, {}); if (!f) continue; if (dot(M.areaNormal(f), out) < 0) f.v.reverse(); fs.push(f); }
  M.shade(fs, crease); return claim(fs, part);
}
/** The grid of a sail for this level of detail. */
export const cloth = (k, S, part, mat = 'Sailcloth', [m, n] = [[4, 3], [5, 3], [6, 5]][k.lod.detail]) => sheet(k, grid(S, m, n), 0.03, mat, part);
/** A square sail: half widths at foot and head, its height, how far the wind pushes it forward. */
export const square = ([wb, wt], [y0, y1], z, belly) => (u, v) => [u * lerp(wb, wt, v), lerp(y0 + 0.07 * (y1 - y0) * (1 - u * u), y1, v), z + belly * (1 - 0.72 * u * u) * Math.sin(Math.PI * 0.66 * (1 - v))];
/** A sail between corners: tack and clew at the foot, throat and peak at the head (nearly one point for a jib). Belly goes to the side. */
export const spanned = ([tack, clew, peak, throat], belly) => (u, v) => { const q = (u + 1) / 2, mix = (a, b, f) => a.map((c, i) => lerp(c, b[i], f)), p = mix(mix(tack, clew, q), mix(throat, peak, q), v); return [p[0] + belly * Math.sin(Math.PI * q) * Math.sin(Math.PI * (0.18 + 0.72 * (1 - v))), p[1], p[2]]; };

/** Skull over two crossed spanners, 2 units high, on a surface P(x, y, side): the studio sails under this one. */
export function badge(k, P, part, [bone, dark], sides = [1, -1]) {
  if (!k.lod.detail) return; const fine = k.fine;
  for (const s of sides) {
    const out = sub(P(0, 0, s), P(0, 0, 0));
    const row = (y, a, b, n, h) => Array.from({ length: n + 1 }, (_, i) => P(lerp(a, b, i / n), y, s * h)), patch = (rows, mat, n, h = 0.034) => decal(k, rows.map(([y, a, b]) => row(y, a, b, n, h)), out, mat, part);
    for (const m of [1, -1]) { const a = 0.62 * m, d = [Math.cos(a), Math.sin(a)], q = [-d[1], d[0]], strip = (rows, h) => decal(k, rows.map(([l, w0, w1]) => [w0, w1].map((w) => P(l * d[0] + w * q[0], -0.45 + l * d[1] + w * q[1], s * h))), out, bone, part); // a spanner: shaft, and a jaw of two prongs at each end
      strip(spreadRows(-0.85, 0.85, fine ? 6 : 4, 0.075), 0.026 + 0.004 * m); for (const e of [1, -1]) { strip([[e * 0.8, -0.1, 0.1], [e * 0.9, -0.2, 0.2], [e * 0.98, -0.2, 0.2]], 0.028 + 0.004 * m); for (const w of [1, -1]) strip([[e * 0.98, w * 0.09, w * 0.2], [e * 1.14, w * 0.1, w * 0.17]], 0.028 + 0.004 * m); } }
    const skull = [[-0.42, 0.2], [-0.36, 0.27], [-0.12, 0.3], [-0.04, 0.44], [0.14, 0.58], [0.4, 0.62], [0.66, 0.54], [0.84, 0.36], [0.93, 0.14]]; patch(skull.map(([y, w]) => [y, -w, w]), bone, fine ? 6 : 4, 0.042);
    for (const m of [1, -1]) patch([[0.08, 0.17, 0.27], [0.15, 0.1, 0.4], [0.28, 0.1, 0.43], [0.36, 0.2, 0.36]].map(([y, a, b]) => [y, m * a, m * b]), dark, 2, 0.056); patch([[-0.08, -0.1, 0.1], [0.08, -0.02, 0.02]], dark, 1, 0.056); if (fine) for (const x of [-0.13, 0, 0.13]) patch([[-0.4, x - 0.018, x + 0.018], [-0.2, x - 0.018, x + 0.018]], dark, 1, 0.056);
  }
}
const spreadRows = (a, b, n, w) => Array.from({ length: n + 1 }, (_, i) => [lerp(a, b, i / n), -w, w]);

/** Shrouds from a point on the mast down to the ship's side, with rungs to climb. `feet` are the deadeyes, front to back. */
export function shrouds(k, head, feet, rungs) {
  if (!k.lod.detail) return; for (const p of feet) k.tube([p, head], 0.028, 'Rope', 'Body', 3); if (!k.fine) return;
  const [a, b] = [feet[0], feet.at(-1)], on = (p, f) => p.map((c, i) => lerp(c, head[i], f)); for (let i = 1; i <= rungs; i++) { const f = (i / (rungs + 1)) * 0.92; k.tube([on(a, f), on(b, f)], 0.016, 'Rope', 'Body', 3); }
}
/** A yard with its sail: turns about the mast, `turn` is the helm's eight beats, `cells` the sail's own grid if stripes have to meet it. Returns the node's name. */
export function yard(k, name, [y, z], half, S, turn, mark, cells) {
  const N = k.node(name, 'Body', [0, y, z], { part: 'yard', joint: { axis: Y, min: -0.35, max: 0.35 }, cycle: turn.map((q) => q * 0.22 + 0) }), r = 0.055 + half * 0.013, at = z + 0.3;
  k.tube([[-half, y, at], [-half * 0.5, y, at], [half * 0.5, y, at], [half, y, at]], [r * 0.5, r, r, r * 0.5], 'Wood', N, [5, 6, 8][k.lod.detail]); cloth(k, S, N, 'Sailcloth', cells);
  if (k.fine) for (const u of [-0.7, 0, 0.7]) { const p = S(u, 1); k.tube([[p[0], y - r * 1.25, at], [p[0], y + r * 1.25, at]], r * 1.35, 'Rope', N, 5); } if (mark) mark(S, N); return N;
}
