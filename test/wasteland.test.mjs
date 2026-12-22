import validator from 'gltf-validator'; import test from 'node:test';
import { assert, buildCar, toGLB, types, eras, sound, finite, TYPES, rng, share } from './helpers.mjs'; import { OPTIONS } from '../core/presets.js';
const KEYS = ['tyres', 'shell', 'armour', 'ram', 'spikes', 'blower', 'pipes', 'aerials', 'topper', 'grille'], node = (c, n) => c.nodes.find((x) => x.name === n);

test('the wasteland job works on every car, at every distance', async () => {
  for (const [i, type] of share(types).entries()) for (const lod of [0, 1, 2]) {
    const id = `${type} LOD${lod}`, c = buildCar({ type, era: eras[i % eras.length], purpose: 'wasteland', seed: i % 3, lod }); sound(c, id); assert.ok(c.stats.tris < [17500, 8800, 3100][lod], `${id}: ${c.stats.tris}`); assert.ok(Math.abs(c.bounds.min[1]) < 0.045, `${id} stands at ${c.bounds.min[1]}`);
    if (!lod) { const r = await validator.validateBytes(toGLB(c)); assert.equal(r.issues.numErrors + r.issues.numWarnings, 0, id); }
  }
});
test('any mix of parts, lift and tyres stays sound, and no tyre cuts into the body', () => {
  const r = rng(77), any = (o) => { const k = Object.keys(o); return k[Math.floor(r() * k.length)]; };
  for (let k = 0; k < 240; k++) {
    const set = { lift: r() * 0.9, oversize: 1 + r(), clearance: 0.1 + r() * 0.4 }; for (const q of KEYS) if (r() < 0.6) set[q] = any(OPTIONS[q]); const recipe = { type: types[k % types.length], era: eras[k % 6], seed: k, lod: k % 3, set, purpose: r() < 0.3 ? 'wasteland' : 'civilian' };
    const c = buildCar(recipe), id = JSON.stringify(recipe); if (!share(Array.from({ length: 240 }, (_, i) => i)).includes(k)) continue; sound(c, id); if (c.design.load || c.design.wings || recipe.lod) continue;
    for (const w of ['Wheel_FL', 'Wheel_RL']) { const n = node(c, w), R = n.wheel.radius, inn = n.pivot[0] - n.wheel.width / 2 + 0.03; if (c.design.oversize < 1.05) continue;
      for (const part of ['Body', 'Door_FL', 'Door_RL', 'Fender_FL']) { const b = node(c, part); if (!b?.prims.Paint) continue; const g = b.prims.Paint.pos; for (let i = 0; i < g.length; i += 3) { const x = g[i] + b.pivot[0], y = g[i + 1] + b.pivot[1], z = g[i + 2] + b.pivot[2]; assert.ok(!(x > inn && x < inn + 0.1 && Math.hypot(y - n.pivot[1], z - n.pivot[2]) < R * 0.86), `${w} cuts ${part} at ${[x, y, z].map((v) => v.toFixed(2))}: ${id}`); } } }
  }
});
test('a lift moves the body, not the wheels, and leaves the paint alone', () => {
  const at = (lift) => buildCar({ type: 'sedan', era: '80s', set: { lift } }), a = at(0), b = at(0.4); assert.ok(Math.abs(node(b, 'Body').pivot[1] - 0.4) < 1e-9); assert.equal(node(a, 'Wheel_FL').pivot[1], node(b, 'Wheel_FL').pivot[1]); assert.deepEqual(node(a, 'Hood').prims.Paint.uv, node(b, 'Hood').prims.Paint.uv);
  const flat = buildCar({ type: 'crawler', era: '60s', set: { condition: 0 } }); assert.ok(finite(flat) && Math.abs(flat.bounds.min[1]) < 0.045, 'a flat tyre on a lifted car: ' + flat.bounds.min[1]);
});
test('a stripped shell has no glass, hood or working lamp left', () => { const c = buildCar({ type: 'crawler', era: '60s' }); assert.ok(!node(c, 'Hood')); for (const n of c.nodes) for (const m of Object.keys(n.prims)) assert.ok(!/^Glass|^Light(Head|Tail)/.test(m), `${n.name} still has ${m}`); });
