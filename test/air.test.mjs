// Aircraft: round bodies without holes, and nothing that turns may hit anything.
import test from 'node:test';
import validator from 'gltf-validator';
import { assert, buildCar, toGLB, TYPES, CONTROLS, sound, rng } from './helpers.mjs';
import { limits } from '../core/presets.js'; import { cycle } from '../core/joints.js'; import { skin } from '../core/skin.js';
const flying = Object.keys(TYPES).filter((t) => TYPES[t].build === 'air'), make = (type, more) => buildCar({ type, era: TYPES[type].home, ...more });
const points = (n, f) => { for (const g of Object.values(n.prims)) for (let i = 0; i < g.pos.length; i += 3) f([g.pos[i], g.pos[i + 1], g.pos[i + 2]]); };
/** A node's points, turned by `a` about its joint, where they stand in the world. */
const turned = (n, a) => { const [x, y, z] = n.joint.axis, c = Math.cos(a), s = Math.sin(a), out = []; points(n, (p) => { const d = (x * p[0] + y * p[1] + z * p[2]) * (1 - c), q = [y * p[2] - z * p[1], z * p[0] - x * p[2], x * p[1] - y * p[0]]; out.push([0, 1, 2].map((i) => n.pivot[i] + p[i] * c + q[i] * s + n.joint.axis[i] * d)); }); return out; };
const sizes = function* (type, count) { const r = rng(17); for (let i = 0; i < count; i++) { const set = {}; if (i) for (const [, k] of CONTROLS) if (k in TYPES[type]) { const [lo, hi] = limits(type, k); set[k] = r() < 0.4 ? (r() < 0.5 ? lo : hi) : lo + (hi - lo) * r(); } yield [i, set, JSON.stringify({ type, set })]; } };

test('no holes on any size, wheels on the ground, propellers and rotors clear of everything', () => {
  for (const type of flying) for (const [i, set, id] of sizes(type, 60)) {
    const c = make(type, { set, lod: i % 3 }), by = Object.fromEntries(c.nodes.map((n) => [n.name, n])); sound(c, id); assert.ok(Math.abs(c.bounds.min[1]) < 0.03, `${id} stands at ${c.bounds.min[1]}`); assert.ok(c.nodes.filter((n) => n.wheel).length >= 3);
    for (const n of c.nodes) if (n.wheel) assert.ok(Math.abs(n.pivot[1] - n.wheel.radius) < 0.01, `${id} ${n.name} floats`);
    for (const n of c.nodes) if (n.part === 'propeller') { let low = Infinity, R = 0, side = Infinity; const [, ay, az] = n.spin.axis; points(n, (p) => { const u = p[1] * ay + p[2] * az, q = Math.hypot(p[0], p[1] - ay * u, p[2] - az * u); R = Math.max(R, q); }); low = n.pivot[1] - R; assert.ok(low > 0.15, `${id}: ${n.name} digs, ${low}`); if (n.pivot[0]) { side = Math.abs(n.pivot[0]) - R; assert.ok(side > c.design.body / 2, `${id}: ${n.name} hits the cabin`); } }
        if (by.Gear_N) for (const n of c.nodes) if (n.part === 'gear') { if (n.joint.slide) { assert.ok(n.cycle[3] > 0.5); continue; } const v = n.cycle[3], w = c.nodes.find((q) => q.wheel && q.parent === n.name), r = [0, 1, 2].map((a) => w.pivot[a] - n.pivot[a]), up = { ...n, pivot: n.pivot, prims: { a: { pos: r } } }, y = turned(up, v)[0][1]; assert.ok(y - w.wheel.radius * 0.3 > w.wheel.radius, `${id}: ${n.name} doesn't come up`); }
    if (by.Rotor) { let R = 0, tail = 0; const blade = []; points(by.Rotor, (p) => { const q = Math.hypot(p[0], p[2]); R = Math.max(R, q); if (q > 0.6) blade.push([q, by.Rotor.pivot[1] + p[1]]); }); const under = (reach) => Math.min(...blade.filter(([q]) => q < reach).map(([, y]) => y)), inner = under(R * 0.65), outer = under(R + 1); // blades droop: lower at the tip than over the engine
      points(by.Rotor_Tail, (p) => (tail = Math.max(tail, Math.hypot(p[1], p[2])))); assert.ok(-by.Rotor_Tail.pivot[2] - tail > R + 0.05, `${id}: the rotors meet`); assert.ok(by.Rotor_Tail.pivot[1] - tail > 1.1, `${id}: the tail rotor is at head height`); for (const n of c.nodes) if (!/^Rotor|^Tail$/.test(n.name)) points(n, (p) => { const q = [0, 1, 2].map((a) => n.pivot[a] + p[a]); const far = Math.hypot(q[0], q[2]); if (far > 0.6 && far < R) assert.ok(q[1] < (far < R * 0.55 ? inner : outer), `${id}: the rotor hits ${n.name}`); }); }
  }
});
test('flaps go down on both sides, ailerons work against each other, elevators together', () => {
  const c = make('propplane'), by = Object.fromEntries(c.nodes.map((n) => [n.name, n])), edge = (n, a) => { let z = Infinity, y; for (const p of turned(by[n], a)) if (p[2] < z) [y, z] = [p[1], p[2]]; return y; }, move = (n, a) => edge(n, a) - edge(n, 0);
  for (const s of 'LR') { assert.ok(move(`Flap_${s}`, by[`Flap_${s}`].joint.min) < -0.15, `Flap_${s}`); assert.equal(by[`Flap_${s}`].joint.max, 0); assert.ok(move(`Elevator_${s}`, 0.3) > 0.08); }
  let busy = false; for (let b = 0; b < 8; b += 0.25) { const m = cycle(c, b), [l, r] = ['L', 'R'].map((s) => move(`Aileron_${s}`, m[`Aileron_${s}`])); if (Math.abs(l) > 0.03) { busy = true; assert.ok(l * r < 0, `ailerons at ${b}: ${l} ${r}`); } assert.equal(m.Elevator_L, m.Elevator_R); } assert.ok(busy);
});
test('every aircraft moves within its limits, starts at rest and exports clean with its registration on', async () => {
  for (const type of flying) for (const lod of [0, 1, 2]) {
    const c = make(type, { lod }), beats = c.nodes.find((n) => n.cycle).cycle.length; assert.ok(Math.abs(c.bounds.max[2] - c.bounds.min[2] - c.design.length) < (c.nodes.some((n) => n.name.startsWith('Rotor')) ? c.design.rotor : 0.25), `${type} is ${c.bounds.max[2] - c.bounds.min[2]} long`);
    for (const n of c.nodes) { if (n.cycle) { assert.equal(n.cycle.length, beats); assert.equal(n.cycle[0], 0); for (const v of n.cycle) assert.ok(v >= n.joint.min && v <= n.joint.max, `${type} ${n.name}`); } if (n.joint) assert.ok(Math.abs(Math.hypot(...n.joint.axis) - 1) < 1e-3, n.name); } assert.ok(type === 'fighter' || c.nodes.some((n) => n.run && n.spin), `${type}: nothing spins`);
    assert.ok(Object.keys(skin(c) ?? {}).length, `${type} ${lod} has no registration`); const { issues } = await validator.validateBytes(toGLB(c)); assert.equal(issues.numErrors + issues.numWarnings, 0, `${type} ${lod}: ${JSON.stringify(issues.messages[0])}`);
  }
});
test('cars fit in the holds, and the ramps reach the ground', () => {
  for (const [type, cargo] of [['airlifter', ['hatchback', 'suv', 'van']], ['heavylift', ['hatchback', 'sedan']]]) for (const [i, set, id] of sizes(type, 12)) {
    const c = make(type, { set }), H = c.vehicle.hold, by = Object.fromEntries(c.nodes.map((n) => [n.name, n])); let low = Infinity; for (const p of turned({ ...by.Ramp, joint: by.Ramp.hinge }, by.Ramp.hinge.max)) low = Math.min(low, p[1]); assert.ok(Math.abs(low) < 0.12, `${id}: the ramp ends at ${low}`);
    for (const n of c.nodes) if (n.name !== 'Hold_Floor' && n.name !== 'Hold_Walls') points(n, (p) => { const [x, y, z] = [0, 1, 2].map((a) => n.pivot[a] + p[a]); assert.ok(!(Math.abs(x) < H.width / 2 - 0.02 && y > H.floor + 0.03 && y < H.floor + H.height - 0.02 && z < H.front - 0.02 && z > H.rear + 0.02), `${id}: ${n.name} is in the hold at ${[x, y, z].map((v) => v.toFixed(2))}`); });
    for (const n of c.nodes) if (!/^Ramp/.test(n.name)) points(n, (p) => { const [x, y, z] = [0, 1, 2].map((a) => n.pivot[a] + p[a]); assert.ok(!(z < H.rear - 0.1 && z > H.rear - 0.1 * c.design.length && Math.abs(x) < H.width / 2 - 0.2 && y < H.floor + H.height * 0.75), `${id}: ${n.name} blocks the way in`); });
    if (i) continue; let long = 0; for (const t of cargo) { const b = buildCar({ type: t, era: '80s', seed: 0, set: {} }).bounds; long += b.max[2] - b.min[2] + 0.15; assert.ok(Math.max(b.max[0], -b.min[0]) * 2 < H.width - 0.2, `${t} is too wide for a ${type}`); assert.ok(b.max[1] < H.height - 0.1, `${t} is too tall for a ${type}: ${b.max[1]}`); } assert.ok(long < H.front - H.rear, `${cargo} need ${long} m of ${H.front - H.rear}`);
  }
});
test('two rotors never meet', () => {
  for (const [, set, id] of sizes('heavylift', 30)) { const c = make('heavylift', { set, lod: 1 }), [F, R] = ['Rotor_F', 'Rotor_R'].map((n) => c.nodes.find((q) => q.name === n)), y = (n) => { let lo = Infinity, hi = -Infinity, far = 0; points(n, (p) => { far = Math.max(far, Math.hypot(p[0], p[2])); if (Math.hypot(p[0], p[2]) > 1) { lo = Math.min(lo, n.pivot[1] + p[1]); hi = Math.max(hi, n.pivot[1] + p[1]); } }); return [lo, hi, far]; }, [f, r] = [y(F), y(R)]; assert.ok(r[0] > f[1] + 0.1, `${id}: ${r[0]} over ${f[1]}`); assert.ok(F.run * R.run < 0); const blade = []; points(F, (p) => blade.push([Math.hypot(p[0], p[2]), F.pivot[1] + p[1]])); blade.sort((a, b) => a[0] - b[0]);
    const under = (d) => { const inner = blade.filter((b) => b[0] <= d && b[0] > d - 1.5), outer = blade.find((b) => b[0] > d); return Math.min(...inner.map((b) => b[1]), outer?.[1] ?? Infinity); }; // the lowest blade near that radius
    for (const n of c.nodes) if (!/^Rotor/.test(n.name)) points(n, (p) => { const q = [0, 1, 2].map((a) => n.pivot[a] + p[a]), d = Math.hypot(q[0], q[2] - F.pivot[2]); if (d < f[2] + 0.1 && d > 1.2) assert.ok(q[1] < under(d), `${id}: the front rotor hits ${n.name} at ${q.map((v) => v.toFixed(2))}, ${under(d).toFixed(2)}`); }); }
});
