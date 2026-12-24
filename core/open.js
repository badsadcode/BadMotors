/**
 * Open cars: what lies behind the seats once the roof is off, and the targa's hoop. The roof itself is taken off in extras.js (`openTop`, `openRails`).
 * `cover`: 'lid' painted panel, 'cloth' the roof folded down, 'humps' a panel with a fairing behind each head and a hoop in front of it.
 */
import { add, sub, mul, dot, norm, lerp, mix, clamp } from './mesh.js';
import { tube } from './parts.js';

const flip = (p, m) => [p[0] * m, p[1], p[2]], bell = (t) => (Math.abs(t) < 1 ? Math.cos((t * Math.PI) / 2) ** 2 : 0);

/** Along a line of points ordered by z: the point at that z. */
const atZ = (line, z) => { for (let i = 0; i + 1 < line.length; i++) { const a = line[i], b = line[i + 1]; if ((a[2] - z) * (b[2] - z) <= 0 && a[2] !== b[2]) return mix(a, b, (a[2] - z) / (a[2] - b[2])); } return z > line[0][2] ? line[0] : line.at(-1); };

/** The panel between the last seats and the boot lid. `seatZ` is where the last row sits. */
export function cover(k, seatZ, seatX) {
  const { M, S, X, d, lod, claim } = k; if ((d.cover ?? 'none') === 'none') return;
  const belt = S.band.slice(X.A, X.C + 1).map((c) => c[6]), foot = S.deck.map((q) => q[0]), corner = foot.at(-1), hump = d.cover === 'humps', cloth = d.cover === 'cloth', fine = lod.detail > 1;
  const zf = Math.min(seatZ - 0.5, belt[0][2] - 0.5), L = zf - corner[2]; if (L < 0.1) return; // the seats reach the lid already
  // across: how far out, 0 middle, 1 edge; along: 0 at the seats, 1 at the lid
  const us = !lod.detail ? [0, 1] : hump ? (fine ? [0, 0.16, 0.26, 0.36, 0.46, 0.56, 0.66, 0.76, 0.88, 1] : [0, 0.2, 0.46, 0.72, 1]) : fine ? [0, 0.35, 0.7, 0.92, 1] : [0, 0.7, 1];
  const vs = !lod.detail ? [0, 1] : cloth ? (fine ? [0, 0.08, 0.26, 0.33, 0.4, 0.58, 0.64, 0.7, 0.88, 1] : [0, 0.12, 0.8, 1]) : hump ? (fine ? [0, 0.12, 0.3, 0.5, 0.75, 1] : [0, 0.3, 1]) : [0, 0.5, 1];
  const footZ = (x) => { for (let i = 0; i + 1 < foot.length; i++) if (x <= foot[i + 1][0]) return lerp(foot[i][2], foot[i + 1][2], (x - foot[i][0]) / Math.max(1e-6, foot[i + 1][0] - foot[i][0])); return corner[2]; };
  const FOLD = fine ? [0.02, 0.085, 0.1, 0.055, 0.095, 0.09, 0.05, 0.08, 0.05, 0.006] : [0.03, 0.09, 0.07, 0.006]; // three folds, one behind the other
  const crown = foot[0][1] - corner[1], hx = clamp(seatX / Math.max(0.3, atZ(belt, zf)[0]), 0.35, 0.6);
  const lift = (u, v, j) => (!lod.detail ? 0 : cloth ? FOLD[j] * (1 - u ** 8) : hump ? 0.1 * bell((u - hx) / 0.27) * (1 - v) ** 0.8 * (1 + 0.6 * v) : 0);
  const at = (u, v, j) => { const e = atZ(belt, lerp(zf, corner[2], v)), x = (e[0] - 0.012) * u; return [x, e[1] + 0.004 + crown * (1 - u * u) * v + lift(u, v, j), lerp(zf, footZ(x), v)]; };
  const mat = cloth ? 'Canvas' : 'Paint', rows = vs.map((v, j) => us.map((u) => at(u, v, j)));
  rows.unshift(rows[0].map((p) => [p[0] * 0.97, Math.min(p[1], corner[1]) - 0.16, p[2] - 0.03])); // it turns down behind the seats, so nobody looks under it
  const full = rows.map((r) => [...r].reverse().map((p) => flip(p, -1)).concat(r.slice(1)).map((p) => M.loose(p))), fs = [];
  for (let j = 0; j + 1 < full.length; j++) for (let i = 0; i + 1 < full[j].length; i++) { const f = M.face([full[j][i], full[j][i + 1], full[j + 1][i + 1], full[j + 1][i]], j ? mat : cloth ? 'Canvas' : 'Interior', {}); if (!f) continue; if (dot(M.areaNormal(f), j ? [0, 1, 0] : [0, 0, 1]) < 0) f.v.reverse(); fs.push(f); }
  M.shade(fs, cloth ? 60 : 32); claim(fs, 'Body');
  if (!hump || !lod.detail) return;
  const e = atZ(belt, zf), x = e[0] * hx, w = 0.15, y = e[1] - 0.02, z = zf + 0.03, top = Math.min(d.height - 0.05, y + 0.24), seg = fine ? 7 : 4; // a hoop for each head
  for (const m of [1, -1]) claim(tube(k, [[-w, y - 0.12], [-w, top - 0.09], [-w * 0.72, top - 0.02], [-w * 0.3, top], [w * 0.3, top], [w * 0.72, top - 0.02], [w, top - 0.09], [w, y - 0.12]].map(([a, b]) => [x * m + a, b, z]), 0.017, d.trim, seg), 'Body');
}

/** The hoop that stays when a targa's roof panel comes off: a broad band over the cut edge, from one shoulder to the other. */
export function hoop(k) {
  const { M, S, X, d, lod, claim } = k, c = X.B - X.A, side = S.house[c].slice(0, 5), roof = S.roof.map((q) => q[c]).reverse().slice(1);
  const every = [...side, ...roof], half = lod.detail > 1 ? every : every.filter((_, i) => i % 2 === 0 || i === every.length - 1), path = half.concat([...half].reverse().slice(1).map((p) => flip(p, -1))), n = path.length, w = lod.detail ? 0.055 : 0.04;
  const out = path.map((p, i) => { const t = sub(path[Math.min(n - 1, i + 1)], path[Math.max(0, i - 1)]), q = norm([t[1], -t[0], 0]); return dot(q, [p[0], p[1] - d.cowlY, 0]) < 0 ? mul(q, -1) : q; });
  const prof = [[-0.034, w], [0.009, w], [0.009, -w], [-0.034, -w]];
  const rings = path.map((p, i) => prof.map(([o, z]) => M.loose(add(p, add(mul(out[i], o), [0, 0, z]))))), fs = [];
  for (let i = 0; i + 1 < n; i++) for (let q = 0; q < (lod.detail ? 4 : 3); q++) { // from far away nobody sees its underside
    const r = (q + 1) % prof.length, f = M.face([rings[i][q], rings[i + 1][q], rings[i + 1][r], rings[i][r]], d.trim === 'Chrome' ? 'Chrome' : 'Rim', {}); if (!f) continue;
    const o = mix(prof[q], prof[r], 0.5), to = add(mul(out[i], o[0] + 0.012), [0, 0, o[1]]); if (dot(M.areaNormal(f), to) < 0) f.v.reverse(); fs.push(f);
  }
  M.shade(fs, 40); claim(fs, 'Body');
}

/** From further away there is no lining and no furniture (car.js), and one would look through an open car at the road: a plain tub with block seats fills the hole. */
export function tub(k, seatZ, frontZ, seatX) {
  const { M, S, X, Z, d, lod, claim } = k, belt = S.band.slice(X.A, (d.top === 'targa' ? X.B : X.C) + 1).map((c) => c[6]), a = belt[0][2] - 0.02, b = belt.at(-1)[2] - (d.top === 'targa' ? 0.5 : -0.01), y0 = S.floorY + 0.04, R = d.wheelRadius + d.archGap + 0.06;
  const zs = [a, b]; for (const w of [Z.F, Z.R]) for (const z of lod.detail ? [w + R, w + R + 0.02, w - R, w - R - 0.02] : [w + R, w - R]) if (z < a - 0.05 && z > b + 0.05) zs.push(z); zs.sort((p, q) => q - p);
  const near = (z) => Math.abs(z - Z.F) < R + 0.01 || Math.abs(z - Z.R) < R + 0.01, slim = d.fender ? 0.05 : 0;
  const rows = zs.map((z) => { const e = atZ(belt, z), x = near(z) && !d.fender ? Math.min(S.wellX - 0.02, e[0] - 0.05) : e[0] - 0.05 - slim; return [[e[0] - 0.012, e[1] - 0.01, z], [x, e[1] - 0.1, z], [x, y0, z]]; });
  const fs = [], put = (ps, to, mat = 'Interior') => { const f = M.face(ps.map((p) => M.loose(p)), mat, {}); if (!f) return; if (dot(M.areaNormal(f), to) < 0) f.v.reverse(); fs.push(f); };
  for (let j = 0; j + 1 < rows.length; j++) { const [A, B] = [rows[j], rows[j + 1]]; for (const m of [1, -1]) for (const r of [0, 1]) put([A[r], A[r + 1], B[r + 1], B[r]].map((p) => flip(p, m)), [-m, 0.2, 0]); put([A[2], B[2], flip(B[2], -1), flip(A[2], -1)], [0, 1, 0]); }
  for (const [q, s] of [[rows[0], -1], [rows.at(-1), 1]]) put([...q, ...[...q].reverse().map((p) => flip(p, -1))], [0, 0, s]);
  const cowl = S.hood.map((q) => q.at(-1)).filter((_, i, all) => lod.detail || i % 2 === 0 || i === all.length - 1); // the foot of the screen bows forward: a shelf reaches out to it
  for (let i = 0; i + 1 < cowl.length; i++) for (const m of [1, -1]) { const [p, q] = [cowl[i], cowl[i + 1]].map((c) => [c[0] * m, c[1] - 0.012, c[2]]), low = (c) => [c[0] * 0.985, rows[0][0][1], a]; put([p, q, low(q), low(p)], [0, 1, 0]); }
  claim(fs, 'Body');
  const mat = (d.leather ?? 'none') === 'none' ? 'Interior' : 'Leather', y = y0 + 0.22, top = Math.min(0.56, d.height - y - 0.28), seat = (x, z, w) => { if (lod.detail) claim(M.box([x, y, z], [w, 0.16, 0.5], mat, {}), 'Body'); claim(M.box([x, y + top / 2, z - 0.3], [w, top, 0.12], mat, {}), 'Body'); };
  for (const m of [1, -1]) seat(m * seatX, frontZ, 0.46); if (d.seats > 2 && d.top === 'open' && frontZ - seatZ > 0.4) seat(0, seatZ, Math.min(seatX * 3.4, S.wellX * 2 - 0.1));
}
