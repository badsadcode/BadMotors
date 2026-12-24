/**
 * Pieces that anything can carry or be built from: bars, barrels of any profile, and cargo.
 * Used by trucks (extras.js, loads.js), rail vehicles (rail.js) and carts (carts.js). The toolbox `k` needs { M, lod, node, claim }.
 */
import { space } from './holds.js';
import { add, sub, mul, dot, cross, norm, lerp } from './mesh.js';

/** Round bar through points. `r` is one radius or one per point. */
export function tube({ M }, pts, r, mat, seg = 6, caps = true) {
  const rings = []; let side = null;
  pts.forEach((p, i) => {
    const t = norm(sub(pts[Math.min(i + 1, pts.length - 1)], pts[Math.max(i - 1, 0)]));
    side = norm(side ? sub(side, mul(t, dot(side, t))) : cross(t, Math.abs(t[1]) > 0.8 ? [1, 0, 0] : [0, 1, 0]));
    const up = cross(t, side), q = Array.isArray(r) ? r[i] : r;
    rings.push(Array.from({ length: seg }, (_, k) => { const a = ((k + 0.5) / seg) * Math.PI * 2; return M.loose(add(p, add(mul(side, Math.cos(a) * q), mul(up, Math.sin(a) * q)))); }));
  });
  const out = [];
  for (let i = 0; i + 1 < rings.length; i++) for (let k = 0; k < seg; k++) { const j = (k + 1) % seg; out.push(M.face([rings[i][j], rings[i][k], rings[i + 1][k], rings[i + 1][j]], mat, {})); }
  let outward = 0; out.forEach((f, i) => { if (f) outward += dot(M.areaNormal(f), sub(M.p[f.v[0]], pts[Math.floor(i / seg)])); }); // judged by all faces: one alone may be a sliver
  if (outward < 0) out.forEach((f) => f?.v.reverse());
  if (caps) for (const [ring, dir] of [[rings[0], sub(pts[0], pts[1])], [rings.at(-1), sub(pts.at(-1), pts.at(-2))]]) { const f = M.face([...ring], mat, {}); if (f && dot(M.areaNormal(f), dir) < 0) f.v.reverse(); out.push(f); }
  const fs = out.filter(Boolean); M.shade(fs, 65); return fs;
}

/** Box from its limits instead of its centre. */
export const slab = ({ M, claim }, [x0, x1], [y0, y1], [z0, z1], mat, part, o) => claim(M.box([(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], [Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0)], mat, {}, o), part);
/** Straight bar between two points, square section. */
export const strut = ({ M, claim }, a, b, t, mat, part, up = [0, 1, 0]) => { const z = norm(sub(b, a)), x = norm(cross(Math.abs(dot(up, z)) > 0.95 ? [1, 0, 0] : up, z)), y = cross(z, x), [w, h] = Array.isArray(t) ? t : [t, t]; return claim(M.box(mul(add(a, b), 0.5), [w, h, Math.hypot(...sub(b, a))], mat, {}, { frame: { x, y, z } }), part); };

const noise = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };

/** What it carries. `at` = { w, L, y, mid, h }: inside width, length, floor height, middle (z), height of the sides (0 = none). `mark: false` = fuel, or a part of a bigger load: no space of its own. */
export function cargo(k, kind, { w, L, y, mid, h = 0, peak, mark = true }, parent = 'Body') {
  if (w < 0.2 || L < 0.3) return; if (mark) space(k, parent, { w, y, h: Math.max(h, Math.min(4 - y, w * 1.1)), z0: mid - L / 2, z1: mid + L / 2 }); // stacked no higher than it is wide
  if (!kind || kind === 'none') return;
  const { M, lod, node, claim } = k, fine = lod.detail > 1, part = node('Cargo', parent, [0, y, mid], { part: 'cargo' }), box = (c, s, mat, o) => claim(M.box(c, s, mat, {}, o), part);
  if (['gravel', 'coal', 'sand'].includes(kind)) { // a heap: one welded surface, down to the walls all round
    const mat = { gravel: 'Gravel', coal: 'Coal', sand: 'Sand' }[kind], nx = lod.detail ? 6 : 3, nz = Math.max(3, Math.round((L / w) * nx * 0.8)), base = y + Math.max(0.03, h * 0.62), rise = peak ?? Math.min(0.42, w * 0.2), rough = kind === 'sand' ? 0.02 : 0.07 * Math.min(1, w);
    const g = Array.from({ length: nz + 1 }, (_, i) => Array.from({ length: nx + 1 }, (_, j) => { const u = (j / nx) * 2 - 1, v = (i / nz) * 2 - 1, edge = Math.abs(u) === 1 || Math.abs(v) === 1, hump = Math.sqrt(Math.max(0, 1 - u * u)) * (1 - v ** 6) * (0.88 + 0.12 * Math.cos(v * 7)); return M.loose([(u * w) / 2, edge ? base : base + rise * hump + (noise(i, j) - 0.5) * rough, mid + (v * L) / 2]); }));
    const fs = []; for (let i = 0; i < nz; i++) for (let j = 0; j < nx; j++) { const f = M.face([g[i][j], g[i + 1][j], g[i + 1][j + 1], g[i][j + 1]], mat, {}); if (f && M.areaNormal(f)[1] < 0) f.v.reverse(); fs.push(f); }
    if (!h) { box([0, (y + base) / 2, mid], [w, base - y, L], mat); } M.shade(fs, kind === 'sand' ? 60 : 24); claim(fs, part);
  } else if (kind === 'logs') {
    const r = Math.min(0.17, w * 0.11), n = Math.max(2, Math.floor(w / (r * 2.06))), rows = Math.min(n, w > 1.2 ? 4 : 3), seg = fine ? 9 : 5;
    for (let q = 0; q < rows; q++) for (let i = 0; i < n - q; i++) { const x = (i - (n - q - 1) / 2) * r * 2.04, c = y + r + q * r * 1.76, t = noise(q, i), l = L * (0.93 + t * 0.06) / 2, dz = (t - 0.5) * 0.04 * L, fs = tube(k, [[x, c, mid + dz * 0.5 - l], [x, c, mid + dz * 0.5 + l]], r * (0.9 + t * 0.09), 'Wood', seg); claim(fs, part); for (const f of fs.slice(-2)) f.mat = 'WoodPale'; }
  } else if (kind === 'crates') {
    const n = Math.max(1, Math.round(L / 1.05)), two = w > 1.1, s = Math.min(two ? w / 2 - 0.04 : w - 0.05, L / n - 0.05, 0.95);
    for (let i = 0; i < n; i++) for (const m of two ? [1, -1] : [0]) {
      const t = noise(i, m + 2); if (n > 1 && t < 0.14) continue; const high = t > 0.7 && lod.detail ? 2 : 1, x = m * (s / 2 + 0.02), z = mid + ((i + 0.5) / n - 0.5) * L;
      for (let q = 0; q < high; q++) { const e = s * (q ? 0.8 : 0.96 - t * 0.1), hh = e * 0.74, y0 = y + 0.005 + q * s * 0.6; const by = q ? y + (s * (0.96 - t * 0.1)) * 0.74 + 0.005 : y0; box([x, by + hh / 2, z], [e, hh, e], 'WoodPale'); if (fine) for (const [dx, dz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) box([x + (dx * e) / 2, by + hh / 2, z + (dz * e) / 2], [0.05, hh + 0.012, 0.05], 'Wood'); }
    }
  } else if (kind === 'barrels') {
    const r = Math.min(0.29, w / 2 - 0.02), nx = Math.max(1, Math.floor((w + 0.02) / (r * 2.08))), nz = Math.max(1, Math.floor(L / (r * 2.12))), b = r * 3, seg = fine ? (nx * nz > 16 ? 8 : 12) : lod.detail ? 6 : 5;
    for (let i = 0; i < nz; i++) for (let j = 0; j < nx; j++) { if (nx * nz > 3 && noise(i, j) < 0.12) continue; const x = (j - (nx - 1) / 2) * r * 2.08, z = mid + (i - (nz - 1) / 2) * r * 2.12, up = fine && nx * nz <= 16 ? [[0, 0.97], [0.31, 0.97], [0.33, 1], [0.35, 0.97], [0.65, 0.97], [0.67, 1], [0.69, 0.97], [1, 0.97]] : [[0, 1], [1, 1]]; claim(tube(k, up.map(([t]) => [x, y + 0.004 + t * b, z]), up.map(([, q]) => q * r), noise(j, i) > 0.5 ? 'Cargo' : 'Mechanical', seg), part); }
  } else if (kind === 'hay') {
    const bl = Math.min(0.92, w * 0.62), bw = 0.46, bh = 0.37, nz = Math.max(1, Math.floor(L / bw)), layers = w > 1.1 ? 3 : 2, half = w / 2;
    for (let q = 0; q < layers; q++) for (let i = 0; i < nz - (q > 1 ? 2 : 0); i++) { const z = mid + (i - (nz - (q > 1 ? 2 : 0) - 1) / 2) * (L / nz), ww = w - q * 0.12, n = Math.max(1, Math.round(ww / bl)); for (let j = 0; j < n; j++) box([-ww / 2 + (ww / n) * (j + 0.5), y + 0.005 + bh * (q + 0.5), z + (noise(i * 3 + q, j) - 0.5) * 0.03], [ww / n - 0.02, bh - 0.012, L / nz - 0.02], 'Hay', { chamfer: fine ? 0.03 : 0 }); }
  } else if (kind === 'container') {
    const n = L > 13 ? 2 : 1, cl = Math.min(L / n - 0.1, L > 13 ? 6.06 : 12.19), cw = Math.min(2.44, w), ch = Math.min(2.59, cw * 1.06);
    for (let i = 0; i < n; i++) container(k, { z: mid + (i - (n - 1) / 2) * (cl + 0.16), y: y + 0.01, w: cw, h: ch, L: cl, id: n > 1 ? `_${i + 1}` : '' }, parent);
  }
}

/** Corrugated steel box, hollow, with two doors at the back. */
export function container(k, { z, y, w, h, L, id }, parent) {
  const { M, lod, node, claim } = k, part = node(`Container${id}`, parent, [0, y, z], { part: 'container' }), P = 0.1, z0 = z - L / 2, z1 = z + L / 2, fine = lod.detail > 1, S = (x, yy, zz, mat, pt = part) => slab(k, x, yy, zz, mat, pt);
  for (const m of [1, -1]) { // frame: posts and rails
    for (const e of [[z0, z0 + P], [z1 - P, z1]]) S([m * (w / 2 - P), m * w / 2], [y, y + h], e, 'Cargo');
    for (const e of [[y, y + 0.14], [y + h - 0.08, y + h]]) S([m * (w / 2 - 0.05), m * w / 2], e, [z0 + P, z1 - P], 'Cargo');
    if (fine) for (const e of [z0, z1 - 0.17]) for (const q of [y - 0.002, y + h - 0.115]) S([m * (w / 2 - 0.16), m * (w / 2 + 0.004)], [q, q + 0.118], [e - 0.004, e + 0.174], 'Cargo');
  }
  S([-w / 2 + P, w / 2 - P], [y + h - 0.08, y + h], [z1 - 0.06, z1], 'Cargo'); S([-w / 2 + P, w / 2 - P], [y, y + 0.14], [z1 - 0.06, z1], 'Cargo'); S([-w / 2 + P, w / 2 - P], [y + h - 0.08, y + h], [z0, z0 + 0.06], 'Cargo');
  S([-w / 2 + 0.03, w / 2 - 0.03], [y + 0.05, y + 0.12], [z0 + 0.02, z1 - 0.03], 'Wood');
  space(k, part, { w: w - 0.06, y: y + 0.1, h: h - 0.15, z0: z0 + 0.04, z1 });
  const wave = (a, b, put, inn) => { // corrugated sheet from a to b; `put(t, depth, hi)` places a point
    const n = fine ? Math.max(4, Math.round((b - a) / 0.3)) : 0, line = n ? Array.from({ length: n }, (_, i) => [0, 0.3, 0.5, 0.8].map((q, j) => [a + ((b - a) * (i + q)) / n, j === 1 || j === 2 ? 0.036 : 0])).flat().concat([[b, 0]]) : [[a, 0], [b, 0]];
    for (const side of lod.detail ? [1, -1] : [1]) { const v = line.map(([t, dp]) => [0, 1].map((hi) => M.loose(put(t, dp + (side < 0 ? 0.012 : 0.008), hi)))); for (let i = 0; i + 1 < v.length; i++) { const f = M.face([v[i][0], v[i][1], v[i + 1][1], v[i + 1][0]], 'Cargo', {}); if (dot(M.areaNormal(f), inn) * side > 0) f.v.reverse(); claim([f], part); } }
  };
  for (const m of [1, -1]) wave(z0 + P, z1 - P, (t, q, hi) => [m * (w / 2 - q), hi ? y + h - 0.08 : y + 0.14, t], [-m, 0, 0]);
  wave(-w / 2 + P, w / 2 - P, (t, q, hi) => [t, hi ? y + h - 0.08 : y + 0.14, z1 - q], [0, 0, -1]);
  wave(z0 + 0.06, z1 - 0.06, (t, q, hi) => [hi ? w / 2 - 0.05 : -w / 2 + 0.05, y + h - q, t], [0, -1, 0]);
  for (const [m, s] of [[1, 'L'], [-1, 'R']]) {
    const door = node(`Container${id}_Door_${s}`, part, [m * (w / 2 - P), y, z0 + 0.03], { hinge: { axis: [0, 1, 0], max: -m * 1.9 }, part: 'door' }), W = w / 2 - P - 0.006;
    S([m * 0.004, m * (W + 0.002)], [y + 0.02, y + h - 0.085], [z0 + 0.01, z0 + 0.05], 'Cargo', door);
    if (fine) { for (const q of [0.28, 0.72]) { S([m * W * q - 0.014, m * W * q + 0.014], [y + 0.04, y + h - 0.1], [z0 - 0.022, z0 + 0.006], 'Mechanical', door); S([m * W * q - 0.012, m * W * q + 0.2 * -m], [y + 1.05 * (h / 2.59), y + 1.08 * (h / 2.59)], [z0 - 0.034, z0 - 0.02], 'Mechanical', door); } for (const q of [0.2, 0.42, 0.64, 0.86]) S([m * 0.03, m * (W - 0.02)], [y + h * q - 0.05, y + h * q + 0.02], [z0 - 0.002, z0 + 0.012], 'Cargo', door); }
  }
}
