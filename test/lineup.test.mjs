import test from 'node:test';
import { assert, buildCar, toGLB, TYPES, types, eras, sound, PURPOSES, CONTROLS, rng } from './helpers.mjs';

test('every type in every era is watertight, in budget and has its parts', () => {
  for (const type of types) for (const era of eras) {
    const id = `${type} ${era}`, lods = [0, 1, 2].map((lod) => buildCar({ type, era, lod }));
    lods.forEach((c) => sound(c, id)); const [a, b, c] = lods.map((x) => x.stats.tris);
    const waste = TYPES[type].group === 'Wasteland'; assert.ok(a < (waste ? 14500 : 11000) && b < (waste ? 7000 : 5500) && c < (TYPES[type].own?.load ? 2700 : waste ? 2800 : 2500), `${id}: ${a}/${b}/${c}`);
    const names = lods[0].nodes.map((n) => n.name);
    for (const n of [...(a && lods[0].design.shell === 'stripped' ? [] : ['Hood', 'Windshield']), 'Door_FL', 'Door_FR', 'Wheel_FL', 'Wheel_RR', 'Headlight_L', 'Taillight_R', 'Engine', 'Seat_FL']) assert.ok(names.includes(n), `${id} lacks ${n}`);
  }
});
test('left and right mirror each other', () => { const c = buildCar({ type: 'sedan', era: '80s' }); assert.ok(Math.abs(c.bounds.min[0] + c.bounds.max[0]) < 1e-3); });
test('wheels touch the ground', () => { for (const type of types) assert.ok(Math.abs(buildCar({ type, era: '90s' }).bounds.min[1]) < 0.02, type); });
test('same recipe, same bytes', () => { const r = { type: 'coupe', era: '70s', seed: 9 }; assert.deepEqual(toGLB(buildCar(r)), toGLB(buildCar(r))); });
