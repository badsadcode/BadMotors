/**
 * Faces: grilles, lamps and intakes with a shape of their own. The plain ones in car.js fill cells of the nose; these are drawn as seen from the
 * front and laid over the paint, so any outline fits any nose. A shape is `at(u, v)` -> [x, y] in metres, u across and v up, both 0..1.
 * Each is a dark sheet a few millimetres off the metal, a raised frame that makes it look sunk, and bars. Nothing is cut, so nothing can gape.
 */
import { add, sub, mul, norm, cross, dot, len, lerp, clamp } from './mesh.js';

/** Finds the skin behind a point seen from the front: which column and row lie at (x, y). */
export function nose(S, X) {
  const row = (c, y) => { let a = 0, b = 6; for (let k = 0; k < 16; k++) { const r = (a + b) / 2; if (S.bandAt(c, r).p[1] < y) a = r; else b = r; } return (a + b) / 2; };
  return (x, y) => { let a = 0, b = X.noseEnd; const ax = Math.abs(x); for (let k = 0; k < 16; k++) { const c = (a + b) / 2; if (S.bandAt(c, row(c, y)).p[0] < ax) a = c; else b = c; } const c = (a + b) / 2; return S.bandAt(c, row(c, y), x < 0 ? -1 : 1); };
}

/** One shape. bars: { up, across } = how many; frame: [width, height]; lift: how far the whole thing stands off the nose; over: lies on the shape drawn before it. */
export function plaque(k, at, { nu = 6, nv = 4, lift = 0.005, frame = [0.022, 0.024], ring = 'Chrome', fill = 'Trim', bars = {}, bar = 'Chrome', thick = 0.011, over = false, part = 'Grille' }) {
  const { M, S, X, lod, claim } = k, find = k.nose ??= nose(S, X), fine = lod.detail > 1, out = []; if (!fine) { nu = Math.min(nu, 4); nv = Math.min(nv, 3); }
  const on = (u, v, o) => { const q = find(...at(u, v)); return { p: add(q.p, mul(q.n, o)), n: q.n }; };
  const put = (ps, n, mat) => { const f = M.face(ps, mat, {}); if (f) { if (dot(M.areaNormal(f), n) < 0) f.v.reverse(); out.push(f); } return f; };
  // on a bulging nose the skin rises between the corners of the sheet: lift the whole sheet clear of it
  const foot = Array.from({ length: nu + 1 }, (_, i) => Array.from({ length: nv + 1 }, (_, j) => on(i / nu, j / nv, 0))); let clear = 0;
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const c = [foot[i][j], foot[i + 1][j], foot[i + 1][j + 1], foot[i][j + 1]]; for (const [a, b, u, v] of [[0, 2, 0.5, 0.5], [1, 3, 0.5, 0.5], [0, 1, 0.5, 0], [0, 3, 0, 0.5]]) { const q = on((i + u) / nu, (j + v) / nv, 0); clear = Math.max(clear, dot(sub(q.p, mul(add(c[a].p, c[b].p), 0.5)), q.n)); } }
  lift += Math.min(0.05, clear); if (over) lift = Math.max(lift, k.lifted + 0.007); else k.lifted = lift;
  const grid = Array.from({ length: nu + 1 }, (_, i) => Array.from({ length: nv + 1 }, (_, j) => { const q = on(i / nu, j / nv, lift); return { id: M.loose(q.p), n: q.n }; })), sheet = [];
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) sheet.push(put([grid[i][j], grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1]].map((g) => g.id), grid[i][j].n, fill));
  M.shade(sheet.filter(Boolean), 40);
  const edge = [...Array.from({ length: nu }, (_, i) => [i / nu, 0]), ...Array.from({ length: nv }, (_, j) => [1, j / nv]), ...Array.from({ length: nu }, (_, i) => [1 - i / nu, 1]), ...Array.from({ length: nv }, (_, j) => [0, 1 - j / nv])];
  if (lod.detail && ring) { // the frame: outer wall, face, inner wall
    const q = edge.map(([u, v]) => on(u, v, 0)), n = q.length, mid = mul(q.reduce((s, e) => add(s, e.p), [0, 0, 0]), 1 / n), rows = q.map((e, i) => {
      const a = norm(sub(e.p, q[(i + n - 1) % n].p)), b = norm(sub(q[(i + 1) % n].p, e.p)), side = (t) => { const s = norm(cross(t, e.n)); return s; };
      let s = add(side(a), side(b)); s = len(s) < 1e-4 ? side(b) : mul(norm(s), Math.min(1.5, 1 / Math.max(0.5, dot(norm(s), side(b))))); if (dot(s, sub(e.p, mid)) < 0 && i === 0) s.flip = true;
      return { e, s };
    }), w = rows[0].s.flip ? -1 : 1;
    const ids = rows.map(({ e, s }) => [[frame[0], -0.006], [frame[0] * 0.8, lift + frame[1]], [0, lift + frame[1]], [-0.003, lift]].map(([o, h]) => M.loose(add(e.p, add(mul(s, o * w), mul(e.n, h)))))), fs = [];
    for (let i = 0; i < n; i++) { const j = (i + 1) % n, o = mul(rows[i].s, w); for (const [r, dir] of [[0, o], [1, rows[i].e.n], [2, mul(o, -1)]]) fs.push(put([ids[i][r], ids[j][r], ids[j][r + 1], ids[i][r + 1]], dir, ring)); }
    M.shade(fs.filter(Boolean), 38);
  }
  if (fine) { // bars: little roofs, two faces each
    const run = (point, side, steps, t) => { const L = Array.from({ length: steps + 1 }, (_, i) => { const q = point(i / steps); return [mul(side, -t), [0, 0, 0], mul(side, t)].map((s, r) => M.loose(add(q.p, add(s, mul(q.n, r === 1 ? 0.012 : 0))))); }), n = point(0.5).n; for (let i = 0; i < steps; i++) for (const r of [0, 1]) put([L[i][r], L[i + 1][r], L[i + 1][r + 1], L[i][r + 1]], add(n, mul(side, r ? 0.5 : -0.5)), bar); };
    for (let i = 1; i <= (bars.up ?? 0); i++) run((t) => on(i / (bars.up + 1), t, lift), [1, 0, 0], bars.up > 9 ? 2 : nv, thick);
    for (let i = 1; i <= (bars.across ?? 0); i++) run((t) => on(t, i / (bars.across + 1), lift), [0, 1, 0], nu, thick);
  }
  return claim(out, part);
}

/** The grilles that have a shape of their own. `y(r)` is the height of row r in the middle, `L` where the lamps begin, `W` half the face. */
export const SHAPES = ['horseshoe', 'nostrils', 'temple', 'crate', 'gate'];
export function grille(k) {
  const { S, d, lod } = k, y = (r) => S.bandAt(0, r).p[1], L = S.bandAt(2, 3.5).p[0], n = Math.round(d.grilleBars), box = (w, a, b, top = 1) => (u, v) => [(2 * u - 1) * w * lerp(1, top, v), lerp(a, b, v)], black = d.trim === 'Chrome' ? 'Chrome' : 'Trim';
  if (d.grille === 'horseshoe') {
    const a = y(1.62), b = y(5.6), w = Math.min(L * 0.72, (b - a) * 0.46), wide = (v) => (v < 0.35 ? lerp(0.78, 1, Math.sqrt(1 - (1 - v / 0.35) ** 2)) : Math.max(0.42, (1 - ((v - 0.35) / 0.66) ** 2.6) ** 0.5));
    plaque(k, (u, v) => [(2 * u - 1) * w * wide(v), lerp(a, b, v)], { nu: 4, nv: 8, frame: [0.03, 0.03], ring: 'Chrome', bars: { up: 5, across: 6 }, bar: 'Plastic', thick: 0.005 });
  } else if (d.grille === 'nostrils') {
    const a = y(1.45), b = y(4.9), w = Math.min(L * 0.72, (b - a) * 0.72);
    for (const m of [1, -1]) plaque(k, (u, v) => { const cut = Math.max(0, 1 - Math.min(v, 1 - v) / 0.16) * 0.16; return [m * lerp(0.028 + cut * w * 0.4, w * lerp(0.86, 1, v) - cut * w, u), lerp(a, b, v)]; }, { nu: 3, nv: 6, frame: [0.018, 0.026], ring: black, bars: { up: Math.min(8, n + 3) }, bar: 'Plastic', thick: 0.007 });
    k.proud = k.lifted + 0.045; // the number plate hangs in front of these
  } else if (d.grille === 'temple') {
    const a = y(2.1), b = y(5.75), w = Math.min(L * 0.8, (b - a) * 0.72);
    plaque(k, box(w, a, b), { nu: 2, nv: 3, lift: 0.03, frame: [0.032, 0.022], ring: 'Chrome', bars: { up: 13 }, bar: 'Chrome', thick: 0.008 });
  } else if (d.grille === 'crate') {
    plaque(k, box(L * 0.9, y(2.12), y(4.85), 1.04), { nu: 6, nv: 3, frame: [0.026, 0.028], ring: 'Chrome', bars: { up: 9, across: Math.min(6, n + 1) }, bar: 'Chrome', thick: 0.007 });
  } else if (d.grille === 'gate') {
    plaque(k, box(L * 0.95, y(2.15), y(4.9)), { nu: 4, nv: 2, frame: [0.03, 0.022], ring: 'Paint', bars: { across: 3 }, bar: black, thick: Math.min(0.026, (y(4.9) - y(2.15)) * 0.07) });
  } else return false;
  return true;
}

/** Lamps: `quads` is a row of small square ones, `claws` a dark blade that climbs outwards with a bent light in it. */
export function lamp(k, m, part) {
  const { M, S, X, d, lod, claim } = k, x = (c) => S.bandAt(c, 3.5).p[0], end = d.lampWrap ? 4.5 : 3.95, a = x(2.05), b = x(end), y0 = S.bandAt(2, 3).p[1], y1 = S.bandAt(4, 4).p[1], h = y1 - y0;
  if (d.lamps === 'quads') {
    const n = lod.detail ? 4 : 1, yc = (y0 + y1) / 2, hh = Math.max(0.022, h * 0.3), g = lod.detail ? 0.1 : 0;
    plaque(k, (u, v) => [m * lerp(a, b, u), yc + (v - 0.5) * hh * 2.7], { nu: 4, nv: 1, frame: [0.008, 0.008], ring: 'Trim', part });
    for (let i = 0; i < n; i++) plaque(k, (u, v) => [m * lerp(a, b, (i + g + u * (1 - 2 * g)) / n), yc + (v - 0.5) * hh * 2], { nu: 1, nv: 1, over: true, ring: null, fill: 'LightHead', part });
  } else {
    const low = (u) => lerp(y0 - h * 0.35, y1 - h * 0.1, u ** 1.4), top = (u) => lerp(y0 + h * 0.4, y1 + h * 0.5, u ** 0.8);
    plaque(k, (u, v) => [m * lerp(a, b, u), lerp(low(u), top(u), v)], { nu: 5, nv: 1, frame: [0.008, 0.01], ring: 'Trim', part });
    plaque(k, (u, v) => [m * lerp(a, b, 0.06 + u * 0.88), lerp(low(0.06 + u * 0.88), top(0.06 + u * 0.88), 0.58 + v * 0.3)], { nu: 4, nv: 1, over: true, ring: null, fill: 'LightHead', part });
    plaque(k, (u, v) => [m * lerp(a, b, lerp(0.42, 0.62, u) - v * 0.07), lerp(low(0.52), top(0.52), 0.14 + v * 0.44)], { nu: 1, nv: 1, over: true, ring: null, fill: 'LightHead', part });
  }
}

/** Air intakes low in the corners of a moulded bumper, wide at the outside. */
export function intakes(k, part) {
  const { S, d, lod } = k, x = (c) => S.bandAt(c, 1.5).p[0], y = (r) => S.bandAt(3, r).p[1], a = x(2.25), b = x(4.35), lo = y(1.06), hi = y(1.94);
  for (const m of [1, -1]) plaque(k, (u, v) => [m * lerp(a, b, u), lerp(lerp(lo, hi, 0.05), lerp(lerp(lo, hi, 0.4), hi, u ** 0.7), v)], { nu: 4, nv: 2, frame: [0.012, 0.018], ring: d.bumper === 'body' ? 'Paint' : 'Plastic', bars: { across: 2 }, bar: 'Plastic', thick: 0.007, part });
}
