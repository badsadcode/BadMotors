/**
 * A body of bays, for rails and roads: one closed skin from a cross-section and a row of bays, then windows and doors cut out of it.
 * Same idea as the car (body.js + car.js), only straighter. The inside is the skin's own inside, so there are no gaps to look through.
 */
import { add, sub, mul, dot } from './mesh.js';

/**
 * prof   [[half width, y]…] from the sill up to the ridge; the last half width is 0
 * win    [a, b]: window rows, as indices into prof
 * bays   [{ L, kind | {l, r}, s }…] from the front back; kinds: wall, win, door, gate (a door without glass), vent. `s` = width factor at its front edge
 * `hold` = depth: the lowest row opens into a luggage hold that deep, where the inside can be seen at all; the flap over it is the caller's.
 * An end with `gap` has a hole where its window would be, to walk through.
 * `join`: its window is one pane with the one before it.
 * A bay with `arch` = { z, y, r, xi } gets an opening round a hub at (z, y) in its lowest row, and a closed well up to xi from the middle.
 * front, rear  { cuts: [-1, …, 1], win: [cells, or [cells that share a pane]], rows: its own window rows, bow, rake: (row) => metres back, s }
 * mat    (row, kind) -> material
 */
export function shell(k, { z0, prof, win, bays, front, rear, mat, lined = false, frame = 0.07, name = '', doorPop = 0.07, hinged = false, doorRow = 0, doorWin = win, crease = 34, inside = 'Interior' }) {
  const { M, lod, node, claim } = k, n = bays.length, R = prof.length, ids = new Map(), skin = [], cells = [], holds = [], ymid = (prof[0][1] + prof[win[1]][1]) / 2;
  const id = (p) => { const q = p.map((x) => Math.round(x * 1e4)).join(); if (!ids.has(q)) ids.set(q, M.loose(p)); return ids.get(q); };
  const zs = [z0]; for (const b of bays) zs.push(zs.at(-1) - b.L); const sc = [...bays.map((b) => b.s ?? 1), rear.s ?? 1];
  const zoff = (i, r) => (i === 0 ? -(front.rake?.(r) ?? 0) : i === n ? rear.rake?.(r) ?? 0 : 0);
  // a nose that leans back further than its first bay is long pushes the next bays along, and so does a tail
  const zr = (i, r) => (i === 0 || i === n ? zs[i] + zoff(i, r) : Math.max(Math.min(zs[i], zs[0] + zoff(0, r) - 0.02 * i), zs[n] + zoff(n, r) + 0.02 * (n - i)));
  const P = (i, r, m) => [m * prof[r][0] * sc[i], prof[r][1], zr(i, r)];
  const quad = (pts, material, out, cell) => { const f = M.face(pts.map(id), material, {}); if (!f) return; if (dot(M.areaNormal(f), out) < 0) f.v.reverse(); skin.push(f); cell?.faces.push(f); return f; };
  for (let i = 0; i < n; i++) {
    for (const m of [1, -1]) {
      const kind = typeof bays[i].kind === 'object' ? bays[i].kind[m > 0 ? 'l' : 'r'] : bays[i].kind ?? 'wall', one = bays[i].join && kind === 'win' && cells.findLast((c) => c.m === m), cell = one?.kind === 'win' ? one : { kind, i, m, faces: [], glass: [], z: [zs[i], zs[i + 1]] }; if (cell !== one) cells.push(cell);
      const [w0, w1] = kind === 'door' ? doorWin : win; if (bays[i].arch) archSide(i, m);
      for (let r = bays[i].arch ? 1 : 0; r + 1 < R; r++) { const q = [P(i, r, m), P(i + 1, r, m), P(i + 1, r + 1, m), P(i, r + 1, m)], c = mul(q.reduce(add), 0.25), f = quad(q, mat(r, kind), [c[0], c[1] - ymid, 0], r >= doorRow && r < win[1] ? cell : null); if (f && r === 0 && bays[i].hold) holds.push([f, bays[i].hold]); if (f && r >= w0 && r < w1 && ['win', 'door', 'vent'].includes(kind)) cell.glass.push(f); }
    }
    if (!bays[i].arch) quad([P(i, 0, 1), P(i + 1, 0, 1), P(i + 1, 0, -1), P(i, 0, -1)], 'Underbody', [0, -1, 0]);
  }
  /** The lowest row of a bay with a wheel in it: the panel round the opening, the well behind it, its share of the floor. */
  function archSide(i, m) {
    const { z, y, r, xi } = bays[i].arch, N = [4, 6, 10][lod.detail], y0 = prof[0][1], a0 = Math.asin(Math.max(-0.9, Math.min(0.9, (y0 - y) / r))), x = (yy) => prof[0][0] + (prof[1][0] - prof[0][0]) * ((yy - y0) / (prof[1][1] - y0));
    const arc = Array.from({ length: N + 1 }, (_, q) => { const a = a0 + (Math.PI - 2 * a0) * (q / N), yy = q === 0 || q === N ? y0 : y + Math.sin(a) * r; return [yy, z + Math.cos(a) * r]; }), out = (q) => [m * x(arc[q][0]), ...arc[q]], inn = (q) => [m * xi, ...arc[q]];
    const [bf, bb, tf, tb] = [P(i, 0, m), P(i + 1, 0, m), P(i, 1, m), P(i + 1, 1, m)], skin1 = mat(0, 'wall'), side = [m, 0, 0], h = N / 2;
    // hung low, the opening widens before it narrows: up to `low` its edge is joined to the bottom corner, from there to the top one
    const over = (q) => (tf[2] - arc[q][1]) * (arc[q + 1][0] - arc[q][0]) - (tf[1] - arc[q][0]) * (arc[q + 1][1] - arc[q][1]) > 1e-4; let low = 0; while (low < h && !over(low)) low++;
    quad([bf, out(low), tf], skin1, side); quad([bb, out(N - low), tb], skin1, side); quad([tf, out(h), tb], skin1, side);
    for (let q = 0; q < N; q++) { quad([out(q), out(q + 1), q < low ? bf : q < h ? tf : q < N - low ? tb : bb], skin1, side); const c = (arc[q][0] + arc[q + 1][0]) / 2, zc = (arc[q][1] + arc[q + 1][1]) / 2; quad([out(q), out(q + 1), inn(q + 1), inn(q)], 'Underbody', [0, y - c, z - zc]); }
    quad(arc.map((_, q) => inn(q)), 'Underbody', side); if (m < 0) return;
    const flip = (p) => [-p[0], p[1], p[2]], down = [0, -1, 0]; for (const [b, q] of [[bf, 0], [bb, N]]) quad([b, flip(b), flip(out(q)), flip(inn(q)), inn(q), out(q)], 'Underbody', down); quad([inn(0), flip(inn(0)), flip(inn(N)), inn(N)], 'Underbody', down);
  }
  for (const [e, i, dir] of [[front, 0, 1], [rear, n, -1]]) {
    const cuts = e.cuts ?? [-1, 1], at = (f, r) => { const p = P(i, r, 1); return [f * p[0], p[1], p[2] + dir * (e.bow || (cuts.length > 2 ? 0.002 : 0)) * (1 - f * f) * (prof[r][0] / prof[1][0])]; };
    const [w0, w1] = e.rows ?? win, shared = new Map(); for (let c = 0; c + 1 < cuts.length; c++) { const group = e.win?.find((g) => (Array.isArray(g) ? g.includes(c) : g === c)), cell = shared.get(group) ?? { kind: group !== undefined ? (e.gap ? 'gap' : 'win') : 'wall', end: dir, faces: [], glass: [] }; if (!cells.includes(cell)) cells.push(cell); if (Array.isArray(group)) shared.set(group, cell); for (let r = 0; r + 1 < R; r++) { const f = quad([at(cuts[c], r), at(cuts[c + 1], r), at(cuts[c + 1], r + 1), at(cuts[c], r + 1)], e.mat ?? mat(r, 'end'), [0, 0.02, dir], cell); if (f && cell.kind !== 'wall' && r >= w0 && r < w1) cell.glass.push(f); } }
    if (cuts.length > 2) quad(cuts.map((f) => at(f, 0)), 'Underbody', [0, -1, 0]); // the bow's own bit of floor
  }
  const open = M.rim(skin).length; M.shade(skin, crease);

  let nw = 0; const clear = lined && lod.open; // see-through glass only where there is an inside
  for (const c of cells) if (c.glass.length) {
    const w = c.kind === 'vent' ? frame * 0.8 : frame, body = c.glass[0].mat;
    const a = M.inset(c.glass, w, 0, body), b = lod.detail ? M.inset(c.glass, 0.022, lod.detail > 1 && c.kind !== 'vent' ? 0.018 : 0, 'Trim', 'Trim') : [];
    c.faces.push(...a, ...b); skin.push(...a, ...b);
    for (const f of c.glass) f.mat = c.kind === 'vent' || (c.kind === 'gap' && !clear) ? 'Trim' : clear ? 'Glass' : 'GlassDark';
    if (c.kind === 'vent') { if (lod.detail > 1) slats(k, c, prof, win, w); } else if (c.kind !== 'gap') c.pane = `Window${name}_${++nw}`;
  }
  const dug = new Set(); if (clear) for (const [f] of holds) { skin.push(...M.inset([f], 0.05, 0, f.mat), ...M.inset([f], 0.02, 0.018, 'Trim', 'Trim')); f.mat = 'Underbody'; dug.add(f); } // first like a window, so the lining stops at its edge
  const src = clear ? skin.filter((f) => f.mat !== 'Glass' && !dug.has(f)) : [], sunk = (f) => !f.n, L = clear ? M.lining(src.filter((f) => !sunk(f)), src.filter(sunk), 0.045, 'Interior', {}) : null;
  if (clear) for (const [f, deep] of holds) M.inset([f], 0, deep, 'Underbody', 'Underbody');
  if (clear) { const gone = new Set(cells.filter((c) => c.kind === 'gap').flatMap((c) => c.glass)); if (gone.size) M.f = M.f.filter((f) => !gone.has(f)); }
  let nd = 0; const pairs = hinged === 'pair'; // two leaves that part in the middle and swing out
  for (const c of cells) if (isDoor(c.kind)) {
    const w = c.z[0] - c.z[1], part = `Door${name}_${++nd}${c.m > 0 ? 'L' : 'R'}`, x = c.m * prof[1][0], next = bays[c.i + 1], leaf = bays[c.i - 1] && isDoor(kindAt(bays[c.i - 1], c.m)) && !isDoor(kindAt(next, c.m)) ? -1 : 1, y = prof[doorRow][1]; // of two leaves the rear one goes back
    node(part, 'Body', [x, y, pairs && leaf < 0 ? c.z[1] + 0.02 : hinged ? c.z[0] - 0.02 : (c.z[0] + c.z[1]) / 2], { part: 'door', ...(hinged ? { hinge: { axis: [0, 1, 0], max: -c.m * (pairs ? leaf * 1.45 : 1.3) } } : { slide: { axis: [c.m * doorPop, 0, leaf * w * 0.94].map((q) => q / Math.hypot(doorPop, w * 0.94)), max: Math.hypot(doorPop, w * 0.94) } }) });
    for (const f of c.faces) f.part = part; c.part = part;
    if (lod.detail) { const r = M.cut(c.faces, 0.006, clear ? 0.045 : 0.01, clear ? 0.045 : 0.015, 'Trim', 'Trim', {}, {}, clear ? L.at : undefined); claim(r.fold, part); claim(r.jamb, 'Body'); if (pairs) claim(r.jamb.filter((f) => f?.v.every((v) => Math.abs(M.p[v][2] - c.z[leaf > 0 ? 1 : 0]) < 0.03)), part); }
  }
  for (const c of cells) if (c.pane) { node(c.pane, c.part ?? 'Body', c.part ? k.nodes.get(c.part).pivot : [0, 0, 0], { part: 'window' }); claim(c.glass, c.pane); }
  if (L) for (const [f, from] of L.faces) { f.part = from?.part ?? 'Body'; if (from?.mat !== 'Underbody') f.mat = inside; }
  return { open, zs, cells };
}
const isDoor = (q) => q === 'door' || q === 'gate';
const kindAt = (b, m) => (!b ? null : typeof b.kind === 'object' ? b.kind[m > 0 ? 'l' : 'r'] : b.kind);
/** Slats over a vent, on a side wall. */
function slats({ M, claim }, c, prof, [a, b], w) { const y0 = prof[a][1] + w + 0.03, y1 = prof[b][1] - w - 0.03, n = Math.max(2, Math.round((y1 - y0) / 0.14)), x = Math.min(prof[a][0], prof[b][0]) * c.m, L = c.z[0] - c.z[1] - w * 2 - 0.05; for (let i = 0; i < n; i++) claim(M.box([x - c.m * 0.004, y0 + ((i + 0.5) / n) * (y1 - y0), (c.z[0] + c.z[1]) / 2], [0.03, 0.035, L], 'Roof', {}), 'Body'); }
/** `n` equal bays. */
export const row = (n, L, kind) => Array.from({ length: n }, () => ({ L: L / n, kind }));
