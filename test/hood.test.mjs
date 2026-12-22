import test from 'node:test';
import { assert, buildCar, types, sound, TYPES, share } from './helpers.mjs'; import { OPTIONS } from '../core/presets.js';

const cars = types.filter((t) => !TYPES[t].build), at = (type, set, lod = 0) => buildCar({ type, era: TYPES[type].home ?? '80s', purpose: 'civilian', seed: 0, set, lod });
test('every hood style fits every car: closed, in budget, and there to be seen', () => {
  for (const type of share(cars)) {
    const plain = at(type, { hood: 'none', cowl: 'none' }); if (!('hood' in plain.design) || plain.design.shell === 'stripped') continue;
    for (const hood of Object.keys(OPTIONS.hood)) for (const cowl of ['none', 'slots']) {
      const c = at(type, { hood, cowl }), id = `${type} ${hood} ${cowl}`; sound(c, id); assert.ok(c.stats.tris < plain.stats.tris + 700, `${id}: ${c.stats.tris}`);
      if (hood !== 'none' || cowl !== 'none') assert.ok(c.stats.tris > plain.stats.tris, id + ' shows');
    }
  }
});
test('a nose too short for a pressed hood does not offer one', () => { for (const type of ['van', 'cabover6x6', 'dumper']) assert.ok(!('hood' in at(type, {}).design), type); });
