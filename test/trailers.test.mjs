import test from 'node:test';
import { assert, buildCar, TYPES, types, others } from './helpers.mjs';
import { OPTIONS } from '../core/presets.js';
import { BALL } from '../core/hitched.js'; import { coupleHeight } from '../core/trailers.js'; import { place } from '../core/joints.js';

const make = (type, set = {}, more) => buildCar({ type, era: TYPES[type].home, set, ...more }), node = (c, name) => c.nodes.find((n) => n.name === name);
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
