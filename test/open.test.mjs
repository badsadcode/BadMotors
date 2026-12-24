import test from 'node:test';
import { assert, buildCar, TYPES, CONTROLS, sound, rng } from './helpers.mjs'; import { OPTIONS } from '../core/presets.js';
import { triangles } from './leaks.mjs';

const CARS = ['riwiera', 'bryza', 'halny'], at = (type, more = {}) => buildCar({ type, era: TYPES[type].home, ...more });
/** Looking straight down on the cabin: the highest thing under each spot between the screen and the end of the opening. */
const below = (car, x, z) => { let best = -Infinity; for (const { p: [a, b, c], mat } of triangles(car)) { if (/Glass/.test(mat)) continue; const D = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]); if (Math.abs(D) < 1e-9) continue; const u = ((b[2] - c[2]) * (x - c[0]) + (c[0] - b[0]) * (z - c[2])) / D, v = ((c[2] - a[2]) * (x - c[0]) + (a[0] - c[0]) * (z - c[2])) / D; if (u < 0 || v < 0 || u + v > 1) continue; best = Math.max(best, u * a[1] + v * b[1] + (1 - u - v) * c[1]); } return best; };

test('an open car is never a hole to the road, near or far', () => {
  for (const type of [...CARS, 'boulevard', 'roadster50', 'open4x4', 'speedster']) for (const lod of [0, 1, 2]) {
    const c = at(type, { lod }), s = at(type).nodes.find((n) => n.name === 'Seat_FL').pivot;
    for (const x of [-0.8, -0.3, 0.02, 0.3, 0.8]) for (const dz of [-0.6, -0.2, 0.2, 0.5]) { const y = below(c, s[0] * x, s[2] + dz); assert.ok(y > c.design.clearance * 0.5, `${type} LOD${lod}: ${y} at ${x}, ${dz}`); }
  }
});
test('a targa loses the roof over the front seats and keeps the rest', () => {
  for (const type of ['halny', 'sedan', 'coupe', 'estate']) {
    const c = buildCar({ type, era: '80s', set: { top: 'targa' } }), d = c.design, s = c.nodes.find((n) => n.name === 'Seat_FL').pivot, high = d.height - 0.2; sound(c, type); assert.equal(d.top, 'targa');
    assert.ok(below(c, 0.02, s[2] + 0.15) < high, `${type}: something over the front seats`); assert.ok(Object.keys(c.nodes.find((n) => n.name === 'RearWindow').prims).length, `${type}: no rear window`);
    assert.ok(c.bounds.max[1] > d.height - 0.06, `${type}: no hoop`);
  }
});
test('every cover on every open car, wherever the sliders are', () => {
  const r = rng(31), keys = ['length', 'width', 'height', 'wheelbase', 'screenRun', 'rearRun', 'screenBase', 'rearBase', 'pillarB', 'tumblehome', 'tailY', 'beltRearY', 'wheelRadius'];
  for (let q = 0; q < 45; q++) {
    const type = [...CARS, 'boulevard', 'suv'][q % 5], set = { cover: Object.keys(OPTIONS.cover)[q % 4], top: q % 3 ? 'open' : 'targa', leather: Object.keys(OPTIONS.leather)[q % 5] };
    for (const [, k, , lo, hi] of CONTROLS) if (keys.includes(k) && r() < 0.5) set[k] = lo + (hi - lo) * r();
    for (const lod of [0, 1, 2]) { const c = buildCar({ type, era: 'modern', set, lod }), id = `${type} LOD${lod} ${JSON.stringify(set)}`; sound(c, id); const hard = buildCar({ type, era: 'modern', set: { ...set, top: 'hard' }, lod }).stats.tris; assert.ok(c.stats.tris <= Math.max([11000, 5500, 2500][lod], hard), `${id}: ${c.stats.tris}, with a hard roof ${hard}`); }
  }
});
test('a cover needs an open roof, and jobs with a kit need a roof', () => {
  assert.equal('cover' in at('halny').design, false); assert.equal(at('riwiera').design.cover, 'cloth'); assert.equal(at('halny', { purpose: 'police' }).design.top, 'hard'); assert.equal(at('riwiera', { purpose: 'taxi' }).design.top, 'canvas');
});
