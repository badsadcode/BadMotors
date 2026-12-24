// Machines with an arm: what turns stays within reach of its rams, whatever the sliders say.
import test from 'node:test';
import validator from 'gltf-validator';
import { assert, buildCar, toGLB, TYPES, CONTROLS, sound, rng } from './helpers.mjs';
import { Mesh } from '../core/mesh.js'; import { limits } from '../core/presets.js'; import { place, pose, cycle, turn } from '../core/joints.js';
const machines = Object.keys(TYPES).filter((t) => TYPES[t].build === 'machine'), movers = machines.filter((t) => buildCar({ type: t, era: TYPES[t].home, lod: 2 }).joints), make = (type, more) => buildCar({ type, era: TYPES[type].home, ...more });
const gap = (q, n) => Math.hypot(q[n.name].p[0] - q[n.aim].p[0], q[n.name].p[1] - q[n.aim].p[1]);
const lowest = (car, name, angles) => { const n = car.nodes.find((q) => q.name === name), at = place(car, angles)[name]; let y = Infinity; for (const g of Object.values(n.prims)) for (let i = 0; i < g.pos.length; i += 3) y = Math.min(y, at.p[1] + turn([g.pos[i + 2], g.pos[i + 1]], at.from + at.own)[1]); return y; };

test('rams reach through every joint\'s whole range, on every size', () => {
  const r = rng(5); for (const type of machines) for (let i = 0; i < 50; i++) {
    const set = {}; if (i) for (const [, k] of CONTROLS) if (k in TYPES[type]) { const [lo, hi] = limits(type, k); set[k] = r() < 0.4 ? (r() < 0.5 ? lo : hi) : lo + (hi - lo) * r(); }
    const c = make(type, { set, lod: i % 3 }), id = JSON.stringify({ type, set }); sound(c, id); assert.ok(Math.abs(c.bounds.min[1]) < 0.03, `${id} stands at ${c.bounds.min[1]}`);
    const joints = c.nodes.filter((n) => n.joint); for (const n of c.nodes) if (n.aim) { assert.equal(c.nodes.find((q) => q.name === n.aim).aim, n.name); for (let t = 0; t <= 8; t++) { const D = gap(place(c, Object.fromEntries(joints.map((j) => [j.name, j.joint.min + ((j.joint.max - j.joint.min) * t) / 8]))), n); assert.ok(D >= n.length && D < 2 * n.length - 0.04, `${id} ${n.name}: ${D.toFixed(2)} apart, each ${n.length} long`); } }
  }
});
test('barrel and rod point at each other in every pose', () => {
  for (const type of movers) { const c = make(type), rest = place(c); let busy = false; for (let beat = 0.37; beat < 9; beat += 0.37) { const a = cycle(c, beat); busy ||= Object.values(a).some((v) => v); const now = place(c, a), q = pose(c, a); for (const n of c.nodes) if (n.aim) { const v = turn([rest[n.aim].p[0] - rest[n.name].p[0], rest[n.aim].p[1] - rest[n.name].p[1]], now[n.name].from + q[n.name].turn), w = [now[n.aim].p[0] - now[n.name].p[0], now[n.aim].p[1] - now[n.name].p[1]]; assert.ok(Math.abs(v[0] * w[1] - v[1] * w[0]) < 1e-6 && v[0] * w[0] + v[1] * w[1] > 0, `${type} ${n.name} at ${beat}`); } } assert.ok(busy, `${type} does nothing`); }
});
test('an excavator is as long as it says, digs without diving through the floor, and exports clean', async () => {
  const c = make('excavator'), L = c.bounds.max[2] - c.bounds.min[2]; assert.ok(Math.abs(L - c.design.length) < 0.1, `${L}`); let low = Infinity, high = 0;
  for (let beat = 0; beat < 9; beat += 0.1) { const y = lowest(c, 'Bucket', cycle(c, beat)); low = Math.min(low, y); high = Math.max(high, y); } assert.ok(low > -0.25 && low < 0.1 && high > 1.5, `bucket between ${low.toFixed(2)} and ${high.toFixed(2)}`);
  for (const lod of [0, 1, 2]) { const { issues } = await validator.validateBytes(toGLB(make('excavator', { lod }))); assert.equal(issues.numErrors + issues.numWarnings, 0, JSON.stringify(issues.messages[0])); }
  const names = c.nodes.map((n) => n.name); assert.deepEqual(['Swing', 'Boom', 'Arm', 'Bucket'].map((n) => c.nodes.find((q) => q.name === n).parent), ['Body', 'Swing', 'Boom', 'Arm']); assert.equal(new Set(names).size, names.length);
});
test('at work, no part of any machine dives into the ground or hits its own cab', () => {
  for (const type of movers) for (const q of [1, 0.8, 1.25]) {
    const set = q === 1 ? {} : Object.fromEntries(CONTROLS.map(([, k]) => k).filter((k) => k in TYPES[type]).map((k) => [k, TYPES[type][k] * q])), c = make(type, { set, lod: 1 }), L = c.bounds.max[2] - c.bounds.min[2]; if (q === 1) assert.ok(Math.abs(L - c.design.length) < 0.15, `${type} is ${L} long`);
    const beats = c.nodes.find((n) => n.cycle).cycle.length; for (const n of c.nodes) if (n.cycle) { assert.equal(n.cycle.length, beats, `${type} ${n.name}`); assert.equal(n.cycle[0], 0, `${type} ${n.name} starts at rest`); if (n.joint) for (const v of n.cycle) assert.ok(v >= n.joint.min - 0.35 && v <= n.joint.max + 0.35, `${type} ${n.name} is asked for ${v}, far out of reach`); }
    const moving = c.nodes.filter((n) => { for (let p = n; p; p = c.nodes.find((x) => x.name === p.parent)) if (p.joint || p.hang) return true; return false; }), cab = c.nodes.find((n) => n.name === 'Windshield');
    for (let beat = 0; beat < beats; beat += 0.25) { const at = place(c, cycle(c, beat)), front = cab && at.Windshield.p[0] + Math.max(...Object.values(cab.prims).flatMap((g) => Array.from({ length: g.pos.length / 3 }, (_, i) => g.pos[i * 3 + 2])));
      for (const n of moving) { const a = at[n.name].from + at[n.name].own; for (const g of Object.values(n.prims)) for (let i = 0; i < g.pos.length; i += 3) { if (n.stretch || n.wheel || n.part === 'roller') continue; const [z, y] = turn([g.pos[i + 2], g.pos[i + 1]], a), Y = at[n.name].p[1] + y, Z = at[n.name].p[0] + z; assert.ok(Y > -0.3, `${type} ×${q} ${n.name} is ${Y.toFixed(2)} deep at beat ${beat}`); if (cab && /Bucket|Blade|Hook/.test(n.name)) assert.ok(Z > front - (type === 'dozer' ? -0.2 : 0), `${type} ×${q} ${n.name} hits the cab at beat ${beat}`); } } }
  }
});
test('what hangs stays upright, ropes reach their hook, and slides slide', () => {
  const c = make('crane'), rest = place(c); for (const moves of [{ Boom: 0.4, Hook: 6 }, { Boom: -0.2, Hook: -1 }, { Hook: 99 }]) { const at = place(c, moves), q = pose(c, moves); assert.ok(Math.abs(at.Hook.from) < 1e-9 && Math.abs(q.Hoist.turn + at.Hoist.from) < 1e-9, 'plumb'); assert.ok(Math.abs(at.Hook.p[0] - at.Rope.p[0]) < 1e-9, 'straight below the tip'); assert.ok(Math.abs((rest.Rope.p[1] - rest.Hook.p[1]) * q.Rope.stretch - (at.Rope.p[1] - at.Hook.p[1])) < 1e-9 && q.Rope.stretch > 0, 'the rope ends at the hook'); }
  const f = make('forklift'), up = place(f, { Mast_Inner: 1, Carriage: 0.5 }), low = place(f); assert.ok(Math.abs(up.Carriage.p[1] - low.Carriage.p[1] - 1.5) < 1e-9); const tilted = place(f, { Mast: -0.1, Mast_Inner: 1 }); assert.ok(tilted.Mast_Inner.p[0] < up.Mast_Inner.p[0], 'a tilted mast lifts backwards');
});
test('every machine exports clean, joints and all', async () => {
  for (const type of machines) for (const lod of [0, 1, 2]) { const c = make(type, { lod }), glb = toGLB(c), { issues } = await validator.validateBytes(glb); assert.equal(issues.numErrors + issues.numWarnings, 0, `${type} ${lod}: ${JSON.stringify(issues.messages[0])}`); const json = JSON.parse(new TextDecoder().decode(glb.subarray(20, 20 + new DataView(glb.buffer, glb.byteOffset).getUint32(12, true)))); for (const n of c.nodes) if (n.joint) { const x = json.nodes.find((q) => q.name === n.name).extras.noor; assert.deepEqual([x.marker, x.min, x.max, !!x.slide], ['joint', n.joint.min, n.joint.max, !!n.joint.slide]); } }
});
test('no plate has a corner that points inwards: its triangles would fold over', () => {
  const solid = Mesh.prototype.solid; let id = ''; const minus = (a, b) => a.map((v, i) => v - b[i]), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  Mesh.prototype.solid = function (faces, mat, ...rest) { for (const f of faces.slice(0, 2)) { const turns = f.map((p, i) => cross(minus(f[(i + 1) % f.length], p), minus(f[(i + 2) % f.length], f[(i + 1) % f.length]))), big = turns.reduce((m, v) => (dot(v, v) > dot(m, m) ? v : m)); assert.ok(turns.every((v) => dot(v, big) > -1e-6), `${id} ${mat} ${JSON.stringify(f.map((p) => p.map((x) => +x.toFixed(2))))}`); } return solid.call(this, faces, mat, ...rest); };
  try { const r = rng(9); for (const type of machines) for (let i = 0; i < 12; i++) { const set = {}; if (i) for (const [, k] of CONTROLS) if (k in TYPES[type]) { const [lo, hi] = limits(type, k); set[k] = i < 3 ? [lo, hi][i - 1] : lo + (hi - lo) * Math.round(r()); } id = JSON.stringify({ type, set }); make(type, { set }); } } finally { Mesh.prototype.solid = solid; }
});
const working = Object.keys(TYPES).filter((t) => ['press', 'ladder', 'rockets', 'slide'].includes(TYPES[t].own?.load));
test('working trucks: rams reach on every size, nothing dives into the ground, and it all starts at rest', () => {
  const r = rng(11); for (const type of working) for (let i = 0; i < 24; i++) {
    const set = {}; if (i) for (const k of ['length', 'width', 'height', 'wheelbase', 'wheelRadius', 'clearance']) { const [lo, hi] = limits(type, k); set[k] = r() < 0.4 ? (r() < 0.5 ? lo : hi) : lo + (hi - lo) * r(); }
    const c = make(type, { set, lod: i % 3 }), id = JSON.stringify({ type, set }), moving = c.nodes.filter((n) => n.cycle), beats = moving[0].cycle.length; sound(c, id); assert.ok(c.joints.length >= 2, id); for (const n of moving) { assert.equal(n.cycle.length, beats, n.name); assert.equal(n.cycle[0], 0, n.name); }
    for (let beat = 0; beat < beats; beat += 0.5) { const m = cycle(c, beat), at = place(c, m); for (const n of c.nodes) { if (n.aim) { const D = gap(at, n); assert.ok(D >= n.length && D < 2 * n.length - 0.03, `${id} ${n.name} at ${beat}: ${D.toFixed(2)} apart, each ${n.length} long`); } if (n.joint) assert.ok(lowest(c, n.name, m) > -0.02, `${id} ${n.name} at ${beat}: ${lowest(c, n.name, m).toFixed(2)}`); } }
  }
});
test('a garbage truck tips its bins over the sill and leaves them standing when the tailgate goes up', () => {
  const c = make('garbage'), by = Object.fromEntries(c.nodes.map((n) => [n.name, n])), sill = by.Taillight_L.prims.LightTail.pos[1] + by.Taillight_L.pivot[1]; for (const s of 'LR') { assert.deepEqual([by[`Bin_${s}`].joint, by[`Bin_${s}`].cycle, by[`Bin_${s}`].pivot], [by[`Comb_${s}`].joint, by[`Comb_${s}`].cycle, by[`Comb_${s}`].pivot]); const up = place(c, { [`Bin_${s}`]: 9 }), lid = up[`Lid_${s}`]; assert.ok(lid.p[1] > sill + 0.3, `bin mouth at ${lid.p[1]}`); }
  assert.equal(place(c, { Tailgate: 9 }).Bin_L.p[1], by.Bin_L.pivot[1]); assert.ok(lowest(c, 'Tailgate', { Tailgate: 9 }) > 1.2, 'room to empty it');
});
test('a fire ladder rests over the cab, and its tip goes high', () => {
  const c = make('fireengine'), cab = c.design.height; assert.ok(lowest(c, 'Ladder', {}) > cab + 0.1); const top = place(c, { Ladder: -9, Ladder_2: 99, Ladder_3: 99 }).Ladder_3.p[1]; assert.ok(top > 10, `${top}`);
});
