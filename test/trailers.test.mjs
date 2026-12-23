import test from 'node:test';
import { assert, buildCar, TYPES, types, others } from './helpers.mjs';
import { OPTIONS } from '../core/presets.js';
import { BALL } from '../core/hitched.js'; import { coupleHeight } from '../core/trailers.js'; import { place } from '../core/joints.js';

const make = (type, set = {}, more) => buildCar({ type, era: TYPES[type].home ?? '90s', set, ...more }), node = (c, name) => c.nodes.find((n) => n.name === name);
const each = (n, fn) => { for (const p of Object.values(n.prims)) for (let i = 0; i < p.pos.length; i += 3) fn(p.pos[i] + n.pivot[0], p.pos[i + 1] + n.pivot[1], p.pos[i + 2] + n.pivot[2]); };
const tractors = types.filter((t) => TYPES[t].own?.load === 'fifth'), semis = others.filter((t) => TYPES[t].shape === 'semitrailer'), small = ['cartrailer', 'caravan', 'boattrailer', 'carhauler'];

test('any tractor fits under any semi-trailer', () => {
  assert.equal(tractors.length, 6); assert.equal(semis.length, 7);
  for (const s of semis) { const c = make(s), pin = node(c, 'Kingpin'); assert.equal(c.vehicle.coupling.type, 'kingpin', s); assert.ok(Math.abs(pin.pivot[1] - coupleHeight(0.5)) < 1e-6, s); }
  for (const t of tractors) { const y = node(make(t, { trailer: 'none' }), 'FifthWheel').pivot[1]; assert.ok(Math.abs(y - coupleHeight(0.5)) < 0.02, `${t}: ${y}`); }
});
test('a hitched trailer turns about its kingpin and clears the cab', () => {
  for (const t of tractors) for (const trailer of Object.keys(OPTIONS.trailer).filter((q) => q !== 'none')) {
    const c = make(t, { trailer }), T = node(c, 'Trailer'), id = `${t} with ${trailer}`; assert.ok(T?.bend && c.stats.openEdges === 0, id); assert.ok(c.stats.tris < 14000, `${id}: ${c.stats.tris}`);
    const kin = (n) => { while (n) { if (n.name === 'Trailer') return true; n = node(c, n.parent); } return false; };
    assert.equal(c.nodes.filter((n) => n.wheel && kin(n)).length, c.design.us ? 4 : 6, id); // wheels, not tyres
    let cab = 9; for (const n of c.nodes) if (!kin(n) && /^(Sleeper|Stack_.|Door_F.|RearWindow|Spare)$/.test(n.name)) each(n, (x, y, z) => { if (y > T.pivot[1] + 0.2) cab = Math.min(cab, z); });
    let reach = 0; for (const n of c.nodes) if (kin(n)) each(n, (x, y, z) => { if (y > T.pivot[1] + 0.2 && z > T.pivot[2]) reach = Math.max(reach, Math.hypot(x, z - T.pivot[2])); });
    assert.ok(reach < cab - T.pivot[2] + 0.35, `${id}: corner ${reach.toFixed(2)}, cab ${(cab - T.pivot[2]).toFixed(2)}`); // the outermost corner passes beside the cab's rounded one
    let straight = -9; for (const n of c.nodes) if (kin(n)) each(n, (x, y, z) => { if (y > T.pivot[1] + 0.2) straight = Math.max(straight, z); }); assert.ok(straight < cab - 0.05, `${id}: ${straight.toFixed(2)} against ${cab.toFixed(2)}`);
  }
});
test('what a car pulls hangs on a ball and stands on its jockey wheel', () => {
  for (const t of small) { const c = make(t); assert.equal(c.vehicle.coupling.type, 'ball', t); assert.equal(c.vehicle.coupling.at[1], BALL, t); assert.ok(c.vehicle.coupling.at[2] > c.design.length / 2 - 0.2, t); let low = 9; each(node(c, 'Jockey'), (x, y) => { low = Math.min(low, y); }); assert.ok(Math.abs(low) < 0.02, `${t}: ${low}`); }
});
test('ramps reach the ground', () => {
  for (const t of ['lowsemi', 'carsemi', 'carhauler']) for (const s of ['L', 'R']) { const n = node(make(t), `Ramp_${s}`), a = n.hinge.max; let low = 9; each(n, (x, y, z) => { const dy = y - n.pivot[1], dz = z - n.pivot[2]; low = Math.min(low, n.pivot[1] + dy * Math.cos(a) - dz * Math.sin(a)); }); assert.ok(Math.abs(low) < 0.13, `${t}: ${low.toFixed(3)}`); }
});
test('the car trailers take a car', () => {
  const car = make('sedan', {}, { era: '80s' }).design; for (const t of ['carhauler', 'carsemi', 'lowsemi']) { const h = make(t).vehicle.hold; assert.ok(h.width > car.width - 0.05 && h.front - h.rear > car.length - 0.2, `${t}: ${JSON.stringify(h)}`); if (h.height) assert.ok(h.height > car.height, t); }
});
test('a tipper goes up on a ram that stays in one piece', () => {
  const c = make('dumpsemi'), len = node(c, 'Cylinder_Tub').length + node(c, 'Rod_Tub').length; for (const Tub of [0, -0.3, -0.75]) { const q = place(c, { Tub }), a = q.Cylinder_Tub.p, b = q.Rod_Tub.p; assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) < len - 0.05, `${Tub}`); }
});
test('seats stay inside a lorry cab', () => {
  for (const t of types.filter((q) => TYPES[q].screenBase < 0 && TYPES[q].own?.load)) { const c = make(t); let door = 9, seat = 9; each(node(c, 'Door_FL'), (x, y, z) => { door = Math.min(door, z); }); each(node(c, 'Seat_FL'), (x, y, z) => { seat = Math.min(seat, z); }); assert.ok(seat > door - 0.08, `${t}: ${seat.toFixed(2)} behind ${door.toFixed(2)}`); }
});
test('the fifties have fins, chrome spears and covered wheels', () => {
  const c = make('fincruiser'), bare = make('fincruiser', { fin: 0, spear: 'none', skirts: 'none' }); assert.ok(node(c, 'Skirt_L') && !node(bare, 'Skirt_L')); assert.ok(c.stats.tris > bare.stats.tris + 200); assert.ok(c.bounds.max[1] >= bare.bounds.max[1] - 1e-6);
  for (const t of types.filter((q) => !TYPES[q].home)) assert.equal(buildCar({ type: t, era: '50s' }).stats.openEdges, 0, t);
  for (const t of ['pickup', 'van']) assert.equal(buildCar({ type: t, era: '50s', set: { fin: 0.36, skirts: 'covers', spear: 'spear' } }).stats.openEdges, 0, t);
});

/** Points all over a part, no further than 8 cm apart. */
const all = (n, fn) => { for (const g of Object.values(n.prims)) for (let t = 0; t < g.idx.length; t += 3) { const P = [0, 1, 2].map((k) => [0, 1, 2].map((a) => g.pos[g.idx[t + k] * 3 + a] + n.pivot[a])), N = Math.ceil(Math.max(...P.map((p, i) => Math.hypot(...p.map((v, a) => v - P[(i + 1) % 3][a])))) / 0.08); for (let i = 0; i <= N; i++) for (let j = 0; i + j <= N; j++) fn(...[0, 1, 2].map((a) => (P[0][a] * i + P[1][a] * j + P[2][a] * (N - i - j)) / N)); } };
const towers = types.filter((t) => 'tow' in make(t).design), kin = (c, n) => { while (n) { if (n.name === 'Trailer') return true; n = node(c, n.parent); } return false; };
test('every ordinary car has a tow ball at the same height, lorries have none', () => {
  assert.ok(towers.length > 50); assert.ok(!towers.some((t) => TYPES[t].own?.load === 'fifth'));
  for (const t of towers) for (const lod of [0, 1, 2]) {
    const c = make(t, { tow: 'ball' }, { lod }), plain = make(t, {}, { lod }), B = node(c, 'TowBall'), id = `${t} LOD${lod}`; assert.ok(Math.abs(B.pivot[1] - BALL) < 1e-6, id); assert.deepEqual(c.coupling.at, [0, BALL, +B.pivot[2].toFixed(3)], id);
    let tail = 9; for (const n of plain.nodes) each(n, (x, y, z) => { if (y < 0.95) tail = Math.min(tail, z); }); assert.ok(Math.abs(tail - B.pivot[2] - 0.13) < 0.01, `${id}: ball ${(tail - B.pivot[2]).toFixed(3)} m behind the car`); assert.ok(c.stats.tris - plain.stats.tris < 200 && c.stats.openEdges === 0, id);
  }
});
test('a towed trailer stands on the road, keeps its own parts and swings clear of the car', () => {
  for (const [i, t] of towers.entries()) for (const [j, tow] of ['trailer', 'caravan', 'boat', 'hauler'].entries()) {
    const lod = (i + j) % 3, set = i % 4 === 0 ? { tow, lift: 0.4, oversize: 1.3 } : { tow }, c = make(t, set, { lod }), plain = make(t, { ...set, tow: 'none' }, { lod }), id = `${t} with ${tow}, LOD${lod}`, T = node(c, 'Trailer');
    assert.equal(new Set(c.nodes.map((n) => n.name)).size, c.nodes.length, id); assert.deepEqual(c.nodes.filter((n) => !kin(c, n) && n.name !== 'TowBall').map((n) => [n.name, n.tris]), plain.nodes.map((n) => [n.name, n.tris]), `${id}: the car itself stays as it was`);
    assert.equal(c.joints?.length, plain.joints?.length, id); assert.ok(c.stats.tris - plain.stats.tris < [3400, 1850, 950][lod], `${id}: ${c.stats.tris - plain.stats.tris} more`);
    const W = c.nodes.filter((n) => n.wheel && kin(c, n)); assert.equal(W.length, tow === 'hauler' ? 4 : 2, id); for (const n of W) assert.ok(Math.abs(n.pivot[1] - n.wheel.radius) < 1e-6, `${id}: ${n.name} on the road`);
    if (lod) continue; // now from above and behind: nothing on the trailer may come further forward than the car's tail is at that spot
    const back = new Map(), cart = [], slot = (x, y) => Math.round(x / 0.09) * 1000 + Math.round(y / 0.09), zb = T.pivot[2];
    for (const n of c.nodes) if (kin(c, n)) { if (n.name !== 'Coupling_T') all(n, (x, y, z) => z > zb - 3 && cart.push([x, y, z - zb])); } else if (n.name !== 'TowBall') all(n, (x, y, z) => { if (z < zb + 1.3) back.set(slot(x, y), Math.min(back.get(slot(x, y)) ?? 9, z - zb)); });
    for (const q of [0, 0.55, T.bend.max]) { const s = Math.sin(q), k = Math.cos(q); let worst = -9; for (const [x, y, z] of cart) worst = Math.max(worst, z * k - x * s - (back.get(slot(x * k + z * s, y)) ?? 9)); assert.ok(worst < 0, `${id} at ${q}: ${worst.toFixed(2)} m into the car`); }
  }
});
