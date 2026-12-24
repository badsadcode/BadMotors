// Hovercraft: skirts on the ground, ramps that reach it, a deck wide enough for the army.
import test from 'node:test'; import { assert, buildCar, TYPES, CONTROLS, sound, rng } from './helpers.mjs'; import { limits } from '../core/presets.js'; import { turn } from '../core/joints.js';
const HOVER = ['hovercraft', 'lander'], make = (type, set = {}, lod = 0) => buildCar({ type, era: TYPES[type].home, set, lod }), points = (n) => Object.values(n.prims).flatMap((g) => Array.from({ length: g.pos.length / 3 }, (_, i) => [0, 1, 2].map((a) => g.pos[i * 3 + a])));
const sizes = (type) => { const r = rng(7), keys = CONTROLS.map(([, k]) => k).filter((k) => ['length', 'width', 'height'].includes(k)); return [{}, ...Array.from({ length: 24 }, (_, i) => Object.fromEntries(keys.map((k, j) => [k, i < 8 ? limits(type, k)[(i >> j) & 1] : limits(type, k)[0] + (limits(type, k)[1] - limits(type, k)[0]) * r()])))]; };

test('as long, wide and tall as it says, on the ground, light enough at every distance', () => {
  for (const type of HOVER) for (const set of sizes(type)) for (const lod of [0, 1, 2]) { const c = make(type, set, lod), id = JSON.stringify({ type, set, lod }), [a, b] = [c.bounds.min, c.bounds.max], d = c.design; sound(c, id); assert.ok(c.stats.tris <= [11500, 6500, 3000][lod], `${id}: ${c.stats.tris}`);
    assert.ok(Math.abs(a[1]) < 0.02, `${id} stands at ${a[1]}`); assert.ok(Math.abs(b[2] - a[2] - d.length) < 0.2, `${id} is ${b[2] - a[2]} long`); assert.ok(Math.abs(b[0] - a[0] - d.width) < 0.15, `${id} is ${b[0] - a[0]} wide`); assert.ok(Math.abs(b[1] - d.height) < 0.15, `${id} is ${b[1]} tall`); assert.equal(c.vehicle.on, 'cushion'); }
});
test('both ramps come down to the ground outside the skirt, and every fan turns clear of its duct', () => {
  for (const set of sizes('lander')) { const c = make('lander', set), id = JSON.stringify(set); for (const [name, f] of [['Ramp_F', 1], ['Ramp_R', -1]]) { const r = c.nodes.find((n) => n.name === name), at = points(r).map(([, y, z]) => turn([z, y], r.hinge.max)).map(([z, y]) => [r.pivot[2] + z, r.pivot[1] + y]), low = Math.min(...at.map((p) => p[1])); assert.ok(low > -0.1 && low < 0.12, `${id} ${name} ends at ${low}`); assert.ok(Math.max(...at.map((p) => p[0] * f)) > c.design.length / 2 + 1.5, `${id} ${name}`); } }
  for (const type of HOVER) for (const n of make(type).nodes) if (n.part === 'propeller') assert.ok(n.spin && n.run && n.pivot[1] > 1, `${type} ${n.name}`);
});
test('the landing craft takes the tank, or two scout cars side by side, and nothing stands in the lane', () => {
  const size = (type) => { const { min, max } = make(type).bounds; return [max[0] - min[0], max[2] - min[2]]; }, H = make('lander').vehicle.hold, tank = size('tank'), scout = size('scout'); assert.ok(H.width > tank[0] + 1 && H.front - H.rear > tank[1], `${tank}`); assert.ok(H.width > 2 * scout[0] + 1);
  for (const set of sizes('lander')) { const c = make('lander', set), H = c.vehicle.hold; for (const n of c.nodes) for (const [x, y, z] of points(n).map((p) => p.map((v, a) => v + n.pivot[a]))) assert.ok(!(Math.abs(x) < H.width / 2 && y > H.floor + 0.05 && z > H.rear && z < H.front - 0.4), `${JSON.stringify(set)}: ${n.name} at ${[x, y, z].map((v) => v.toFixed(2))}`); }
});
