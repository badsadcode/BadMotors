import test from 'node:test';
import validator from 'gltf-validator';
import { assert, buildCar, toGLB, TYPES, sound, rng, share } from './helpers.mjs';
import { CONTROLS, limits } from '../core/presets.js';
import { triangles, look } from './leaks.mjs';

const at = (type, set = {}, lod = 0) => buildCar({ type, era: TYPES[type].home ?? '90s', set, lod }), node = (c, n) => c.nodes.find((q) => q.name === n), TWO = ['touring', 'schoolbus'];
const points = (n) => Object.values(n.prims).flatMap((q) => Array.from({ length: q.pos.length / 3 }, (_, i) => [0, 1, 2].map((a) => q.pos[i * 3 + a]))), spin = ([x, y, z], a) => [x * Math.cos(a) + z * Math.sin(a), y, z * Math.cos(a) - x * Math.sin(a)];

test('coach and school bus: whole, on their wheels and in budget on every size', () => {
  for (const i of share([...Array(90).keys()])) { const type = TWO[i % 2], set = {}; if (i > 5) for (const [, k] of CONTROLS) if (k in TYPES[type]) { const [lo, hi] = limits(type, k); set[k] = i < 10 ? [lo, hi][i >> 1 & 1] : lo + (hi - lo) * rng(i * 31 + k.length * 7 + k.charCodeAt(0))(); }
    const lod = i % 3, c = at(type, set, lod), id = JSON.stringify({ type, set, lod }); sound(c, id); assert.ok(c.stats.tris < [11500, 6500, 3000][lod], `${id}: ${c.stats.tris}`); assert.ok(Math.abs(c.bounds.min[1]) < 0.05, `${id} stands at ${c.bounds.min[1]}`);
    const W = c.nodes.filter((n) => n.wheel); assert.equal(W.length, 4); for (const n of W) assert.ok(Math.abs(n.pivot[2]) + n.wheel.radius < c.design.length / 2 + 0.02, `${id}: ${n.name} sticks out`); assert.ok(W[0].pivot[2] - W[2].pivot[2] > 2 * W[0].wheel.radius, `${id}: wheels touch`);
    if (lod === 0) assert.ok(c.nodes.some((n) => n.part === 'door' && n.pivot[0] < 0), 'a door on the right'); }
});
test('no daylight inside them', () => { for (const [type, eyes] of [['touring', [0, 3.5, -4]], ['schoolbus', [0, 2, -3.5]]]) { const T = triangles(at(type)); for (const z of eyes) { const p = look(T, [0.05, 2.35, z], 160).share * 100; assert.ok(p < 0.02, `${type} at ${z}: ${p.toFixed(3)}%`); } } });
test('the flaps swing up and out, and there is a hold behind each', () => {
  const c = at('touring'), F = c.nodes.filter((n) => n.part === 'luggage flap'), hw = c.design.width / 2; assert.ok(F.length >= 6 && F.length % 2 === 0);
  for (const n of F) { const m = Math.sign(n.pivot[0]), a = n.hinge.max, low = points(n).reduce((q, p) => (p[1] < q[1] ? p : q)), x = low[0] * Math.cos(a) - low[1] * Math.sin(a); assert.ok(x * m > 0.5, `${n.name} swings outwards`); }
  const deep = points(node(c, 'Body')).filter(([x, y, z]) => Math.abs(z) < 0.4 && y < 0.9 && Math.abs(x) < hw * 0.35); assert.ok(deep.length, 'a hold reaches far under the floor');
});
test('at a stop the sign stands out of the left flank and the gate in front of the bumper', () => {
  for (const set of [{}, { length: 8.4, width: 2.9 }, { length: 12.9, wheelRadius: 0.59 }]) { const c = at('schoolbus', set), s = node(c, 'Stop_Sign'), g = node(c, 'Gate'); assert.equal(s.cycle.length, g.cycle.length); assert.equal(s.cycle[0], 0);
    const out = points(s).map((p) => spin(p, s.joint.min)), far = Math.max(...out.map((p) => p[0])); assert.ok(far > 0.4, `the sign reaches ${far.toFixed(2)} m`); assert.ok(Math.min(...out.map((p) => p[0])) > -0.06, 'and stays out of the bus');
    const gate = points(g).map((p) => spin(p, g.joint.min)); assert.ok(Math.max(...gate.map((p) => p[2])) > 1.5); assert.ok(Math.min(...gate.map((p) => p[2])) > -0.08); }
});
test('a minivan opens both rear doors by sliding them back', () => { const c = at('gromada'); for (const [s, m] of [['L', 1], ['R', -1]]) { const n = node(c, `Door_R${s}`); assert.ok(n.slide.axis[0] * m > 0 && n.slide.axis[2] < -0.9, s); assert.ok(node(c, `Door_F${s}`).hinge); } assert.ok(node(c, 'Seat_Row_3')); assert.ok(node(at('estate'), 'Door_RL').hinge); });
test('they export clean', async () => { for (const type of [...TWO, 'gromada']) for (const lod of [0, 1, 2]) { const { issues } = await validator.validateBytes(toGLB(at(type, {}, lod))); assert.equal(issues.numErrors + issues.numWarnings, 0, `${type} ${lod}: ${JSON.stringify(issues.messages[0])}`); } });
