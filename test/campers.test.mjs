import test from 'node:test';
import { assert, buildCar, types, sound, TYPES, share } from './helpers.mjs'; import { CONTROLS, OPTIONS, limits } from '../core/presets.js';

const at = (type, set = {}, lod = 0, more = {}) => buildCar({ type, era: TYPES[type].home ?? '90s', purpose: 'civilian', seed: 0, set, lod, ...more }), HOMES = ['minibus', 'campervan', 'motorhome', 'traper', 'landyacht'], node = (c, n) => c.nodes.find((q) => q.name === n);
test('campers keep to the budget and stay whole, whatever the sliders say', () => {
  for (const type of share(HOMES)) for (const awning of ['rolled', 'out']) for (const lod of [0, 1, 2]) { const c = at(type, { awning }, lod), id = `${type} ${awning} LOD${lod}`; sound(c, id); assert.ok(c.stats.tris < [11000, 5500, TYPES[type].own?.load ? 2700 : 2500][lod], `${id}: ${c.stats.tris}`); assert.ok(Math.abs(c.bounds.min[1]) < (lod > 1 ? 0.04 : 0.02), `${id} stands at ${c.bounds.min[1]}`); }
  for (const type of share(HOMES)) for (const [, k] of CONTROLS) if (k in at(type, {}, 2).design) for (const v of limits(type, k)) sound(at(type, { [k]: v }, 1), `${type} ${k}=${v}`);
});
test('every pickup carries a canopy or a camper, every van a roof to sleep under', () => {
  for (const type of share(types)) { const d = at(type, {}, 2).design; for (const k of ['camper', 'poptop']) if (k in d) for (const v of Object.keys(OPTIONS[k])) for (const lod of [0, 2]) {
    const c = at(type, { [k]: v, awning: 'out' }, lod), id = `${type} ${k}=${v} LOD${lod}`; sound(c, id); if (!lod) assert.ok(c.stats.tris < 14000, `${id}: ${c.stats.tris}`);
    if (v === 'pop') { const lid = node(c, 'PopTop').hinge.max, f = c.nodes.filter((n) => n.part === 'canvas'); assert.ok(lid < 0 && (!lod || !f.length)); f.forEach((n, i) => assert.ok(n.hinge.max > lid && (!i || n.hinge.max < f[i - 1].hinge.max), id + ': the folds open one after another')); }
  } }
});
test('doors, awnings and the sliding room', () => {
  for (const type of ['minibus', 'campervan']) { const s = node(at(type), 'Door_RR'); assert.ok(s.slide.axis[0] < 0 && s.slide.axis[2] < -0.9, 'out to the right, then back'); assert.ok(!node(at(type), 'Door_RL')); }
  const room = node(at('landyacht'), 'Slideout'); assert.ok(room.slide.axis[0] === 1 && room.slide.max > 0.5); assert.ok(node(at('traper'), 'Door_Camper').hinge); assert.ok(at('motorhome').nodes.some((n) => /^Door_H/.test(n.name) && n.hinge));
  const out = at('campervan', { awning: 'out', lift: 0.3 }); assert.ok(out.bounds.min[0] < -2.4 && Math.abs(out.bounds.min[1]) < 0.02, 'its legs reach the ground');
  for (const purpose of ['police', 'expedition', 'wasteland']) assert.equal(at('campervan', { poptop: 'pop' }, 2, { purpose }).design.poptop, 'none');
});
