// Boats: afloat at y = 0, whole below the water and above it, their screws wet and their floors dry.
import test from 'node:test';
import { assert, buildCar, TYPES, CONTROLS, sound, rng } from './helpers.mjs';
import { limits } from '../core/presets.js'; import { cycle, depth } from '../core/joints.js';
const boats = Object.keys(TYPES).filter((t) => TYPES[t].build === 'water'), make = (type, more) => buildCar({ type, era: TYPES[type].home, ...more });
/** Water pushed aside: the closed hull below y = 0, in cubic metres, from its triangles cut at the surface. */
function displaced(car) {
  const g = car.nodes.find((n) => n.name === 'Body'); let v = 0; // columns under the water, counted down through every face of the hull
  const S = 0.1, seen = new Map(), lid = new Map(); for (const [mat, q] of Object.entries(g.prims)) if (['Paint', 'Paint2', 'Antifoul', 'Tallow', 'Tarred'].includes(mat)) for (let t = 0; t < q.idx.length; t += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => [0, 1, 2].map((x) => q.pos[q.idx[t + k] * 3 + x])), D = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]); if (Math.abs(D) < 1e-7) continue;
    for (let x = Math.ceil(Math.min(a[0], b[0], c[0]) / S - 0.5); (x + 0.5) * S <= Math.max(a[0], b[0], c[0]); x++) for (let z = Math.ceil(Math.min(a[2], b[2], c[2]) / S - 0.5); (z + 0.5) * S <= Math.max(a[2], b[2], c[2]); z++) { const X = (x + 0.5) * S, Z = (z + 0.5) * S, u = ((b[2] - c[2]) * (X - c[0]) + (c[0] - b[0]) * (Z - c[2])) / D, w = ((c[2] - a[2]) * (X - c[0]) + (a[0] - c[0]) * (Z - c[2])) / D; if (u < 0 || w < 0 || u + w > 1) continue; const y = u * a[1] + w * b[1] + (1 - u - w) * c[1], k = `${x},${z}`; if (y < (seen.get(k) ?? 0)) seen.set(k, y); if (y > (lid.get(k) ?? -9)) lid.set(k, y); }
  }
  for (const [k, y] of seen) v += ((car.vehicle.dive ? Math.min(0, lid.get(k)) : 0) - y) * S * S; return v; // a submarine's sides close again under water
}
test('a boat is as long, wide, tall and deep as it says, on every size', () => {
  const r = rng(11); for (const type of boats) for (let i = 0; i < 40; i++) {
    const set = 'push' in TYPES[type] ? { push: 'none' } : {}; if (i) for (const [, k] of CONTROLS) if (k in TYPES[type]) { const [lo, hi] = limits(type, k); set[k] = r() < 0.4 ? (r() < 0.5 ? lo : hi) : lo + (hi - lo) * r(); }
    const c = make(type, { set, lod: i % 3 }), id = JSON.stringify({ type, set }), d = c.design; sound(c, id); const [a, b] = [c.bounds.min, c.bounds.max];
    assert.ok(Math.abs(b[2] - a[2] - d.length) < 0.25, `${id} is ${b[2] - a[2]} long`); assert.ok(Math.abs(a[1] + d.draught) < 0.06, `${id} reaches ${a[1]} down`); assert.ok(Math.abs(b[1] - d.height) < 0.15, `${id} reaches ${b[1]} up`);
  }
});
test('it weighs about what the water it pushes aside weighs', () => {
  for (const type of boats) { const c = make(type), v = displaced(c) * 1025; assert.ok(Math.abs(v / c.vehicle.mass - 1) < 0.08, `${type} weighs ${c.vehicle.mass} kg and floats ${Math.round(v)} kg`); assert.equal(c.vehicle.on, 'water'); assert.equal(c.vehicle.draught, c.design.draught); }
});
test('screws stay under water, seats above it, and all that sails keeps one beat', () => {
  for (const type of boats) { const c = make(type), screws = c.nodes.filter((n) => n.part === 'propeller'); if (type === 'barge') { assert.equal(screws.length, 0); continue; } assert.ok(screws.length || c.nodes.some((n) => n.part === 'yard'), `${type} has nothing to move it`); for (const n of screws) assert.ok(n.spin && n.run && n.pivot[1] < -0.2, `${type} ${n.name} at ${n.pivot[1]}`); for (const n of c.nodes) if (/^Seat/.test(n.name)) assert.ok(n.pivot[1] > 0.1, `${type} ${n.name}`);
    const turning = c.nodes.filter((n) => n.cycle); assert.ok(turning.length); for (const n of turning) { assert.equal(n.cycle.length, c.vehicle.dive || /^(Crane|Jib|Hook)_[AB]$/.test(n.name) ? 16 : 8, n.name); assert.equal(n.cycle[0], 0); } assert.ok(Object.values(cycle(c, 2.5)).some(Boolean)); }
});
test('the pirate ship has twelve guns that run out one side at a time, and sails that clear the deck', () => {
  const c = make('pirate'), guns = c.nodes.filter((n) => n.part === 'cannon'), at = (beat, m) => { const a = cycle(c, beat); return guns.filter((n) => Math.sign(n.pivot[0]) === m && a[n.name] < -0.1).length; }; assert.equal(guns.length, 12); assert.equal(at(2, 1), 6); assert.equal(at(2, -1), 0); assert.equal(at(5, -1), 6); assert.equal(at(5, 1), 0);
  for (const n of c.nodes) if (n.part === 'yard') { let low = Infinity; for (const g of Object.values(n.prims)) for (let i = 1; i < g.pos.length; i += 3) low = Math.min(low, g.pos[i] + n.pivot[1]); assert.ok(low > 5.5, `${n.name} hangs down to ${low}`); }
});
test('the ferry takes an eighteen-wheeler, keeps her lanes free on every size, and her ramps come down to the quay', () => {
  const H0 = make('ferry').vehicle.hold, rig = buildCar({ type: 'eurorig', era: '90s' }).bounds, bus = make('citybus').bounds; assert.ok(H0.height > rig.max[1] + 0.3 && H0.front - H0.rear > 2 * (rig.max[2] - rig.min[2])); assert.ok(H0.width > (bus.max[0] - bus.min[0]) * 2.7);
  const d = TYPES.ferry; for (const q of [{}, ...[0.8, 1.25].flatMap((l) => [0.8, 1.25].flatMap((w) => [0.8, 1.25].map((h) => ({ length: d.length * l, width: d.width * w, height: d.height * h }))))]) {
    const c = make('ferry', { set: q }), H = c.vehicle.hold, id = JSON.stringify(q); for (const n of c.nodes) for (const g of Object.values(n.prims)) for (let i = 0; i < g.pos.length; i += 3) { const [x, y, z] = [0, 1, 2].map((a) => g.pos[i + a] + n.pivot[a]); assert.ok(!(Math.abs(x) < H.width / 2 - 0.02 && y > H.floor + 0.04 && y < H.floor + H.height - 0.02 && z < H.front && z > H.rear), `${id}: ${n.name} stands in the lanes at ${[x, y, z].map((v) => v.toFixed(2))}`); }
    for (const s of ['F', 'R']) { const n = c.nodes.find((x) => x.name === `Ramp_${s}`), a = n.hinge.max; let low = Infinity, far = 0; for (const g of Object.values(n.prims)) for (let i = 0; i < g.pos.length; i += 3) { const [, y, z] = [g.pos[i], g.pos[i + 1], g.pos[i + 2]]; low = Math.min(low, n.pivot[1] + y * Math.cos(a) - z * Math.sin(a)); far = Math.max(far, Math.abs(y * Math.sin(a) + z * Math.cos(a))); } assert.ok(low > 0.1 && low < 1.4, `${id}: ramp ${s} ends ${low.toFixed(2)} above the water`); assert.ok(far > 3.5); }
  }
});
test('at periscope depth nothing solid looks out of the water but the masts', () => {
  for (const q of [0.8, 1, 1.25]) { const c = make('submarine', { set: { height: TYPES.submarine.height * q } }), D = c.vehicle.dive, a = cycle(c, 8); assert.equal(depth(0).down, 0); assert.equal(depth(8).down, 1); assert.equal(depth(15.5).down, 0); assert.ok(depth(3).tip > 0 && depth(12).tip < 0);
    const topOf = (n) => { let y = -Infinity; for (const g of Object.values(n.prims)) for (let i = 1; i < g.pos.length; i += 3) y = Math.max(y, g.pos[i] + n.pivot[1]); return y; }, by = Object.fromEntries(c.nodes.map((n) => [n.name, n]));
    const scope = topOf(by.Periscope_Head) + a.Periscope - D; assert.ok(scope > 0.4 && scope < 1.3, `the periscope is ${scope.toFixed(2)} above the water`);
    const g = by.Body.prims.Paint; let sail = -Infinity; for (let i = 1; i < g.pos.length; i += 3) sail = Math.max(sail, g.pos[i]); assert.ok(sail < D - 1, `her sail reaches ${sail}, she dives ${D}`); }
});
test('the container ship lands boxes on the quay without knocking into her own stacks, on every size', () => {
  const T = TYPES.containership; for (const l of [0.8, 1, 1.25]) for (const w of [0.8, 1, 1.25]) for (const h of [0.8, 1, 1.25]) {
    const c = make('containership', { set: { length: T.length * l, width: T.width * w, height: T.height * h } }), by = Object.fromEntries(c.nodes.map((n) => [n.name, n])), id = `${l}/${w}/${h}`; let high = 0, side = 0;
    for (const n of c.nodes) if (/^Bay_/.test(n.name)) for (const g of Object.values(n.prims)) for (let i = 0; i < g.pos.length; i += 3) { side = Math.max(side, Math.abs(g.pos[i] + n.pivot[0])); high = Math.max(high, g.pos[i + 1] + n.pivot[1]); }
    assert.ok(side <= c.design.width / 2 + 0.01, `${id}: the boxes stick out over the side`); assert.ok(by.Bay_5, `${id}: too few bays`);
    for (const s of ['A', 'B']) { const post = by[`Crane_${s}`].pivot, F = by[`Jib_${s}`].pivot, tip = by[`Hoist_${s}`].pivot, load = by[`Load_${s}`].pivot, other = by[`Crane_${s === 'A' ? 'B' : 'A'}`].pivot; let low = Infinity; // load: the middle of the box's top
      for (let b = 0; b < 16; b += 0.125) { const a = cycle(c, b), turn = a[`Crane_${s}`], up = -a[`Jib_${s}`], R = tip[2] - F[2], reach = F[2] - post[2] + R * Math.cos(up), y = load[1] + R * Math.sin(up) + a[`Hook_${s}`] - 2.59; low = Math.min(low, y);
        const rim = [-1.22, 1.22].flatMap((x) => [-6.1, -3, 0, 3, 6.1].map((z) => [x * Math.cos(turn) + (reach + z) * Math.sin(turn), post[2] - x * Math.sin(turn) + (reach + z) * Math.cos(turn)]));
        for (const [x, z] of rim) { if (turn > 0.001 && y < high + 0.1) assert.ok(x > c.design.width / 2 + 0.3, `${id}: box ${s} hits a stack at beat ${b}`); assert.ok(Math.hypot(x - other[0], z - other[2]) > 1.6, `${id}: box ${s} hits the other crane at beat ${b}`); } }
      assert.ok(low > 1.5 && low < 4, `${id}: box ${s} comes down to ${low}`); }
  }
});
test('twenty-four oars pull together: blades go aft under the water and forward above it, on every size', () => {
  const T = TYPES.longship; for (const l of [0.8, 1, 1.25]) for (const w of [0.8, 1, 1.25]) for (const h of [0.8, 1, 1.25]) {
    const c = make('longship', { set: { length: T.length * l, width: T.width * w, height: T.height * h } }), oars = c.nodes.filter((n) => n.part === 'oar'), id = `${l}/${w}/${h}`; assert.equal(oars.length, 24); assert.equal(new Set(oars.map((n) => n.run)).size, 1);
    for (const n of oars) { const a = n.spin.axis; assert.ok(Math.abs(Math.hypot(...a) - 1) < 0.001); let tip = [0, 0, 0]; for (const g of Object.values(n.prims)) for (let i = 0; i < g.pos.length; i += 3) if (Math.abs(g.pos[i]) > Math.abs(tip[0]) && g.pos[i] * n.pivot[0] > 0) tip = [g.pos[i], g.pos[i + 1], g.pos[i + 2]];
      const at = (t) => { const C = Math.cos(t), S = Math.sin(t), q = a[0] * tip[0] + a[1] * tip[1] + a[2] * tip[2], x = [a[1] * tip[2] - a[2] * tip[1], a[2] * tip[0] - a[0] * tip[2], a[0] * tip[1] - a[1] * tip[0]]; return tip.map((v, i) => v * C + x[i] * S + a[i] * q * (1 - C) + n.pivot[i]); }; let low = null, top = null; for (let b = 0; b < 2; b += 0.05) { const p = at(b * n.run), z = at((b + 0.05) * n.run)[2] - p[2]; if (!low || p[1] < low[0]) low = [p[1], z]; if (!top || p[1] > top[0]) top = [p[1], z]; }
      assert.ok(low[0] < -0.2 && low[1] < 0, `${id} ${n.name}: lowest at ${low}`); assert.ok(top[0] > 0.2 && top[1] > 0, `${id} ${n.name}: highest at ${top}`); }
  }
});
test('what keeps turning comes to rest by the shortest way', () => { const c = make('longship'), n = c.nodes.find((q) => q.part === 'oar'); assert.ok(Math.abs(cycle(c, 6.4, 0.5)[n.name]) <= Math.PI / 2 + 0.001); assert.equal(Math.abs(cycle(c, 6.4, 0)[n.name]), 0); });
/** Every corner of a node, moved `at` along a slide. */
const corners = function* (n, [dx, dy, dz] = [0, 0, 0]) { for (const g of Object.values(n.prims)) for (let i = 0; i < g.pos.length; i += 3) yield [g.pos[i] + n.pivot[0] + dx, g.pos[i + 1] + n.pivot[1] + dy, g.pos[i + 2] + n.pivot[2] + dz]; };
const sizes = (type) => { const T = TYPES[type]; return [0.8, 1, 1.25].flatMap((l) => [0.8, 1, 1.25].flatMap((w) => [0.8, 1, 1.25].map((h) => ({ length: T.length * l, width: T.width * w, height: T.height * h })))); };
test('the trawler hauls her net out of the sea between the walls of her ramp, and its rope never parts', () => {
  for (const set of sizes('trawler')) { const c = make('trawler', { set }), id = JSON.stringify(set), by = Object.fromEntries(c.nodes.map((n) => [n.name, n])), N = by.Net, u = N.joint.axis, along = (n, q) => [...corners(n, u.map((a) => a * q))]; const wide = Math.max(...along(N, 0).map((p) => Math.abs(p[0])));
    let wall = Infinity; for (const mat of ['Paint', 'Paint2']) for (let g = by.Body.prims[mat], i = 0; i < g.pos.length; i += 3) if (g.pos[i + 2] < -c.design.length / 2 + 2 && g.pos[i + 1] > 0.4) wall = Math.min(wall, Math.abs(g.pos[i])); assert.ok(wide < wall, `${id}: the net is ${wide} wide, the ramp ${wall}`);
    const low = Math.min(...[0, 1, 2, 3, 4, 5, 6, 7].map((b) => Math.min(...along(N, cycle(c, b).Net).map((p) => p[1])))); assert.ok(low < -0.4, `${id}: the net only gets down to ${low}`);
    for (let b = 0; b < 8; b += 0.25) { const a = cycle(c, b), f = (p) => p[1] * u[1] + p[2] * u[2], ends = (n, q) => { const v = along(n, q).map(f); return [Math.min(...v), Math.max(...v)]; }, warp = ends(by.Warp, a.Warp), rest = ends(by.Warp, 0); assert.ok(ends(N, a.Net)[1] > warp[0] - 0.01, `${id}: the rope leaves the net at beat ${b}`); assert.ok(warp[1] > rest[0] - 0.01, `${id}: the rope leaves the block at beat ${b}`); } }
});
test('a pusher sees over her barge once her wheelhouse is up, and leaves the barge behind when told to', () => {
  const c = make('pusher'), alone = make('pusher', { set: { push: 'none' } }), B = c.nodes.find((n) => n.name === 'Barge'), own = make('barge', { set: { freight: 'coal' } }); assert.ok(B); assert.ok(!alone.nodes.some((n) => n.name === 'Barge' || /_T$/.test(n.name))); assert.equal(c.vehicle.mass, alone.vehicle.mass); assert.ok(!c.nodes.some((n) => /_T$/.test(n.name) && (n.joint || n.cycle || n.run)));
  const z = [...corners(B)].map((p) => p[2]), front = Math.max(...[...corners(alone.nodes.find((n) => n.name === 'Push_Knees'))].map((p) => p[2])); assert.ok(Math.min(...z) - front > 0 && Math.min(...z) - front < 0.05); assert.ok(Math.abs(Math.max(...z) - Math.min(...z) - TYPES.barge.length) < 0.1); assert.equal(c.vehicle.coupling.at[1], own.vehicle.coupling.at[1]);
  for (const set of sizes('pusher')) { const q = make('pusher', { set }), W = q.nodes.find((n) => n.name === 'Wheelhouse'); assert.ok(W.joint.slide && Math.max(...W.cycle) <= W.joint.max + 1e-9); const seat = q.nodes.find((n) => n.name === 'Seat_Skipper'); if (seat) assert.equal(seat.parent, 'Wheelhouse'); assert.ok(W.pivot[1] + 1.2 > TYPES.barge.height, JSON.stringify(set)); }
});
test('hatches slide under their neighbours and never off the barge; the yacht knows how far she heels', () => {
  const c = make('barge', { set: { freight: 'covered' } }), H = c.nodes.filter((n) => n.part === 'hatch'), L = c.design.length / 2; assert.equal(H.length, 6); for (const n of H) if (n.cycle) for (const q of n.cycle) for (const [, , z] of corners(n, [0, 0, q])) assert.ok(Math.abs(z) < L);
  const y = make('yacht'); assert.ok(y.vehicle.heel > 0.1 && y.vehicle.heel < 0.5); let edge = Infinity; for (const [x, h, z] of corners(y.nodes.find((n) => n.name === 'Body'))) if (x > y.design.width / 2 - 0.05 && h > 0.9) edge = Math.min(edge, h * Math.cos(y.vehicle.heel) - x * Math.sin(y.vehicle.heel)); assert.ok(edge > 0.2, `her rail comes down to ${edge}`);
});
