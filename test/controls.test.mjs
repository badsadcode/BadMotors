/** Controls: every tool has somebody or somewhere to work it from, moves the right way, and comes with its animation. */
import test from 'node:test'; import assert from 'node:assert/strict'; import validator from 'gltf-validator';
import { buildCar } from '../core/car.js'; import { TYPES, CONTROLS, limits } from '../core/presets.js'; import { toGLB, vehicleData } from '../core/glb.js'; import { moved, clips } from '../core/controls.js'; import { pose } from '../core/joints.js';

const make = (type, more = {}) => buildCar({ type, era: TYPES[type].home ?? '90s', seed: 0, set: {}, ...more }), types = Object.keys(TYPES), of = (c, id) => c.controls.find((q) => q.id === id), by = (c, id) => of(c, id).by;
/** Joints nobody steers: wind, a rope that is pulled, and legs that walk. */
const ALONE = /^(Vane|Pennant|Flag|Tow_Hook|Hull|Thigh_.|Shin_.|Foot_.)$/;
/** Where the middle of a part (with all that hangs on it) goes when a control moves, in its own parent's space. */
const shift = (c, id, node, v) => { const n = c.nodes.find((q) => q.name === node), m = pose(c, moved(of(c, id), v))[node], up = new Map(c.nodes.map((q) => [q.name, q])), s = [0, 0, 0]; let k = 0; for (const q of c.nodes) { let r = q; while (r && r !== n) r = up.get(r.parent); if (r) for (const p of Object.values(q.prims)) for (let i = 0; i < p.pos.length; i += 3) { for (let a = 0; a < 3; a++) s[a] += p.pos[i + a] + q.pivot[a] - n.pivot[a]; k++; } }
  const p = s.map((x) => x / k); if (m.move !== undefined) return m.axis.map((x) => x * m.move); const l = Math.hypot(...m.axis), u = m.axis.map((x) => x / l), C = Math.cos(m.turn), S = Math.sin(m.turn), d = u.reduce((a, x, i) => a + x * p[i], 0), x = [u[1] * p[2] - u[2] * p[1], u[2] * p[0] - u[0] * p[2], u[0] * p[1] - u[1] * p[0]]; return p.map((q, i) => q * C + x[i] * S + u[i] * d * (1 - C) - q); };
function check(c, id) {
  const nodes = new Map(c.nodes.map((n) => [n.name, n])), seen = new Set(), ids = new Set(), places = new Set(c.places.map((p) => p.name));
  for (const q of c.controls) { const who = `${id} ${q.id}`; assert.ok(!ids.has(q.id), who + ' twice'); ids.add(q.id); assert.ok(['turn', 'slide', 'spin'].includes(q.kind), who);
    assert.ok(q.by?.length ? q.by.every((p) => places.has(p)) : q.at?.length === 3 && q.at.every(Number.isFinite), `${who}: nobody works it`); if (q.by) for (const p of q.by) assert.ok(nodes.get(p).seat.controls.includes(q.id), who);
    for (const [k, v] of Object.entries(q.nodes)) { const n = nodes.get(k); assert.ok(n, `${who}: no ${k}`); assert.ok(!seen.has(k), `${who}: ${k} is worked twice`); seen.add(k); if (q.kind === 'spin') { assert.ok(Number.isInteger(v) && v, who); continue; }
      assert.ok(v.every(Number.isFinite) && v[1] !== 0, `${who} ${k}: ${v}`); if (n.joint) assert.ok(v.every((x) => x >= n.joint.min - 1e-3 && x <= n.joint.max + 1e-3), `${who} ${k} goes too far`); } }
  for (const n of c.nodes) if (n.joint && !ALONE.test(n.name)) assert.ok(seen.has(n.name), `${id}: nothing moves ${n.name}`);
}

test('everything that moves can be worked, by somebody who is there', () => { for (const t of types) check(make(t), t); });

test('also at the ends of the sliders', () => { for (const t of types) { const c = make(t); if (!c.controls.length) continue; for (const end of [0, 1]) { const set = {}; for (const [, k] of CONTROLS) if (/^(length|width|height|wheelbase|wheelRadius)$/.test(k) && k in c.design) set[k] = limits(t, k)[end]; check(make(t, { set }), `${t} ${end ? 'biggest' : 'smallest'}`); } } });

test('the right person at the right tool', () => {
  const tank = make('tank'); assert.deepEqual(by(tank, 'Turret'), ['Place_Gunner']); assert.deepEqual(by(tank, 'Barrels'), ['Place_Gunner']); assert.deepEqual(by(make('fireengine'), 'Ladder'), ['Place_Operator']); assert.deepEqual(by(make('excavator'), 'Bucket'), ['Place_Driver']); assert.deepEqual(by(make('airliner'), 'Gear'), ['Place_Driver', 'Place_Copilot']);
  const ship = make('containership'); for (const s of 'AB') { const p = ship.nodes.find((n) => n.name === by(ship, `Hook_${s}`)[0]); assert.equal(p.parent, `Crane_${s}`); assert.deepEqual(by(ship, `Crane_${s}`), [p.name]); }
  const row = make('longship'); assert.equal(by(row, 'Oars').length, row.places.filter((p) => p.seat.role === 'crew').length); assert.deepEqual(by(make('handcar'), 'Pump'), ['Place_Driver', 'Place_1']); assert.equal(make('gunship').controls.find((c) => c.id === 'Guns').by[0], 'Place_Gunner'); assert.ok(of(make('boxsemi'), 'Legs').at); assert.equal(make('sedan').controls.length, 0);
});

test('1 is up, to the left, or all the way', () => {
  const up = (t, id, node) => { const c = make(t), hi = shift(c, id, node, 0.3)[1], lo = of(c, id).range[0] ? shift(c, id, node, -0.3)[1] : -1; assert.ok(hi > 0 && lo < 0, `${t} ${node}: ${hi} ${lo}`); }; for (const q of [['tank', 'Guns', 'Gun'], ['excavator', 'Boom', 'Boom'], ['loader', 'Lift', 'Lift'], ['crane', 'Boom', 'Boom'], ['crane', 'Hook', 'Hook'], ['forklift', 'Forks', 'Carriage'], ['fireengine', 'Ladder', 'Ladder'], ['dozer', 'Blade', 'Blade'], ['backhoe', 'Boom', 'Boom'], ['tractor', 'Hitch', 'Hitch'], ['containership', 'Jib_A', 'Jib_A'], ['rockettruck', 'Rack', 'Rack'], ['airliner', 'Elevators', 'Elevator_L'], ['tipper', 'Dump', 'Dump']]) up(...q);
  for (const [t, id, node] of [['tank', 'Turret', 'Turret'], ['airliner', 'Steering', 'Rudder'], ['tug', 'Steering', 'Rudder_L'], ['motorboat', 'Steering', 'Outboard'], ['hovercraft', 'Steering', 'Rudder_1']]) assert.ok(shift(make(t), id, node, 0.5)[0] > 0, `${t} ${node}: a rudder's edge goes the way you turn, a turret looks there`); // left is +X
  const fly = make('airliner'), L = shift(fly, 'Ailerons', 'Aileron_L', 1), R = shift(fly, 'Ailerons', 'Aileron_R', 1); assert.ok(L[1] > 0 && R[1] < 0, 'rolls to the left'); assert.ok(shift(fly, 'Flaps', 'Flap_L', 1)[1] < 0);
});

test('the animations end where the controls do, close their loops and keep the rams on', () => {
  for (const t of types) { const c = make(t), l = clips(c); assert.equal(l.length, c.controls.length + (c.joints ? 1 : 0), `${t}: ${l.map((q) => q.name)}`); assert.equal(new Set(l.map((q) => q.name)).size, l.length, t);
    for (const { name, loop, times, tracks } of l) { assert.ok(times[0] === 0 && times.every((v, i) => !i || v > times[i - 1]), t + name); for (const [k, tr] of Object.entries(tracks)) for (const [path, v] of Object.entries(tr)) { const N = path === 'rotation' ? 4 : 3, id = `${t} ${name} ${k} ${path}`; assert.equal(v.length, times.length * N, id); assert.ok(v.every(Number.isFinite), id);
      const a = v.slice(0, N), z = v.slice(-N), same = (s) => a.every((x, i) => Math.abs(x - s * z[i]) < 2e-3); if (loop) assert.ok(same(1) || (N === 4 && same(-1)), `${id}: jumps at the end`);
      if (N === 4) for (let i = 0; i < v.length; i += 4) { assert.ok(Math.abs(Math.hypot(...v.slice(i, i + 4)) - 1) < 1e-3, id); if (i) assert.ok(v[i] * v[i - 4] + v[i + 1] * v[i - 3] + v[i + 2] * v[i - 2] + v[i + 3] * v[i - 1] > 0.3, `${id}: more than half a turn between two pictures`); } } }
    for (const q of c.controls) if (q.range) { const { times, tracks } = l.find((s) => s.name === q.id); assert.ok(Math.abs(times.at(-1) - (q.range[1] - q.range[0])) < 1e-6); for (const v of [q.range[0], 0, 1]) { const i = [...times].findIndex((s) => Math.abs(s - (v - q.range[0])) < 1e-6), want = pose(c, moved(q, v)); assert.ok(i >= 0); for (const [k, tr] of Object.entries(tracks)) if (tr.rotation) assert.ok(Math.abs(Math.abs(tr.rotation[i * 4 + 3]) - Math.abs(Math.cos((want[k]?.turn ?? 0) / 2))) < 1e-3, `${t} ${q.id} ${k} at ${v}`); } } }
  assert.ok(clips(make('excavator')).find((q) => q.name === 'Boom').tracks.Cylinder_Boom_L.rotation, 'the ram follows');
});

test('the GLB carries controls and animations, near and far, and stays valid', async () => {
  for (const [t, set] of [['excavator'], ['containership'], ['walker'], ['airliner'], ['longship'], ['campervan'], ['tractor', { tow: 'trailer' }]]) for (const lod of [0, 2]) { const c = make(t, { lod, ...(set && { set }) }), g = toGLB(c), dv = new DataView(g.buffer, g.byteOffset), j = JSON.parse(new TextDecoder().decode(g.subarray(20, 20 + dv.getUint32(12, true)))), rep = await validator.validateBytes(g); assert.equal(rep.issues.numErrors + rep.issues.numWarnings, 0, t + JSON.stringify(rep.issues.messages.slice(0, 2)));
    const v = j.asset.extras.vehicle; assert.deepEqual(v.controls, JSON.parse(JSON.stringify(c.controls))); if (!c.controls.length) continue; for (const q of v.controls) { assert.ok(j.animations.some((a) => a.name === q.id), `${t} ${q.id}`); assert.equal(!!(q.by || q.at), lod === 0); } }
  assert.equal(vehicleData(make('sedan')).controls, undefined);
});
