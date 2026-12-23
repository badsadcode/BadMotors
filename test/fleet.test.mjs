import test from 'node:test';
import validator from 'gltf-validator';
import { assert, buildCar, toGLB, TYPES, others, types, sound, rng, share } from './helpers.mjs';
import { OPTIONS, CONTROLS, limits } from '../core/presets.js';
import { place, turn } from '../core/joints.js'; import { triangles, look } from './leaks.mjs';

const trucks = types.filter((t) => TYPES[t].own?.load), at = (type, more) => ({ type, era: TYPES[type].home, ...more });
/** Share of a picture from outside, in thousandths, that shows the back of a face: a missing or inside-out wall. Truck wheels have open backs, like every car here. */
const backs = (c) => { const T = triangles(c), { length: l, height: h } = c.design, r = l * 0.75 + 1; return Math.max(...[[r, h * 1.6, r], [-r, h * 1.6, -r], [r, h * 0.3, -r], [-r, h * 0.4, r], [0.1, h + r, 0]].map((eye) => look(T, eye, 200, (t, front) => t && !front && t.mat !== 'Glass' && !(c.design.load && /^Wheel/.test(t.part))).share * 1000)); };

test('rail vehicles and carts: closed, in budget, on the ground', () => {
  for (const type of share(others)) {
    const [a, b, c] = [0, 1, 2].map((lod) => buildCar(at(type, { lod }))); [a, b, c].forEach((x) => sound(x, type));
    assert.ok(a.stats.tris < 11500 && b.stats.tris < 6500 && c.stats.tris < 3000, `${type}: ${a.stats.tris}/${b.stats.tris}/${c.stats.tris}`);
    const low = a.bounds.min[1] + (a.design.draught ?? 0); assert.ok(low > -0.05 && low < 0.02, `${type} stands at ${low}`); // a flange hangs below the rail's top
  }
});
test('no wall is missing or inside out', () => { for (const type of share([...others, ...trucks])) { const q = backs(buildCar(at(type))); assert.ok(q < (TYPES[type].build ? 0.06 : 0.15), `${type}: ${q.toFixed(3)}`); } });
test('no daylight inside trams and coaches', () => {
  for (const [type, eyes] of share(Object.entries({ tram: [0, 3, -4], oldtram: [0, 2.5], railbus: [0, 4], coach: [0, 7, -8], citybus: [0, 3, -4], bendybus: [0.6, 4, -3.5, -6], trolleybus: [0, 3, -4], electric: [6.6], boxcar: [0, 3] }))) { const T = triangles(buildCar(at(type))); for (const z of eyes) { const p = look(T, [0.05, 2.35, z], 160).share * 100; assert.ok(p < 0.02, `${type} at ${z}: ${p.toFixed(3)}%`); } }
});
test('every option on every truck, wagon and cart builds and exports clean', async () => {
  for (const type of share([...trucks, ...others])) for (const k in OPTIONS) if (k in buildCar(at(type)).design && ['load', 'cargo', 'fuel', 'stack', 'gear', 'locker', 'current', 'under', 'front', 'visor', 'topper'].includes(k)) for (const v in OPTIONS[k]) {
    const c = buildCar(at(type, { set: { [k]: v } })); sound(c, `${type} ${k}=${v}`); assert.ok(c.stats.tris < 14000, `${type} ${k}=${v}: ${c.stats.tris}`);
    if (type === 'tipper' || type === 'dumper' || TYPES[type].build) { const { issues } = await validator.validateBytes(toGLB(c)); assert.equal(issues.numErrors + issues.numWarnings, 0, `${type} ${k}=${v}: ${JSON.stringify(issues.messages[0])}`); }
  }
});
test('their sliders can go anywhere', () => {
  const r = rng(3), mine = share([...Array(160).keys()]); for (let i = 0; i < 160; i++) { const type = others[i % others.length], set = {}; for (const [, k] of CONTROLS) if (k in TYPES[type] && r() < 0.6) { const [lo, hi] = limits(type, k); set[k] = lo + (hi - lo) * (r() < 0.4 ? Math.round(r()) : r()); } if (mine.includes(i)) sound(buildCar(at(type, { seed: i, set })), JSON.stringify({ type, set })); }
});
test('a bus stands on four road wheels and lets people in', () => {
  const T = TYPES.citybus; for (const set of [{}, ...[0.8, 1.25].map((q) => Object.fromEntries(CONTROLS.map(([, k]) => k).filter((k) => k in T && k !== 'windows').map((k) => [k, T[k] * q])))]) {
    const c = buildCar(at('citybus', { set })), W = c.nodes.filter((n) => n.wheel), body = c.bounds; assert.equal(W.length, 4); assert.equal(c.vehicle.on, 'road'); assert.ok(Math.abs(body.min[1]) < 0.005, 'on the ground');
    assert.deepEqual(W.map((n) => n.wheel.steer > 0), W.map((n) => n.pivot[2] > 0), 'the front ones steer'); for (const n of W) assert.ok(Math.abs(n.pivot[1] - n.wheel.radius) < 1e-9 && Math.abs(n.pivot[2]) + n.wheel.radius < c.design.length / 2, `${n.name} under the bus`);
    const doors = c.nodes.filter((n) => n.part === 'door'); assert.ok(doors.length >= 4 && doors.length % 2 === 0, `${doors.length} leaves`);
    for (const n of doors) { assert.ok(n.pivot[0] < 0, 'doors on the right'); const ps = [...Object.values(n.prims).flatMap((p) => Array.from({ length: p.pos.length / 3 }, (_, i) => p.pos[i * 3 + 2]))], far = ps.reduce((q, z) => (Math.abs(z) > Math.abs(q) ? z : q), 0); assert.ok(far * Math.sin(n.hinge.max) < -0.1, `${n.name} swings outwards`); } // z leads to x by sin(angle), and out is -x here
  }
});
test('a long bus bends round one point, and its bellows cover the gap', () => {
  const T = TYPES.bendybus; for (const set of [{}, ...[0.8, 1.25].map((q) => Object.fromEntries(CONTROLS.map(([, k]) => k).filter((k) => k in T && k !== 'windows').map((k) => [k, T[k] * q])))]) {
    const c = buildCar(at('bendybus', { set })), by = Object.fromEntries(c.nodes.map((n) => [n.name, n])), t = by.Trailer, folds = c.nodes.filter((n) => n.part === 'bellows'); assert.equal(c.stats.openEdges, 0);
    assert.deepEqual(t.pivot, folds[0].pivot); assert.equal(t.bend.share, 1); folds.forEach((n, i) => assert.ok(n.bend.share > (folds[i - 1]?.bend.share ?? 0) && n.bend.share < 1)); assert.deepEqual(c.vehicle.joint.max, t.bend.max);
    assert.equal(c.nodes.filter((n) => n.wheel).length, 6); for (const n of ['Wheel_RL', 'Bumper_Rear', 'Taillight_L', 'Sign_R', 'Seats_T']) assert.equal(by[n].parent, 'Trailer', n); for (const n of ['Wheel_FL', 'Wheel_ML', 'Bumper_Front']) assert.equal(by[n].parent, 'Body', n);
    const pts = (n, only = /./) => Object.entries(n.prims).filter(([m]) => only.test(m)).flatMap(([, p]) => Array.from({ length: p.pos.length / 3 }, (_, i) => [p.pos[i * 3], p.pos[i * 3 + 2]])), turned = (n, only) => { const a = n.bend.max * n.bend.share; return pts(n, only).map(([x, z]) => [x * Math.cos(a) + z * Math.sin(a), z * Math.cos(a) - x * Math.sin(a)]); };
    const end = Math.min(...pts(by.Body, /^Paint/).map(([, z]) => z)); for (const [, z] of turned(t, /^Paint/)) assert.ok(z + t.pivot[2] < end, `the rear half cuts into the front: ${z} against ${end}`);
    for (const side of [1, -1]) { // at full bend, on the outside too, every fold still reaches into the next one
      const row = [...folds, t].map((n) => { const a = n.bend.max * n.bend.share, q = pts(n).filter(([x]) => x * side > c.design.width * 0.4).map(([, z]) => z); return { a, lo: Math.min(...q), hi: Math.max(...q) }; }), x = c.design.width * 0.48 * side;
      for (let i = 0; i + 1 < row.length; i++) { const [p, q] = [row[i], row[i + 1]], z = (r, v) => v * Math.cos(r.a) - x * Math.sin(r.a); assert.ok(z(p, p.lo) <= z(q, q.hi) + 0.005, `a gap after fold ${i + 1}: ${z(p, p.lo) - z(q, q.hi)}`); }
    }
  }
});
test('buses export clean at every detail level', async () => { for (const type of ['citybus', 'bendybus', 'trolleybus']) for (const lod of [0, 1, 2]) { const { issues } = await validator.validateBytes(toGLB(buildCar(at(type, { lod })))); assert.equal(issues.numErrors + issues.numWarnings, 0, `${type} ${lod}: ${JSON.stringify(issues.messages[0])}`); } });
test('a bus hung low or high keeps its wheel openings whole', () => { for (const type of ['citybus', 'bendybus', 'trolleybus']) for (const clearance of [0.288, 0.32, 0.36, 0.45]) for (const wheelRadius of [0.384, 0.48, 0.6]) for (const wheelbase of [4.32, 6.75]) for (const lod of [0, 1, 2]) { const set = { clearance, wheelRadius, wheelbase }; sound(buildCar(at(type, { lod, set })), JSON.stringify({ type, lod, set })); } });
test('a trolleybus keeps its poles off the roof, parks them on their hooks and holds its shoes level', () => {
  const T = TYPES.trolleybus; for (const set of [{}, ...[0.8, 1.25].map((q) => Object.fromEntries(CONTROLS.map(([, k]) => k).filter((k) => k in T && k !== 'windows').map((k) => [k, T[k] * q])))]) {
    const c = buildCar(at('trolleybus', { set })), by = Object.fromEntries(c.nodes.map((n) => [n.name, n])), H = c.design.height; assert.deepEqual(c.vehicle.joints, ['Trolley_L', 'Pole_L', 'Trolley_R', 'Pole_R']); assert.ok(c.bounds.max[1] > H + 2.3, 'on the wires');
    for (const s of 'LR') { const pole = by[`Pole_${s}`], g = Object.values(pole.prims).flatMap((p) => Array.from({ length: p.pos.length / 3 }, (_, i) => [p.pos[i * 3 + 2], p.pos[i * 3 + 1]]));
      for (let q = 0; q <= 10; q++) { const a = pole.joint.min + ((pole.joint.max - pole.joint.min) * q) / 10, lowest = Math.min(...g.map((p) => turn(p, a)[1])) + pole.pivot[1]; assert.ok(lowest > H + 0.09, `pole ${s} is ${(lowest - H).toFixed(2)} over the roof at ${a.toFixed(2)}`); const p = place(c, { [`Pole_${s}`]: a })[`Shoe_${s}`]; assert.ok(Math.abs(p.from + p.own) < 1e-9, 'level'); }
      const down = place(c, { [`Pole_${s}`]: -9 })[`Shoe_${s}`].p; assert.ok(Math.abs(down[1] - (H + 0.42)) < 0.12 && down[0] < -c.design.length / 2, `parked at ${down}`);
      for (const n of [by[`Trolley_${s}`], pole]) { assert.equal(n.cycle.length, 11); assert.equal(n.cycle[0], 0); } const yaw = by[`Trolley_${s}`].cycle; pole.cycle.forEach((v, i) => assert.ok(v !== pole.joint.min || yaw[i] === 0, 'straight when it meets the hook')); }
  }
});
