// Armoured vehicles: they fit the budget, their doors open outwards, and the ramp meets the ground.
import test from 'node:test'; import { assert, buildCar, TYPES, sound } from './helpers.mjs'; import { limits } from '../core/presets.js'; import { turn } from '../core/joints.js';
const ARMY = ['scout', 'mrap', 'apc', 'howitzer', 'halftrack'], make = (type, set = {}, lod = 0) => buildCar({ type, era: TYPES[type].home, set, lod }), node = (c, n) => c.nodes.find((q) => q.name === n);
const points = (n) => Object.values(n.prims).flatMap((g) => Array.from({ length: g.pos.length / 3 }, (_, i) => [g.pos[i * 3], g.pos[i * 3 + 1], g.pos[i * 3 + 2]]));

test('light enough at every distance', () => { for (const t of ARMY) for (const [lod, max] of [[0, 9000], [1, 4600], [2, 1500]]) { const c = make(t, {}, lod); sound(c, t); assert.ok(c.stats.tris < max, `${t} LOD${lod}: ${c.stats.tris}`); } });
test('every gun turns and tips, every side door swings outwards', () => {
  for (const t of ARMY) { const c = make(t); assert.ok(node(c, 'Turret').joint && node(c, 'Gun').joint && node(c, 'Barrel').joint.slide, t);
    for (const n of c.nodes) if (/^Door_[FT][LR]$/.test(n.name)) { const a = n.hinge.max, far = points(n).reduce((m, p) => (p[2] < m[2] ? p : m)), x = far[0] * Math.cos(a) + far[2] * Math.sin(a); assert.ok(x * Math.sign(n.pivot[0]) > 0.3, `${t} ${n.name} opens to ${x}`); } }
});
test('the ramp of the troop carrier comes down to the ground, and there is room behind it', () => {
  for (const set of [{}, ...['length', 'width', 'height', 'wheelbase', 'clearance', 'wheelRadius'].flatMap((k) => limits('apc', k).map((v) => ({ [k]: v })))]) {
    const c = make('apc', set), r = node(c, 'Ramp'), low = Math.min(...points(r).map(([, y, z]) => r.pivot[1] + turn([z, y], r.hinge.max)[1])); assert.ok(low > -0.12 && low < 0.15, `${JSON.stringify(set)}: the ramp ends at ${low.toFixed(2)}`); assert.ok(node(c, 'Seat_BenchL') && node(c, 'Seat_BenchR'));
  }
});
