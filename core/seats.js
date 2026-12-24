/**
 * Where people sit, stand and get out. Every place is an empty node (`seat` on it, no triangles) at the spot that carries the person:
 * the top of the cushion for `sit`, `ride` and `lie`, the floor for `stand`. Its +Z is where the person looks, so side benches have a `turn` about Y.
 * Seats drawn as a node of their own (`part: 'seat'`) are found here by their cushion. Rows drawn in one lump, helms and beds call `place()` where they are drawn.
 * Vehicles nobody can look into have their crew in CREW, under the hatches. `exits()` finds the door for each place and clear ground outside it.
 */
import { clamp } from './mesh.js';

/** A place for one person: `s` is { role, pose, turn, door, exit }; whatever is left out is worked out at the end. */
export const place = (k, parent, p, s = {}) => k.node(`Place#${k.nodes.size}`, parent, p, { part: 'place', seat: { role: 'passenger', pose: 'sit', turn: 0, ...s } });

const each = (n, f) => { for (const q of Object.values(n.prims)) for (let i = 0; i < q.idx.length; i += 3) f([0, 1, 2].map((j) => [0, 1, 2].map((a) => q.pos[q.idx[i + j] * 3 + a] + n.pivot[a]))); };
const extent = (n) => { const lo = [Infinity, Infinity, Infinity], hi = lo.map((v) => -v); for (const q of Object.values(n.prims)) q.pos.forEach((v, i) => { const a = i % 3, w = v + n.pivot[a]; if (w < lo[a]) lo[a] = w; if (w > hi[a]) hi[a] = w; }); return { lo, hi, mid: lo.map((v, a) => (v + hi[a]) / 2) }; };
const roleOf = (name) => (/Copilot/.test(name) ? 'copilot' : /Gunner/.test(name) ? 'gunner' : /Driver|Pilot|Skipper|^Seat_FL$|^Bench$/.test(name) ? 'driver' : 'passenger');

/** The cushion of a drawn seat: its highest large level face. What stands above it is the back, and people look away from that. */
function cushions(n) {
  const flat = []; each(n, (t) => { const u = t[1].map((v, a) => v - t[0][a]), v = t[2].map((q, a) => q - t[0][a]), c = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...c); if (c[1] > 0.85 * l && l > 1e-7) flat.push({ t, y: (t[0][1] + t[1][1] + t[2][1]) / 3, a: l / 2 }); });
  const area = (y) => flat.reduce((s, f) => s + (Math.abs(f.y - y) < 0.04 ? f.a : 0), 0), most = Math.max(...flat.map((f) => area(f.y))), y = Math.max(...flat.filter((f) => area(f.y) > most * 0.5).map((f) => f.y)), top = flat.filter((f) => Math.abs(f.y - y) < 0.05), at = top.reduce((s, f) => s + f.y * f.a, 0) / top.reduce((s, f) => s + f.a, 0);
  const pts = top.flatMap((f) => f.t), [x0, x1, z0, z1] = [[0, Math.min], [0, Math.max], [2, Math.min], [2, Math.max]].map(([a, f]) => f(...pts.map((p) => p[a]))), w = x1 - x0, l = z1 - z0, mid = [(x0 + x1) / 2, at, (z0 + z1) / 2];
  const back = []; each(n, (t) => { for (const p of t) if (p[1] > at + 0.2) back.push(p); }); let f = [0, 1];
  if (back.length) { const b = [0, 2].map((a) => (Math.min(...back.map((p) => p[a])) + Math.max(...back.map((p) => p[a]))) / 2), dx = mid[0] - b[0], dz = mid[2] - b[1]; f = Math.abs(dx) > Math.abs(dz) ? [Math.sign(dx), 0] : [0, Math.sign(dz) || 1]; } else if (l > 1.2 && w < 0.8) f = [-Math.sign(mid[0]), 0];
  const turn = +Math.atan2(f[0], f[1]).toFixed(4) + 0, side = f[0] !== 0, len = side ? l : w, count = side ? Math.max(1, Math.floor(len / 0.5)) : len > 1.05 ? 3 : len > 0.75 ? 2 : 1;
  return Array.from({ length: count }, (_, i) => { const o = (0.5 - (i + 0.5) / count) * len; return { p: side ? [mid[0], at, mid[2] + o] : [mid[0] + o, at, mid[2]], turn }; });
}

/** A car's own door for a seat: the front ones have theirs, those behind take a rear door if there is one. The nearest would sometimes be the neighbour's. */
const doorOf = (n, p, out) => { const has = (q) => out.some((o) => o.name === q && DOOR.test(o.part)) ? q : undefined, m = p[0] >= 0 ? 'LR' : 'RL', f = n.name.match(/^Seat_F([LR])$/); if (f) return has(`Door_F${f[1]}`); if (/Bench/.test(n.name)) return has('Ramp') ?? has('Door_R'); return /^Seat_R(ear|ow)/.test(n.name) ? has(`Door_R${m[0]}`) ?? has(`Door_R${m[1]}`) : undefined; };

/** Crews of vehicles with no seats drawn. `n(name)` is a node's box; people sit with their heads just under their hatch. */
const sat = (role, parent, p, more) => ({ role, parent, p, pose: 'sit', turn: 0, ...more });
const under = (n, role, name, parent = 'Body', drop = 0.93, z = 0) => { const h = n(name); return sat(role, parent, [h.mid[0], h.hi[1] - drop, h.mid[2] + z], { door: name }); };
const troops = (x, y, zs, door) => zs.flatMap((z) => [1, -1].map((m) => sat('passenger', 'Body', [m * x, y, z], { turn: -m * Math.PI / 2, door })));
const CREW = {
  tank: (n) => { const c = n('Hatch_Commander'), g = n('Turret'); return [under(n, 'driver', 'Hatch_Driver'), under(n, 'commander', 'Hatch_Commander', 'Turret'), sat('gunner', 'Turret', [c.mid[0], c.hi[1] - 1.12, Math.min(c.mid[2] + 0.75, g.hi[2] - 0.45)], { door: 'Hatch_Commander' }), under(n, 'loader', 'Hatch_Loader', 'Turret')]; },
  howitzer: (n) => { const c = n('Hatch_Commander'); return [under(n, 'driver', 'Hatch_Driver'), under(n, 'commander', 'Hatch_Commander', 'Turret', 1.1), sat('gunner', 'Turret', [c.mid[0], c.hi[1] - 1.25, c.mid[2] + 0.75], { door: 'Door_TL' }), under(n, 'loader', 'Hatch_Loader', 'Turret', 1.1)]; },
  carrier: (n) => { const r = n('Hatch_R'), t = n('Turret'); return [under(n, 'driver', 'Hatch_FL'), under(n, 'commander', 'Hatch_FR'), sat('gunner', 'Turret', [0, t.hi[1] - 1.12, t.mid[2] - 0.1], { door: 'Hatch_R' }), ...troops(0.62, r.hi[1] - 1.05, [0.55, 0, -0.55].map((q) => r.mid[2] + q), 'Hatch_R')]; },
  scout: (n) => { const t = n('Turret'); return [under(n, 'driver', 'Hatch_FL'), under(n, 'commander', 'Hatch_FR'), sat('gunner', 'Turret', [0, t.hi[1] - 1.12, t.mid[2] - 0.1], { door: 'Hatch_FL' })]; },
  mrap: (n) => { const f = n('Door_FL'), r = n('Door_R'), t = n('Turret'), y = f.lo[1] + 0.32; return [sat('driver', 'Body', [f.mid[0] * 0.5, y, f.mid[2]], { door: 'Door_FL' }), sat('commander', 'Body', [-f.mid[0] * 0.5, y, f.mid[2]], { door: 'Door_FR' }), sat('gunner', 'Turret', [0, y - 0.32, t.mid[2] - 0.15], { pose: 'stand', door: 'Door_R' }), ...troops(f.mid[0] * 0.62, y, [0.6, 1.2, 1.8].map((q) => r.mid[2] + q), 'Door_R')]; },
  apc: (n) => { const t = n('Hatch_Commander'); return [under(n, 'driver', 'Hatch_Driver'), sat('gunner', 'Turret', [0, t.hi[1] - 1.05, t.mid[2]], { door: 'Hatch_Commander' })]; },
  halftrack: (n) => { const b = n('Seat_BenchL'), t = n('Turret'); return [sat('gunner', 'Turret', [0, b.lo[1], t.mid[2] - 0.45], { pose: 'stand', door: 'Door_R' })]; },
  lander: (n) => { const w = n('Windshield'), f = n('Door_FR'), exit = [f.hi[0] + 0.55, f.lo[1], f.mid[2]]; return [[1, 'driver'], [-1, 'gunner']].map(([m, role]) => sat(role, 'Body', [w.mid[0] + m * 0.4, w.lo[1] - 0.2, w.hi[2] - 1.15], { door: 'Door_FR', exit })); }, // out onto the vehicle deck
  walker: (n) => [under(n, 'driver', 'Hatch', 'Turret', 1.0)],
  motorbike: (n) => { const s = n('Seat'), l = s.hi[2] - s.lo[2], c = n('Sidecar'), y = s.hi[1] - 0.03; return [sat('driver', 'Body', [0, y - 0.02, s.hi[2] - l * 0.27], { pose: 'ride' }), sat('passenger', 'Body', [0, y, s.hi[2] - l * 0.72], { pose: 'ride' }), ...(c ? [sat('passenger', 'Sidecar', [c.mid[0], c.lo[1] + 0.4, c.lo[2] + (c.hi[2] - c.lo[2]) * 0.35])] : [])]; },
};

const DOOR = /^(door|hatch|canopy|ramp)$/, NOT = /^(Trunk|Water_|Container|Door_B[LR]|Door_T[LR]$|Hatch_Rear|Ramp_Upper)/, PERSON = 0.25;
/** The ground round a vehicle: `walk` finds the nearest spot to `p` where somebody can stand, going away along [x, z]. */
export function ground(out) {
  const walls = [];
  const solid = (base) => (walls[base] ??= (() => { const b = []; for (const n of out) if (!n.seat && !n.cargo) each(n, (t) => { const ys = t.map((p) => p[1]); if (Math.max(...ys) > base + 0.3 && Math.min(...ys) < base + 1.7) b.push([Math.min(t[0][0], t[1][0], t[2][0]), Math.max(t[0][0], t[1][0], t[2][0]), Math.min(t[0][2], t[1][2], t[2][2]), Math.max(t[0][2], t[1][2], t[2][2])]); }); return b; })());
  const clear = ([x, y, z]) => !solid(y).some((b) => b[0] < x + PERSON && b[1] > x - PERSON && b[2] < z + PERSON && b[3] > z - PERSON);
  const walk = (p, [ox, oz]) => { for (const [o, a] of STEPS) { const q = [p[0] + ox * o + oz * a, p[1], p[2] + oz * o + ox * a]; if (clear(q)) return q; } return p; };
  return { walk };
}
/** The way outside from every place: its door, unless it has one, and the nearest spot beside that door where somebody can stand. */
function exits(list, out, { on, half }) {
  const water = on === 'water', doors = out.filter((n) => DOOR.test(n.part) && (n.hinge || n.slide || n.joint) && (!NOT.test(n.name) || n.parent === 'Turret')).map((n) => ({ n, ...extent(n) })), found = new Map(), { walk } = ground(out);
  for (const { seat: s, pivot: p } of list) {
    const d = s.door === false ? null : s.door ? doors.find((q) => q.n.name === s.door) : doors.reduce((b, q) => { const l = Math.hypot(q.mid[0] - p[0], q.mid[1] - p[1] - 0.3, q.mid[2] - p[2]); return l < (b?.l ?? 1e9) ? { ...q, l } : b; }, null); s.door = d?.n.name;
    if (s.exit) continue; const top = d && /hatch|canopy/.test(d.n.part), way = [top || !d ? p[0] : d.mid[0], d?.mid[0] ?? 0].find((v) => Math.abs(v) > 0.05) ?? 1, m = Math.sign(way), key = d ? d.n.name + (top ? m : '') : `${m} ${p[2].toFixed(1)}`;
    if (!found.has(key)) found.set(key, (() => {
      if (water && !d) return s.pose === 'stand' ? p : [0, p[1] - 0.45, p[2]]; // on board: they get up and walk
      const y = water ? d.lo[1] : 0, across = d && !top && (d.n.part === 'ramp' || d.hi[0] - d.lo[0] > d.hi[2] - d.lo[2]);
      if (across) { const s1 = Math.sign(d.mid[2]) || 1; return walk([d.mid[0], y, (s1 > 0 ? d.hi[2] : d.lo[2]) + s1 * (0.4 + (d.n.part === 'ramp' ? d.hi[1] - d.lo[1] : 0))], [0, s1]); }
      const side = d && !top, x = side ? Math.max(Math.abs(d.lo[0]), Math.abs(d.hi[0])) + 0.35 : s.pose === 'ride' ? Math.abs(p[0]) + 0.45 : on === 'air' ? 0.9 : half + 0.3; return walk([m * x, y, side || d?.n.part === 'hatch' ? d.mid[2] : p[2]], [m, 0]);
    })());
    s.exit = found.get(key);
  }
}
const STEPS = Array.from({ length: 41 }, (_, i) => Array.from({ length: 31 }, (_, j) => [i * 0.15, (j - 15) * 0.3])).flat().sort((a, b) => a[0] + Math.abs(a[1]) * 1.1 - b[0] - Math.abs(b[1]) * 1.1);

/** The last step of a build: all places of a finished vehicle, named, with their way out. Drawn ones first, then the crew nobody sees. */
export function seating(out, d, vehicle) {
  const list = out.filter((n) => n.seat), box = (name) => { const n = out.find((q) => q.name === name); return n && extent(n); }, add = ({ parent, p, ...s }) => list.push({ name: '', parent, pivot: p, part: 'place', seat: s, prims: {}, tris: 0 });
  for (const n of out) if (n.part === 'seat' && n.tris && d.shape !== 'motorbike') cushions(n).forEach((c, i) => { const r = roleOf(n.name); add({ parent: n.name === 'Bench' ? 'Body' : n.parent, p: c.p, role: r === 'driver' && i ? 'passenger' : r, pose: 'sit', turn: c.turn, door: doorOf(n, c.p, out) }); });
  for (const c of CREW[d.shape]?.(box) ?? []) add(c);
  if (!list.length) return []; const mm = (q) => q.map((v) => +v.toFixed(3) + 0), towed = (n) => n.parent === 'Trailer' || n.parent.endsWith('_T');
  list.sort((a, b) => towed(a) - towed(b) || (b.seat.role === 'driver') - (a.seat.role === 'driver') || Math.round((b.pivot[2] - a.pivot[2]) * 20) || b.pivot[0] - a.pivot[0]);
  for (let i = list.length - 1; i > 0; i--) if (list.slice(0, i).some((q) => Math.hypot(...q.pivot.map((v, a) => v - list[i].pivot[a])) < 0.3)) list.splice(i, 1); // squeezed flat by a slider: no room, no place
  exits(list, out, { on: vehicle?.on === 'tracks' ? 'road' : vehicle?.on, half: d.width / 2 }); const used = {};
  for (const n of list) { const T = towed(n) ? '_T' : '', r = n.seat.role, base = r === 'passenger' || r === 'crew' ? 'Place' : `Place_${r[0].toUpperCase()}${r.slice(1)}`, i = (used[base + T] = (used[base + T] ?? 0) + 1); n.name = base + (base === 'Place' || i > 1 ? `_${i}` : '') + T; n.pivot = mm(n.pivot); n.seat.turn = +clamp(n.seat.turn, -Math.PI, Math.PI).toFixed(4); n.seat.exit = mm(n.seat.exit); if (!n.seat.door) delete n.seat.door; }
  return list;
}
