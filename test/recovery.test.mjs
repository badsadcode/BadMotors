import test from 'node:test';
import validator from 'gltf-validator';
import { assert, buildCar, toGLB, TYPES, sound, rng } from './helpers.mjs';
import { OPTIONS, CONTROLS, limits } from '../core/presets.js';
import { place, turn, cycle } from '../core/joints.js';

const at = (set = {}, more = {}) => buildCar({ type: 'laweta', era: TYPES.laweta.home, set, ...more }), node = (c, n) => c.nodes.find((q) => q.name === n);
/** Every point of a part, seen from the side, with the joints at these positions. */
const points = (c, name, moves) => { const n = node(c, name), { p, from, own } = place(c, moves)[name]; return Object.values(n.prims).flatMap((q) => Array.from({ length: q.pos.length / 3 }, (_, i) => { const [z, y] = turn([q.pos[i * 3 + 2], q.pos[i * 3 + 1]], from + own); return [p[0] + z, p[1] + y]; })); };

test('the deck comes down to the road on every size, and never touches the cab or the road on the way', () => {
  const r = rng(5); for (let i = 0; i < 40; i++) {
    const set = { aboard: Object.keys(OPTIONS.aboard)[i % 5] }; if (i) for (const k of ['length', 'width', 'height', 'wheelbase', 'wheelRadius', 'clearance', 'screenBase', 'cab']) if (CONTROLS.some((q) => q[1] === k)) { const [lo, hi] = limits('laweta', k); set[k] = lo + (hi - lo) * r(); }
    const c = at(set, { lod: i % 3 }), id = JSON.stringify(set); sound(c, id);
    const down = Math.min(...points(c, 'Bed', cycle(c, 4)).map((p) => p[1])); assert.ok(down > -0.01 && down < 0.08, `${id}: the tail ends ${down.toFixed(3)} m up`);
    const front = Math.max(...points(c, 'Bed', {}).map((p) => p[0])); for (let b = 0; b < 9; b += 0.25) for (const name of ['Bed', ...(node(c, 'Carried') ? ['Carried'] : [])]) { const P = points(c, name, cycle(c, b)); assert.ok(Math.min(...P.map((p) => p[1])) > -0.01, `${id} ${name} in the road at ${b}`); assert.ok(Math.max(...P.map((p) => p[0])) < front + 0.01, `${id} ${name} into the cab at ${b}`); }
  }
});
test('every car asked for fits on the deck, stands on it, and has a colour of its own', async () => {
  for (const v of Object.keys(OPTIONS.aboard)) {
    const c = at({ aboard: v }), q = node(c, 'Carried'); if (v === 'none') { assert.equal(q, undefined); continue; }
    const P = points(c, 'Carried', {}), z = P.map((p) => p[0]), y = Math.min(...P.map((p) => p[1])); assert.ok(Math.abs(Math.max(...z) - Math.min(...z) - TYPES[v].length) < 0.3 || v === 'hatchback', `${v} is ${(Math.max(...z) - Math.min(...z)).toFixed(2)} long`);
    assert.ok(Math.abs(y - c.design.loadY) < 0.03, `${v} stands at ${y}`); assert.notEqual(c.colors.Frame, c.colors.Paint); assert.ok(c.stats.tris < 14000, `${v}: ${c.stats.tris}`);
    const { issues } = await validator.validateBytes(toGLB(c)); assert.equal(issues.numErrors + issues.numWarnings, 0, JSON.stringify(issues.messages[0]));
  }
});
test('a car that was asked for never goes missing: a short truck grows until the smallest one fits', () => {
  for (const type of ['skrzat', 'laweta', 'boxtruck', 'dumper']) for (const aboard of Object.keys(OPTIONS.aboard).slice(1)) for (const length of [limits(type, 'length')[0], TYPES[type].length]) { const c = buildCar({ type, era: TYPES[type].home ?? '90s', set: { load: 'slide', aboard, length } }); assert.ok(node(c, 'Carried'), `${type} ${aboard} ${length}`); sound(c, `${type} ${aboard} ${length}`); }
});
test('only the sliding deck carries a car', () => { for (const type of ['skrzat', 'dumper', 'sedan']) assert.equal('aboard' in buildCar({ type, era: '90s', set: { aboard: 'maluch' } }).design, false, type); });
