/**
 * Round bodies and thin wings, for everything that flies.
 * hull(): one closed skin through a row of oval sections, then windows and doors cut out of it, like shell.js does for straight bodies.
 * foil(): a wing, a fin or a blade between two or more sections.
 */
import { add, sub, mul, dot, norm, lerp } from './mesh.js';

const F = ['bot', 'belt', 'top', 'w', 'eL', 'eU'];
/** A smooth line through the keys that never overshoots them. `sharp` keys keep their corner. */
function spline(keys) {
  const slope = keys.slice(1).map((b, i) => Object.fromEntries(F.map((f) => [f, (b[f] - keys[i][f]) / (b.z - keys[i].z)]))), at = (i, f, side) => { const a = slope[i - 1]?.[f], b = slope[i]?.[f]; if (a === undefined) return b; if (b === undefined) return a; if (keys[i].sharp) return side < 0 ? a : b; return a * b <= 0 ? 0 : (2 * a * b) / (a + b); };
  return (z) => { let i = 0; while (i < keys.length - 2 && z < keys[i + 1].z) i++; const [a, b] = [keys[i], keys[i + 1]], h = b.z - a.z, t = (z - a.z) / h, t2 = t * t, t3 = t2 * t, out = { z }; for (const f of F) out[f] = (2 * t3 - 3 * t2 + 1) * a[f] + (t3 - 2 * t2 + t) * h * at(i, f, 1) + (3 * t2 - 2 * t3) * b[f] + (t3 - t2) * h * at(i + 1, f, -1); return out; };
}
/** A point of a section: t runs from -1 (keel) through 0 (belt, the widest place) to 1 (ridge). */
function point(s, t, m) { const low = t < 0, e = low ? s.eL : s.eU, a = Math.abs(t) * Math.PI / 2, c = Math.abs(t) === 1 ? 0 : Math.cos(a), q = Math.sin(a), k = (c ** e + q ** e) ** (-1 / e); return [m * s.w * c * k, s.belt + (low ? s.bot - s.belt : s.top - s.belt) * q * k, s.z]; }

/**
 * keys    [{ z, bot, belt, top, w, eL, eU, n: name, sharp }…] from the nose back; eL and eU round the lower and upper half: 2 is an ellipse, more is boxier
 * cuts    { name: z }: extra sections, for the edges of doors and windows
 * stops   { name: t }: the lines along the body; `rows` = how many strips between each two, one list per level of detail
 * step    the longest stretch without a section, per level of detail
 * cells   [{ kind: 'win' | 'door', a, b, r: [from, to], m: 1 | -1 | 'pair' | 'both', name, win: { a, b, r }, slide }…]: a and b name sections, r names lines.
 *         'pair' makes one on each side, 'both' is one pane right across. kind 'lid' is a canopy over both sides, hinged at its rear edge or sliding back; with `at: 'a' | 'b'` and `max` it is a flap in the belly, hinged at that end; `meets: 'a' | 'b'` leaves out the bar between two flaps that share that edge
 * x       how far beside the middle the body lies. mouth: the front is an opening this deep
 * cabin   [a, b]: the part with an inside. mat(t, z) -> material
 */
export function hull(k, { keys, cuts = {}, stops, rows, step, cells = [], cabin, mat, frame = 0.05, pop = 0.09, crease = 38, part = 'Body', inside = 'Interior', x = 0, mouth = 0 }) {
  const { M, lod, node, claim } = k, at = spline(keys), fix = [...keys.map((q) => q.z), ...Object.values(cuts)].sort((a, b) => b - a).filter((z, i, l) => !i || l[i - 1] - z > 1e-4), zs = [];
  fix.forEach((z, i) => { if (!i) { zs.push(z); return; } const n = Math.max(1, Math.round((fix[i - 1] - z) / step[lod.detail])); for (let q = 1; q <= n; q++) zs.push(lerp(fix[i - 1], z, q / n)); });
  const near = (z) => zs.reduce((b, q, i) => (Math.abs(q - z) < Math.abs(zs[b] - z) ? i : b), 0), J = (n) => near(cuts[n] ?? keys.find((q) => q.n === n).z);
  const T = [], R = {}; Object.entries(stops).forEach(([n, t], i, l) => { if (i) for (let q = 1, c = rows[lod.detail][i - 1]; q < c; q++) T.push(lerp(l[i - 1][1], t, q / c)); R[n] = T.length; T.push(t); });
  const ids = new Map(), id = (p) => { const q = p.map((x) => Math.round(x * 1e4) + 0).join(); if (!ids.has(q)) ids.set(q, M.loose(p)); return ids.get(q); }, S = zs.map(at), skin = [], grid = { 1: [], '-1': [] };
  const quad = (pts, material, out) => { const f = M.face(pts.map((p) => id([p[0] + x, p[1], p[2]])), material, {}); if (!f) return null; if (dot(M.areaNormal(f), out) < 0) f.v.reverse(); skin.push(f); return f; };
  for (const m of [1, -1]) for (let j = 0; j + 1 < S.length; j++) { const line = (grid[m][j] = []); for (let r = 0; r + 1 < T.length; r++) { const q = [point(S[j], T[r], m), point(S[j + 1], T[r], m), point(S[j + 1], T[r + 1], m), point(S[j], T[r + 1], m)], c = mul(q.reduce(add), 0.25); line.push(quad(q, mat((T[r] + T[r + 1]) / 2, (zs[j] + zs[j + 1]) / 2), [c[0], c[1] - (S[j].belt + S[j + 1].belt) / 2, 0])); } }
  const cap = []; for (const [s, dir] of [[S[0], 1], [S.at(-1), -1]]) for (let r = 0; r + 1 < T.length; r++) cap.push(quad([point(s, T[r], 1), point(s, T[r + 1], 1), point(s, T[r + 1], -1), point(s, T[r], -1)], mat((T[r] + T[r + 1]) / 2, s.z), [0, 0, dir]));
  const open = M.rim(skin).length; M.shade(skin, crease); if (mouth) { const f = cap.slice(0, T.length - 1).filter(Boolean), m = f[0].mat; skin.push(...M.inset(f, 0.03, mouth, m, 'Underbody')); for (const q of f) q.mat = 'Underbody'; } const room = new Set(); if (cabin) for (const m of [1, -1]) for (let j = J(cabin[0]); j < J(cabin[1]); j++) for (const f of grid[m][j]) if (f) room.add(f);

  const clear = !!cabin && lod.open, area = ({ a, b, r }, ms) => ms.flatMap((m) => grid[m].slice(J(a), J(b)).flatMap((l) => l.slice(R[r[0]], R[r[1]]))).filter(Boolean); let nw = 0, nd = 0;
  const all = cells.flatMap((c) => (c.m === 'pair' ? [1, -1].map((m) => ({ ...c, m, name: c.name && `${c.name}_${m > 0 ? 'L' : 'R'}` })) : [{ ...c }])); for (const c of all) { const ms = c.m === 'both' ? [1, -1] : [c.m]; c.faces = area(c, ms); c.glass = c.kind === 'win' ? c.faces : c.win ? area({ ...c, ...c.win }, ms) : []; }
  for (const c of all) if (c.glass.length) {
    const a = M.inset(c.glass, c.frame ?? frame, 0, c.glass[0].mat), b = lod.detail ? M.inset(c.glass, 0.02, lod.detail > 1 ? 0.014 : 0, 'Trim', 'Trim') : [], g = new Set(c.glass); c.faces = [...c.faces.filter((f) => !g.has(f)), ...c.glass, ...a, ...b];
    for (const f of [...a, ...b]) { skin.push(f); room.add(f); } for (const f of c.glass) f.mat = clear ? 'Glass' : 'GlassDark'; c.pane = c.kind === 'win' && c.name ? c.name : `Window_${++nw}`;
  }
  const src = clear ? skin.filter((f) => room.has(f) && f.mat !== 'Glass') : [], sunk = (f) => !f.n, L = clear ? M.lining(src.filter((f) => !sunk(f)), src.filter(sunk), 0.04, inside, {}) : null;
  for (const c of all) if (c.kind === 'door') {
    const z0 = zs[J(c.a)], z1 = zs[J(c.b)], s = at((z0 + z1) / 2), name = c.name ?? `Door_${++nd}`, w = (z0 - z1) * 0.98; c.part = name;
    node(name, part, [c.m * s.w, s.belt, c.slide ? (z0 + z1) / 2 : z0 - 0.02], { part: 'door', ...(c.slide ? { slide: { axis: [c.m * pop, 0, -w].map((q) => q / Math.hypot(pop, w)), max: Math.hypot(pop, w) } } : { hinge: { axis: [0, 1, 0], max: -c.m * 1.25 } }) });
    for (const f of c.faces) f.part = name; if (lod.detail) { const r = M.cut(c.faces, 0.006, clear ? 0.04 : 0.01, clear ? 0.04 : 0.015, 'Trim', 'Trim', {}, {}, clear ? L.at : undefined); claim(r.fold, name); claim(r.jamb, part); }
  }
  for (const c of all) if (c.kind === 'lid') {
    const zb = zs[J(c.b)], s = at(zb), name = (c.part = c.name ?? 'Canopy'), L0 = (zs[J(c.a)] - zb) * 0.8, ze = c.at && zs[J(c[c.at])]; if (c.at) node(name, part, [x, at(ze).bot, ze], { part: 'ramp', hinge: { axis: [1, 0, 0], max: +c.max.toFixed(4) } }); else node(name, part, [x, s.belt + (s.top - s.belt) * 0.3, zb], { part: 'canopy', ...(c.slide ? { slide: { axis: [0, 0.08, -1].map((q) => +(q / Math.hypot(0.08, 1)).toFixed(4)), max: +L0.toFixed(3) } } : { hinge: { axis: [1, 0, 0], max: -0.75 } }) });
    for (const f of c.faces) f.part = name; if (lod.detail) { const r = M.cut(c.faces, 0.006, clear ? 0.04 : 0.01, clear ? 0.04 : 0.015, 'Trim', 'Trim', {}, {}, clear ? L.at : undefined); claim(r.fold, name); const zm = c.meets && zs[J(c[c.meets])]; const bar = new Set(c.meets && r.jamb.filter((f) => f?.v.every((v) => Math.abs(M.p[v][2] - zm) < 0.06))); if (bar.size) M.f = M.f.filter((f) => !bar.has(f)); claim(r.jamb.filter((f) => !bar.has(f)), part); }
  }
  for (const c of all) if (c.pane && c.part && c.kind === 'lid') c.pane = 'Canopy_Glass';
  for (const c of all) if (c.pane) { node(c.pane, c.part ?? part, c.part ? k.nodes.get(c.part).pivot : [0, 0, 0], { part: 'window' }); claim(c.glass, c.pane); }
  if (L) for (const [f, from] of L.faces) f.part = from?.part ?? part; for (const f of skin) f.part ??= part;
  return { open, at, y: (z, t) => point(at(z), t, 1) };
}

const thick = (u) => 5 * (0.2969 * Math.sqrt(u) - 0.126 * u - 0.3516 * u * u + 0.2843 * u ** 3 - 0.0986 * u ** 4);
const CUT = [[0, 0.08, 0.35, 1], [0, 0.025, 0.1, 0.3, 0.62, 1], [0, 0.012, 0.05, 0.13, 0.28, 0.5, 0.74, 1]];
/**
 * secs [{ o: leading edge, c: chord as a vector, n: which way is up, t: thickness, as a share of the chord, b: camber }…], a closed solid through them all;
 * [u0, u1] takes only that stretch of the chord: a wing up to its flap, or just the flap.
 */
export function foil({ M, lod, claim }, secs, [u0, u1], mat, part, { tag = {}, deg = 32 } = {}) {
  const us = [u0, ...CUT[lod.detail].filter((u) => u > u0 + 0.03 && u < u1 - 0.03), u1], rings = secs.map(({ o, c, n, t, b = 0.02 }) => { const C = Math.hypot(...c), at = (u, s) => add(o, add(mul(c, u), mul(n, C * (b * 4 * u * (1 - u) + s * (thick(u) * t + (u >= 1 ? 0.003 : 0)))))); return [...us.map((u) => at(u, 1)), ...us.slice(u0 ? 0 : 1).reverse().map((u) => at(u, -1))].map((p) => M.loose(p)); });
  const fs = [], N = rings[0].length, mid = rings.map((r) => mul(r.reduce((s, v) => add(s, M.p[v]), [0, 0, 0]), 1 / N)), put = (v, out) => { const f = M.face(v, mat, tag); if (!f) return; if (dot(M.areaNormal(f), out) < 0) f.v.reverse(); fs.push(f); };
  for (let i = 0; i + 1 < rings.length; i++) for (let q = 0; q < N; q++) { const o = (q + 1) % N, v = [rings[i][q], rings[i][o], rings[i + 1][o], rings[i + 1][q]], c = mul(v.reduce((s, w) => add(s, M.p[w]), [0, 0, 0]), 0.25); put(v, sub(c, mul(add(mid[i], mid[i + 1]), 0.5))); }
  put([...rings[0]], sub(mid[0], mid[1])); put([...rings.at(-1)], sub(mid.at(-1), mid.at(-2))); M.shade(fs, deg); return claim(fs, part);
}
/** The sections in between: `s` 0…1 along a list of { s, … }. */
export const along = (list, s) => { let i = 0; while (i < list.length - 2 && s > list[i + 1].s) i++; const a = list[i], b = list[i + 1], t = (s - a.s) / (b.s - a.s), mix = (p, q) => (Array.isArray(p) ? p.map((v, j) => lerp(v, q[j], t)) : lerp(p, q, t)); return { s, o: mix(a.o, b.o), c: mix(a.c, b.c), n: norm(mix(a.n, b.n)), t: mix(a.t, b.t), b: mix(a.b ?? 0.02, b.b ?? 0.02) }; };
/** A flap from s0 to s1, hung on the line where the wing in front of it ends. */
export function flap(k, list, [s0, s1], u, name, parent, mat, more, o) {
  const a = along(list, s0), b = along(list, s1), p = (q) => add(add(q.o, mul(q.c, u)), mul(q.n, 0.02 * Math.hypot(...q.c) * (q.b ? 1 : 0))), A = p(a), B = p(b), axis = norm(sub(B, A)), s = more.flip ? -1 : 1; delete more.flip;
  return foil(k, [a, ...list.filter((q) => q.s > s0 + 0.01 && q.s < s1 - 0.01), b], [u + 0.006, 1], mat, k.node(name, parent, A, { part: 'flap', ...more, joint: { axis: axis.map((q) => +(q * s).toFixed(4) + 0), ...more.joint } }), o);
}
