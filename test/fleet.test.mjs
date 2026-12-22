import test from 'node:test';
import validator from 'gltf-validator';
import { assert, buildCar, toGLB, TYPES, others, types, sound, rng, share } from './helpers.mjs';
import { OPTIONS, CONTROLS, limits } from '../core/presets.js';
import { triangles, look } from './leaks.mjs';

const trucks = types.filter((t) => TYPES[t].own?.load), at = (type, more) => ({ type, era: TYPES[type].home, ...more });
/** Share of a picture from outside, in thousandths, that shows the back of a face: a missing or inside-out wall. Truck wheels have open backs, like every car here. */
const backs = (c) => { const T = triangles(c), { length: l, height: h } = c.design, r = l * 0.75 + 1; return Math.max(...[[r, h * 1.6, r], [-r, h * 1.6, -r], [r, h * 0.3, -r], [-r, h * 0.4, r], [0.1, h + r, 0]].map((eye) => look(T, eye, 200, (t, front) => t && !front && t.mat !== 'Glass' && !(c.design.load && /^Wheel/.test(t.part))).share * 1000)); };

test('rail vehicles and carts: closed, in budget, on the ground', () => {
  for (const type of others) {
    const [a, b, c] = [0, 1, 2].map((lod) => buildCar(at(type, { lod }))); [a, b, c].forEach((x) => sound(x, type));
    assert.ok(a.stats.tris < 11500 && b.stats.tris < 6500 && c.stats.tris < 3000, `${type}: ${a.stats.tris}/${b.stats.tris}/${c.stats.tris}`);
    const low = a.bounds.min[1]; assert.ok(low > -0.05 && low < 0.02, `${type} stands at ${low}`); // a flange hangs below the rail's top
  }
});
test('no wall is missing or inside out', () => { for (const type of [...others, ...trucks]) { const q = backs(buildCar(at(type))); assert.ok(q < (TYPES[type].build ? 0.06 : 0.15), `${type}: ${q.toFixed(3)}`); } });
test('no daylight inside trams and coaches', () => {
  for (const [type, eyes] of Object.entries({ tram: [0, 3, -4], oldtram: [0, 2.5], railbus: [0, 4], coach: [0, 7, -8], electric: [6.6], boxcar: [0, 3] })) { const T = triangles(buildCar(at(type))); for (const z of eyes) { const p = look(T, [0.05, 2.35, z], 160).share * 100; assert.ok(p < 0.02, `${type} at ${z}: ${p.toFixed(3)}%`); } }
});
test('every option on every truck, wagon and cart builds and exports clean', async () => {
  for (const type of share([...trucks, ...others])) for (const k in OPTIONS) if (k in buildCar(at(type)).design && ['load', 'cargo', 'fuel', 'stack', 'gear', 'locker', 'current', 'under', 'front', 'visor', 'topper'].includes(k)) for (const v in OPTIONS[k]) {
    const c = buildCar(at(type, { set: { [k]: v } })); sound(c, `${type} ${k}=${v}`); assert.ok(c.stats.tris < 14000, `${type} ${k}=${v}: ${c.stats.tris}`);
    if (type === 'tipper' || type === 'dumper' || TYPES[type].build) { const { issues } = await validator.validateBytes(toGLB(c)); assert.equal(issues.numErrors + issues.numWarnings, 0, `${type} ${k}=${v}: ${JSON.stringify(issues.messages[0])}`); }
  }
});
test('their sliders can go anywhere', () => {
  const r = rng(3); for (let i = 0; i < 160; i++) { const type = others[i % others.length], set = {}; for (const [, k] of CONTROLS) if (k in TYPES[type] && r() < 0.6) { const [lo, hi] = limits(type, k); set[k] = lo + (hi - lo) * (r() < 0.4 ? Math.round(r()) : r()); } sound(buildCar(at(type, { seed: i, set })), JSON.stringify({ type, set })); }
});
