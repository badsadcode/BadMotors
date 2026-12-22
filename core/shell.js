/**
 * A body on rails: one closed skin from a cross-section and a row of bays, then windows and doors cut out of it.
 * Same idea as the car (body.js + car.js), only straighter. The inside is the skin's own inside, so there are no gaps to look through.
 */
import { add, sub, mul, dot } from './mesh.js';

/**
 * prof   [[half width, y]…] from the sill up to the ridge; the last half width is 0
 * win    [a, b]: window rows, as indices into prof
 * bays   [{ L, kind | {l, r}, s }…] from the front back; kinds: wall, win, door, gate (a door without glass), vent. `s` = width factor at its front edge
 * front, rear  { cuts: [-1, …, 1], win: [cells], bow, rake: (row) => metres back, s }
 * mat    (row, kind) -> material
 */
export function shell(k, { z0, prof, win, bays, front, rear, mat, lined = false, frame = 0.07, name = '', doorPop = 0.07, hinged = false, doorRow = 0, crease = 34, inside = 'Interior' }) {
  const { M, lod, node, claim } = k, n = bays.length, R = prof.length, ids = new Map(), skin = [], cells = [], ymid = (prof[0][1] + prof[win[1]][1]) / 2;
  const id = (p) => { const q = p.map((x) => Math.round(x * 1e4)).join(); if (!ids.has(q)) ids.set(q, M.loose(p)); return ids.get(q); };
  const zs = [z0]; for (const b of bays) zs.push(zs.at(-1) - b.L); const sc = [...bays.map((b) => b.s ?? 1), rear.s ?? 1];
  const zoff = (i, r) => (i === 0 ? -(front.rake?.(r) ?? 0) : i === n ? rear.rake?.(r) ?? 0 : 0);
  const P = (i, r, m) => [m * prof[r][0] * sc[i], prof[r][1], zs[i] + zoff(i, r)];
  const quad = (pts, material, out, cell) => { const f = M.face(pts.map(id), material, {}); if (!f) return; if (dot(M.areaNormal(f), out) < 0) f.v.reverse(); skin.push(f); cell?.faces.push(f); return f; };
  for (let i = 0; i < n; i++) {
    for (const m of [1, -1]) {
      const kind = typeof bays[i].kind === 'object' ? bays[i].kind[m > 0 ? 'l' : 'r'] : bays[i].kind ?? 'wall', cell = { kind, i, m, faces: [], glass: [], z: [zs[i], zs[i + 1]] }; cells.push(cell);
      for (let r = 0; r + 1 < R; r++) { const q = [P(i, r, m), P(i + 1, r, m), P(i + 1, r + 1, m), P(i, r + 1, m)], c = mul(q.reduce(add), 0.25), f = quad(q, mat(r, kind), [c[0], c[1] - ymid, 0], r >= doorRow && r < win[1] ? cell : null); if (f && r >= win[0] && r < win[1] && ['win', 'door', 'vent'].includes(kind)) cell.glass.push(f); }
    }
    quad([P(i, 0, 1), P(i + 1, 0, 1), P(i + 1, 0, -1), P(i, 0, -1)], 'Underbody', [0, -1, 0]);
  }
  for (const [e, i, dir] of [[front, 0, 1], [rear, n, -1]]) {
    const cuts = e.cuts ?? [-1, 1], at = (f, r) => { const p = P(i, r, 1); return [f * p[0], p[1], p[2] + dir * (e.bow || (cuts.length > 2 ? 0.002 : 0)) * (1 - f * f) * (prof[r][0] / prof[1][0])]; };
    for (let c = 0; c + 1 < cuts.length; c++) { const cell = { kind: e.win?.includes(c) ? 'win' : 'wall', end: dir, faces: [], glass: [] }; cells.push(cell); for (let r = 0; r + 1 < R; r++) { const f = quad([at(cuts[c], r), at(cuts[c + 1], r), at(cuts[c + 1], r + 1), at(cuts[c], r + 1)], mat(r, 'end'), [0, 0.02, dir], cell); if (f && cell.kind === 'win' && r >= win[0] && r < win[1]) cell.glass.push(f); } }
    if (cuts.length > 2) quad(cuts.map((f) => at(f, 0)), 'Underbody', [0, -1, 0]); // the bow's own bit of floor
  }
  const open = M.rim(skin).length; M.shade(skin, crease);

  let nw = 0; const clear = lined && lod.open; // see-through glass only where there is an inside
  for (const c of cells) if (c.glass.length) {
    const w = c.kind === 'vent' ? frame * 0.8 : frame, body = c.glass[0].mat;
    const a = M.inset(c.glass, w, 0, body), b = lod.detail ? M.inset(c.glass, 0.022, lod.detail > 1 && c.kind !== 'vent' ? 0.018 : 0, 'Trim', 'Trim') : [];
    c.faces.push(...a, ...b); skin.push(...a, ...b);
    for (const f of c.glass) f.mat = c.kind === 'vent' ? 'Trim' : clear ? 'Glass' : 'GlassDark';
    if (c.kind === 'vent') { if (lod.detail > 1) slats(k, c, prof, win, w); } else c.pane = `Window${name}_${++nw}`;
  }
  const src = clear ? skin.filter((f) => f.mat !== 'Glass') : [], sunk = (f) => !f.n, L = clear ? M.lining(src.filter((f) => !sunk(f)), src.filter(sunk), 0.045, 'Interior', {}) : null;
  let nd = 0;
  for (const c of cells) if (isDoor(c.kind)) {
    const w = c.z[0] - c.z[1], part = `Door${name}_${++nd}${c.m > 0 ? 'L' : 'R'}`, x = c.m * prof[1][0], next = bays[c.i + 1], leaf = bays[c.i - 1] && isDoor(kindAt(bays[c.i - 1], c.m)) && !isDoor(kindAt(next, c.m)) ? -1 : 1, y = prof[doorRow][1]; // of two leaves the rear one goes back
    node(part, 'Body', [x, y, hinged ? c.z[0] - 0.02 : (c.z[0] + c.z[1]) / 2], { part: 'door', ...(hinged ? { hinge: { axis: [0, 1, 0], max: -c.m * 1.3 } } : { slide: { axis: [c.m * doorPop, 0, leaf * w * 0.94].map((q) => q / Math.hypot(doorPop, w * 0.94)), max: Math.hypot(doorPop, w * 0.94) } }) });
    for (const f of c.faces) f.part = part; c.part = part;
    if (lod.detail) { const r = M.cut(c.faces, 0.006, clear ? 0.045 : 0.01, clear ? 0.045 : 0.015, 'Trim', 'Trim', {}, {}, clear ? L.at : undefined); claim(r.fold, part); claim(r.jamb, 'Body'); }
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
