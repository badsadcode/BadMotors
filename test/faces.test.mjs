import test from 'node:test';
import { assert, buildCar, types, sound, TYPES, share } from './helpers.mjs'; import { OPTIONS } from '../core/presets.js';

const cars = types.filter((t) => !TYPES[t].build), at = (type, set, lod = 0) => buildCar({ type, era: TYPES[type].home ?? '90s', purpose: 'civilian', seed: 0, set, lod });
const sets = [...['band', 'horseshoe', 'nostrils', 'temple', 'crate', 'gate'].map((grille, i) => ({ grille, lamps: ['twin', 'quads', 'claws', 'round', 'swept', 'slim'][i] })), { grille: 'none', lamps: 'claws', bumper: 'body', mouth: 'corners' }];
test('every new face fits every car: closed, in budget, and on the front of it', () => {
  for (const type of share(cars)) {
    const plain = at(type, { grille: 'none', lamps: 'rect', bumper: 'body' }); if (!(plain.design.grille in OPTIONS.grille)) continue;
    for (const set of sets) for (const lod of [0, 2]) {
      const c = at(type, set, lod), id = `${type} ${JSON.stringify(set)} LOD${lod}`; sound(c, id); if (lod) continue;
      assert.ok(c.stats.tris < plain.stats.tris + 1300, `${id}: ${c.stats.tris} against ${plain.stats.tris}`);
      assert.ok(c.bounds.max[2] < plain.bounds.max[2] + 0.25, id + ' sticks out');
    }
  }
});
test('a pickup with four doors has a back row to go with them', () => {
  const names = at('kolos', {}).nodes.map((n) => n.name); for (const n of ['Door_RL', 'Door_RR', 'Window_RL', 'Window_RR', 'Seat_Rear', 'Trunk']) assert.ok(names.includes(n), n);
  assert.ok(!at('ranczer', {}).nodes.some((n) => n.name === 'Door_RL'));
});
