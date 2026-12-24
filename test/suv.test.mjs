// The boxy SUVs and what is bolted on them: racks, bull bars, side steps.
import test from 'node:test'; import { assert, buildCar, TYPES, sound } from './helpers.mjs'; import { MODELS } from '../core/models.js'; import { FLEET } from '../core/fleet.js'; import { limits } from '../core/presets.js';
const SUVS = Object.keys(TYPES).filter((t) => TYPES[t].group === 'SUVs'), at = (type, set = {}, more = {}) => buildCar({ type, era: TYPES[type].home ?? '90s', purpose: 'civilian', seed: 0, set, ...more }), has = (c, n) => c.nodes.some((q) => q.name === n);

test('no two vehicles share an id', () => assert.deepEqual(Object.keys(FLEET).filter((k) => k in MODELS), []));
test('every rack, bar and step on every SUV, pickup and estate', () => {
  for (const type of [...SUVS, 'suv', 'offroader', 'estate', 'sedan', 'kolos', 'ranczer', 'nyska', 'origami']) for (const rack of ['none', 'rails', 'basket']) for (const lod of [0, 1, 2]) {
    const c = at(type, { rack, bull: 'bar', steps: 'boards' }, { lod }), id = `${type} ${rack} LOD${lod}`; sound(c, id); if (rack !== 'none') assert.equal(has(c, 'RoofRack'), 'rack' in c.design, id); assert.equal(has(c, 'SideStep_L'), 'steps' in c.design, id); assert.ok(Math.abs(c.bounds.min[1]) < (lod > 1 ? 0.04 : 0.02), id + ' stands on the ground');
  }
  assert.ok(has(at('tajga'), 'RoofRack')); assert.ok(!has(at('sedan', { bull: 'bar' }), 'BullBar'));
});
test('a rack lies on the roof, whatever the roof does', () => {
  for (const type of SUVS) for (const key of ['height', 'roofDropR', 'roofPeak', 'rearRun', 'rearBase', 'tumblehome', 'length', 'wheelbase', 'clearance', 'wheelRadius', 'noseY', 'lampTop', 'bumperTop']) for (const v of limits(type, key)) {
    const c = at(type, { [key]: v, rack: 'basket', bull: 'bar', steps: 'boards' }), id = `${type} ${key}=${v}`; sound(c, id); const over = c.bounds.max[1] - c.design.height - (c.design.lift ?? 0); assert.ok(over > 0.1 && over < 0.35, `${id}: the rack ends ${over.toFixed(2)} above the roof`);
  }
});
test('jobs keep their own kit', () => { for (const purpose of ['taxi', 'police', 'rescue', 'expedition', 'rally', 'military', 'wasteland']) for (const type of SUVS) sound(at(type, { rack: 'basket', bull: 'bar', steps: 'boards' }, { purpose }), `${type} ${purpose}`); });
