/** People: who sits where, through which door they get out, and whether there is room to stand outside it. */
import test from 'node:test'; import assert from 'node:assert/strict';
import { buildCar } from '../core/car.js'; import { TYPES, CONTROLS, limits } from '../core/presets.js'; import { toGLB, vehicleData } from '../core/glb.js';

const make = (type, more = {}) => buildCar({ type, era: TYPES[type].home ?? '90s', seed: 0, set: {}, ...more }), types = Object.keys(TYPES);
const EMPTY = new Set(['boxcar', 'gondola', 'hopper', 'tankcar', 'flatcar', 'minecart', 'wheelbarrow', 'handcart', 'haywagon', 'farmtrailer', 'trolley', 'boxsemi', 'curtainsemi', 'flatsemi', 'tanksemi', 'dumpsemi', 'lowsemi', 'carsemi', 'cartrailer', 'boattrailer', 'carhauler', 'barge']), PULLED = new Set(['coach', 'caravan']); // nobody rides in these; nobody drives these
/** How many faces reach into the space somebody needs at `p`: 0.4 m wide, from knee to head. */
function crowd(car, [x, y, z]) {
  let hits = 0; const inside = (a) => Math.abs(a[0] - x) < 0.2 && Math.abs(a[2] - z) < 0.2 && a[1] > y + 0.35 && a[1] < y + 1.65;
  for (const n of car.nodes) for (const q of Object.values(n.prims)) for (let i = 0; i < q.idx.length; i += 3) { const t = [0, 1, 2].map((j) => [0, 1, 2].map((a) => q.pos[q.idx[i + j] * 3 + a] + n.pivot[a])); if (Math.min(...t.map((p) => p[0])) > x + 0.2 || Math.max(...t.map((p) => p[0])) < x - 0.2 || Math.min(...t.map((p) => p[2])) > z + 0.2 || Math.max(...t.map((p) => p[2])) < z - 0.2) continue; let hit = false; for (let u = 0; u <= 12 && !hit; u++) for (let v = 0; u + v <= 12 && !hit; v++) hit = inside([0, 1, 2].map((a) => (t[0][a] * u + t[1][a] * v + t[2][a] * (12 - u - v)) / 12)); if (hit) hits++; }
  return hits;
}
function check(car, id) {
  const by = new Map(car.nodes.map((n) => [n.name, n])), { min, max } = car.bounds; assert.equal(by.size, car.nodes.length, `${id}: two parts share a name`);
  const spots = new Set(); for (const n of car.places) {
    const { door, exit, role, pose } = n.seat, at = n.pivot, who = `${id} ${n.name}`; assert.ok(by.has(n.parent), who); assert.ok([...at, ...exit, n.seat.turn].every(Number.isFinite), `${who}: ${at} ${exit}`); assert.ok(at.every((v, a) => v >= min[a] - 0.05 && v <= max[a] + 0.05), `${who} sits outside at ${at}`); assert.ok(role && /^(sit|stand|ride|lie)$/.test(pose), who);
    if (door) { const d = by.get(door); assert.ok(d && (d.hinge || d.slide || d.joint), `${who}: ${door} does not open`); }
    for (const o of car.places) if (o !== n) assert.ok(Math.hypot(...at.map((v, a) => v - o.pivot[a])) > 0.29, `${who} sits on ${o.name}`);
    if (car.vehicle?.on !== 'water' && car.design.shape !== 'lander') { assert.equal(exit[1], 0, who); if (!spots.has(exit.join())) assert.equal(crowd(car, exit), 0, `${who} steps out into something at ${exit}`); spots.add(exit.join()); }
  }
}

test('everything that moves by itself has a driver, and everybody has a way out', () => {
  for (const t of types) { const c = make(t), drivers = c.places.filter((n) => n.seat.role === 'driver'); check(c, t); assert.equal(c.places.length > 0, !EMPTY.has(t), `${t}: ${c.places.length} places`); if (!EMPTY.has(t) && !PULLED.has(t)) { assert.ok(drivers.length >= 1 && drivers.length <= 2, `${t}: ${drivers.length} drivers`); assert.equal(c.places[0].name, 'Place_Driver', t); } }
});

test('seats follow the sliders', () => {
  for (const t of types.filter((q, i) => !EMPTY.has(q) && (TYPES[q].build || i % 5 === 0))) for (const end of ['min', 'max']) {
    const d = make(t).design, set = {}; for (const [, k] of CONTROLS) if (/^(length|width|height|wheelbase)$/.test(k) && k in d) set[k] = limits(t, k)[end === 'min' ? 0 : 1]; check(make(t, { set }), `${t} ${end}`);
  }
});

test('a car: everyone at their own door, the driver behind the wheel', () => {
  const c = make('sedan'), at = (n) => c.places.find((q) => q.name === n), sw = c.nodes.find((n) => n.name === 'SteeringWheel'); assert.equal(at('Place_Driver').seat.door, 'Door_FL'); assert.equal(at('Place_1').seat.door, 'Door_FR'); assert.deepEqual(c.places.slice(2).map((n) => n.seat.door).sort(), ['Door_RL', 'Door_RR']);
  assert.ok(Math.abs(at('Place_Driver').pivot[0] - sw.pivot[0]) < 0.1 && at('Place_Driver').pivot[2] < sw.pivot[2]); assert.ok(make('coupe').places.every((n) => /^Door_F/.test(n.seat.door)));
});

test('turrets carry their gunners, side benches face each other, a caravan brings its own places', () => {
  const tank = make('tank'), gun = tank.places.find((n) => n.seat.role === 'gunner'); assert.equal(gun.parent, 'Turret'); assert.equal(make('excavator').places[0].parent, 'Swing');
  for (const n of make('apc').places.filter((q) => q.seat.role === 'passenger')) { assert.equal(Math.sign(Math.sin(n.seat.turn)), -Math.sign(n.pivot[0]), n.name); assert.equal(n.seat.door, 'Ramp'); }
  const alone = make('sedan'), pair = make('sedan', { set: { tow: 'caravan' } }), extra = pair.places.filter((n) => n.name.endsWith('_T')); assert.ok(extra.length >= 2); assert.ok(extra.every((n) => n.parent === 'Trailer' && n.seat.door.endsWith('_T'))); assert.deepEqual(pair.places.filter((n) => !extra.includes(n)).map((n) => n.name), alone.places.map((n) => n.name)); check(pair, 'sedan with a caravan');
});

test('the GLB carries them up close only, without a triangle more', () => {
  const read = (c) => { const g = toGLB(c), dv = new DataView(g.buffer, g.byteOffset); return JSON.parse(new TextDecoder().decode(g.subarray(20, 20 + dv.getUint32(12, true)))); }, c = make('apc'), j = read(c), seats = j.nodes.filter((n) => n.extras?.noor?.marker === 'seat');
  assert.equal(seats.length, c.places.length); assert.equal(j.asset.extras.vehicle.seats, seats.length); assert.ok(seats.every((n) => n.mesh === undefined && n.extras.noor.exit.length === 3)); const side = seats.find((n) => n.rotation), [, y, , w] = side.rotation; assert.ok(Math.abs(y * y + w * w - 1) < 1e-4);
  for (const lod of [1, 2]) { const f = make('apc', { lod }); assert.equal(f.places.length, 0); assert.ok(!f.nodes.some((n) => n.seat)); assert.equal(vehicleData(f).seats, undefined); }
});

test('there is room for knees behind the front seats of the smallest cars', () => {
  for (const t of ['maluch', 'maluchx', 'kartonik', 'bulka', 'koziolek', 'open4x4', 'biedronka', 'city', 'sedan']) { const at = (n) => make(t).nodes.find((q) => q.name === n).pivot[2]; assert.ok(at('Seat_FL') - at('Seat_Rear') > 0.55, t); assert.ok(at('SteeringWheel') - at('Seat_FL') > 0.3, `${t}: the wheel in the driver's lap`); }
});
