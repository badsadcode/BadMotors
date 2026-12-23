import test from 'node:test';
import { assert, buildCar, eras, sound, rng, PURPOSES } from './helpers.mjs'; import { limits, OPTIONS } from '../core/presets.js';

const at = (over = {}) => buildCar({ type: 'gazik', era: '70s', purpose: 'civilian', seed: 0, set: {}, ...over });
const box = (c, name, mat) => { const n = c.nodes.find((q) => q.name === name), lo = [99, 99, 99], hi = [-99, -99, -99]; for (const [m, g] of Object.entries(n.prims)) if (!mat || m === mat) g.pos.forEach((v, i) => { const w = v + n.pivot[i % 3]; lo[i % 3] = Math.min(lo[i % 3], w); hi[i % 3] = Math.max(hi[i % 3], w); }); return { lo, hi }; };
test('the Gazik is whole and in budget in every era and job', () => {
  for (const era of eras) for (const lod of [0, 1, 2]) { const c = at({ era, lod }); sound(c, `${era} LOD${lod}`); assert.ok(c.stats.tris < [11000, 5500, 2500][lod], `${era} LOD${lod}: ${c.stats.tris}`); }
  for (const purpose of Object.keys(PURPOSES)) sound(at({ purpose }), purpose);
});
test('her spare, lamps and plate share the tailgate without touching', () => {
  const c = at(), spare = box(c, 'Spare'), plate = box(c, 'Trunk', 'Plate'), lamps = ['L', 'R'].map((s) => box(c, 'Taillight_' + s));
  assert.ok(plate.lo[0] > spare.hi[0] || plate.hi[0] < spare.lo[0], 'plate'); for (const l of lamps) assert.ok(l.lo[0] > spare.hi[0] || l.hi[0] < spare.lo[0], 'lamp');
});
test('her fittings follow the sliders', () => {
  const r = rng(31); for (let i = 0; i < 30; i++) { const set = {}; for (const k of ['length', 'width', 'height', 'wheelbase', 'wheelRadius', 'noseY', 'cowlY', 'frontTaper', 'noseCorner', 'archSquare']) { const [lo, hi] = limits('gazik', k) ?? []; if (hi > lo) set[k] = lo + (hi - lo) * r(); } sound(at({ set }), JSON.stringify(set)); }
  for (const top of Object.keys(OPTIONS.top)) for (const spare of Object.keys(OPTIONS.spare)) sound(at({ set: { top, spare } }), `${top} ${spare}`);
});
