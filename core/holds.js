/**
 * Where things go: trunks, beds, holds, decks, tanks, containers. Every space is an empty node (`cargo` on it, no triangles) in the middle of its floor.
 * A builder calls `space()` with a rough box. At the end `stowage()` measures how much of that box is really clear, by letting a small box grow until it meets
 * something drawn, so a size can't promise more than there is. What lies in a space doesn't count: loads, containers and the car on a tow truck are passed over.
 */
const LOAD = /^(cargo|container|containers|car)$/, WAY = /^(trunk|hatch|door|ramp|tailgate|luggage flap)$/, CREW = /^(Door_[FR][LR]|Hatch_Cabin)$/, MIN = 0.16;

/** A space: x = its middle, w wide, from y up to y + h, from z0 to z1. `s`: { kind, doors, open, exact, fill }. `exact` = take the box as it is; `fill` = how much of the box a round tank holds. */
export const space = (k, parent, { x = 0, w, y, h, z0, z1 }, s = {}) => { if (w > MIN && h > MIN && z1 - z0 > MIN) k.node(`Space#${k.nodes.size}`, parent, [x, y, (z0 + z1) / 2], { part: 'cargo space', cargo: { ...s, lo: [-w / 2, 0, (z0 - z1) / 2], hi: [w / 2, h, (z1 - z0) / 2] } }); };

/** The spaces of a car: behind the last seats, under the lid, or on the bed of a pickup. Lorries have theirs from cargoBed. `bay` = where the hood begins. */
export function trunks(k, bay) {
  const { S, X, Z, d, nodes } = k, at = (n) => nodes.get(n)?.pivot[2], seats = [...nodes.keys()].filter((n) => /^Seat_(Row|Rear|F)/.test(n)).map(at), behind = (seats.length ? Math.min(...seats) : Z.R + 0.5) - 0.42, wide = d.width - 0.1, y = S.floorY + 0.05, z0 = Z.tail + 0.03, deck = Math.min(S.deck[0][0][2], ...S.band[X.C].map((p) => p[2])) - 0.03;
  if (d.cab) { if (d.camper !== 'cabin') space(k, 'Body', { w: wide, y: d.beltRearY - d.bed, h: d.camper === 'canopy' ? 1.6 : d.bed + 0.75, z0, z1: S.deck[0][0][2] }, { doors: ['Trunk', 'Door_Camper'] }); return; }
  if (d.panelVan) { if (!d.galley) space(k, 'Body', { w: wide, y, h: d.height - y, z0, z1: behind }, { kind: d.glazed ? 'trunk' : 'hold', doors: ['Door_BL', 'Door_BR', ...(d.glazed ? [] : ['Door_RL', 'Door_RR'])] }); return; }
  if (d.shortDeck) { space(k, 'Body', { w: wide, y, h: (d.top === 'open' ? d.height : d.beltRearY + 0.02) - y, z0, z1: behind }, { kind: 'trunk', doors: ['Trunk'] }); return; }
  if (d.engineAt === 'rear') space(k, 'Body', { w: wide, y, h: d.cowlY - y, z0: bay + 0.06, z1: d.length / 2 - 0.05 }, { kind: 'trunk', doors: ['Hood', 'Hood_R'] });
  else space(k, 'Body', { w: wide, y, h: d.beltRearY - y + 0.1, z0, z1: deck }, { kind: 'trunk', doors: ['Trunk'] });
}

/** How far a triangle reaches towards the box `lo`..`hi` along `axis`: its nearest point within the box's shadow, or null if it isn't in it. */
function reach(t, lo, hi, axis, dir) {
  let q = t; for (let a = 0; a < 3 && q.length; a++) for (const s of a === axis ? [dir] : [1, -1]) { // cut away what lies beside it or behind it
    const lim = a === axis ? (dir > 0 ? hi[a] : lo[a]) : s > 0 ? lo[a] : hi[a], out = []; for (let i = 0; i < q.length; i++) { const p = q[i], n = q[(i + 1) % q.length], u = (p[a] - lim) * s, v = (n[a] - lim) * s; if (u > 0) out.push(p); if (u > 0 !== v > 0) { const f = u / (u - v); out.push(p.map((c, j) => c + (n[j] - c) * f)); } } q = out; }
  return q.length ? (dir > 0 ? Math.min : Math.max)(...q.map((p) => p[axis])) : null;
}
const PACES = [[1, 1, 1], [1, 4, 1], [1, 1, 4], [4, 1, 1], [1, 4, 4], [1, 2, 1], [2, 2, 1], [2, 4, 1], [2, 1, 4]], STEPS = 12, SKIN = 0.004;
/** The clear part of a box, among these triangles. */
export function clear(tris, LO, HI) {
  const T = tris.filter((t) => [0, 1, 2].every((a) => Math.max(t[0][a], t[1][a], t[2][a]) > LO[a] && Math.min(t[0][a], t[1][a], t[2][a]) < HI[a])), mid = LO.map((v, a) => (v + HI[a]) / 2);
  let floor = LO[1]; for (const t of T) { const top = under(t, mid); if (top !== null && top > floor) floor = top; }
  if (!T.length) return { lo: LO, hi: HI }; const E = new Float64Array(T.length * 6); T.forEach((t, i) => { for (let a = 0; a < 3; a++) { E[i * 6 + a] = Math.min(t[0][a], t[1][a], t[2][a]); E[i * 6 + 3 + a] = Math.max(t[0][a], t[1][a], t[2][a]); } }); let best = null; // where it bumps first depends on which way it hurries: tried a few ways, the roomiest counts
  for (const pace of PACES) { const b = grow(T, E, LO, HI, mid, floor, pace), v = [0, 1, 2].reduce((q, a) => q * (b.hi[a] - b.lo[a]), 1); if (!best || v > best.v * 1.02) best = { ...b, v }; } return best;
}
function grow(T, E, LO, HI, mid, floor, pace) {
  const y = Math.min(floor + 0.04, mid[1]), lo = [mid[0] - 0.01, y, mid[2] - 0.01], hi = [mid[0] + 0.01, y + 0.01, mid[2] + 0.01], go = [[0, 1], [0, -1], [2, 1], [2, -1], [1, 1]].map(([a, dir]) => ({ a, dir, on: true }));
  go.push({ a: 1, dir: -1, on: true }); // down comes last: treads and ribs would stop it from growing sideways
  for (let i = 0; i < STEPS * 2; i++) for (const g of go) if (g.on && (g.dir > 0 || g.a !== 1 || i >= STEPS)) { const { a, dir } = g, b = (a + 1) % 3, c = (a + 2) % 3, from = dir > 0 ? hi : lo, end = dir > 0 ? HI[a] : LO[a], step = ((HI[a] - LO[a]) / STEPS) * pace[a]; let to = dir > 0 ? Math.min(end, from[a] + step) : Math.max(end, from[a] - step); const l = lo.map((v, j) => (j === a ? v : v + SKIN)), h = hi.map((v, j) => (j === a ? v : v - SKIN));
    for (let k = 0; k < T.length; k++) { const m = k * 6, f = dir > 0 ? to : from[a], n = dir > 0 ? from[a] : to; if (E[m + a] >= f || E[m + 3 + a] <= n || E[m + b] >= h[b] || E[m + 3 + b] <= l[b] || E[m + c] >= h[c] || E[m + 3 + c] <= l[c]) continue; const r = reach(T[k], l, h, a, dir); if (r !== null && (dir > 0 ? r < to : r > to)) { to = r; g.on = false; } } from[a] = to; if (to === end) g.on = false; }
  return { lo, hi };
}
/** The height of a triangle straight below a point, or null. */
function under(t, [x, y, z]) {
  const [a, b, c] = t, A = (b[0] - a[0]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[0] - a[0]); if (Math.abs(A) < 1e-9) return null;
  const u = ((b[0] - x) * (c[2] - z) - (b[2] - z) * (c[0] - x)) / A, v = ((c[0] - x) * (a[2] - z) - (c[2] - z) * (a[0] - x)) / A, w = 1 - u - v, h = u * a[1] + v * b[1] + w * c[1]; return u < 0 || v < 0 || w < 0 || h > y ? null : h;
}

/** The last step of a build: every space measured, named, with whatever opens it. */
export function stowage(out) {
  const list = out.filter((n) => n.cargo); if (!list.length) return []; const by = new Map(out.map((n) => [n.name, n])), mm = (v) => +v.toFixed(3) + 0;
  const up = (n, f) => { for (let q = n; q; q = by.get(q.parent)) if (f(q)) return q; return null; }, sets = new Map();
  const tris = (box) => { const key = box?.name ?? ''; if (!sets.has(key)) { const all = []; for (const n of out) if (n.tris && (box ? up(n, (q) => q === box) : !up(n, (q) => LOAD.test(q.part)))) for (const q of Object.values(n.prims)) for (let i = 0; i < q.idx.length; i += 3) all.push([0, 1, 2].map((j) => [0, 1, 2].map((a) => q.pos[q.idx[i + j] * 3 + a] + n.pivot[a]))); sets.set(key, all); } return sets.get(key); };
  const ways = out.filter((n) => WAY.test(n.part) && (n.hinge || n.slide || n.joint) && n.tris).map((n) => { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const q of Object.values(n.prims)) q.pos.forEach((v, i) => { const a = i % 3, w = v + n.pivot[a]; if (w < lo[a]) lo[a] = w; if (w > hi[a]) hi[a] = w; }); return { n, lo, hi }; }), done = [];
  for (const n of list) {
    const c = n.cargo, LO = c.lo.map((v, a) => v + n.pivot[a]), HI = c.hi.map((v, a) => v + n.pivot[a]), box = up(by.get(n.parent), (q) => q.part === 'container'), T = tris(box), { lo, hi } = c.exact ? { lo: LO, hi: HI } : clear(T, LO, HI), size = hi.map((v, a) => v - lo[a]); if (size.some((v) => v < MIN) || size[0] * size[1] * size[2] < 0.02) continue; // no room worth the name
    const mid = [0, 2].map((a) => (lo[a] + hi[a]) / 2), open = c.open ?? [[0, 0], [0.3, 0.3], [-0.3, 0.3], [0.3, -0.3], [-0.3, -0.3]].filter(([u, v]) => T.some((t) => { const y = under(t, [mid[0] + u * size[0], 1e4, mid[1] + v * size[2]]); return y !== null && y > hi[1] - 0.05; })).length < 3;
    const near = 0.35 + size[2] * 0.03, doors = c.doors ? c.doors.filter((q) => ways.some((w) => w.n.name === q) || /^Hood/.test(q) && by.get(q)?.hinge) : ways.filter((w) => !CREW.test(w.n.name) && (box ? w.n.parent === box.name : !up(w.n, (q) => q.part === 'container')) && [0, 1, 2].every((a) => w.lo[a] < hi[a] + near && w.hi[a] > lo[a] - near)).map((w) => w.n.name);
    n.pivot = [mid[0], lo[1], mid[1]].map(mm); n.cargo = { kind: c.kind ?? (box ? 'container' : open ? 'bed' : 'hold'), size: size.map(mm), volume: +(size[0] * size[1] * size[2] * (c.fill ?? 1)).toFixed(2), ...(open && { open: true }), ...(doors.length && { doors }) }; done.push(n);
  }
  const towed = (n) => n.parent === 'Trailer' || n.parent.endsWith('_T'), used = {}; done.sort((a, b) => towed(a) - towed(b) || Math.round((b.pivot[2] - a.pivot[2]) * 20) || b.pivot[0] - a.pivot[0]);
  for (const n of done) { const T = towed(n) ? '_T' : '', base = `Space_${n.cargo.kind[0].toUpperCase()}${n.cargo.kind.slice(1)}`, i = (used[base + T] = (used[base + T] ?? 0) + 1); n.name = base + (i > 1 ? `_${i}` : '') + T; }
  return done;
}
