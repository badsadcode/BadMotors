/** Cargo: how much fits where, that the room is really clear, and what opens it. */
import test from 'node:test'; import assert from 'node:assert/strict';
import { buildCar } from '../core/car.js'; import { TYPES, CONTROLS, limits } from '../core/presets.js'; import { toGLB, vehicleData } from '../core/glb.js';

const make = (type, more = {}) => buildCar({ type, era: TYPES[type].home ?? '90s', seed: 0, set: {}, ...more }), types = Object.keys(TYPES), LOAD = /^(cargo|container|containers|car)$/;
/** What must be able to carry something, by what it is for. */
const CARRY = ['sedan', 'maluch', 'supercar', 'estate', 'van', 'pickup', 'flatbed', 'boxtruck', 'truck6x6', 'tanker6x6', 'dumper', 'mixer', 'containertruck', 'logger', 'garbage', 'laweta', 'boxcar', 'gondola', 'hopper', 'tankcar', 'flatcar', 'minecart', 'wheelbarrow', 'handcart', 'horsecart', 'haywagon', 'farmtrailer', 'trolley', 'forklift', 'airlifter', 'heavylift', 'boxsemi', 'curtainsemi', 'flatsemi', 'tanksemi', 'dumpsemi', 'lowsemi', 'carsemi', 'cartrailer', 'carhauler', 'eighteen', 'eurorig', 'cutter', 'trawler', 'pirate', 'cog', 'longship', 'ferry', 'containership', 'barge', 'pusher', 'lander', 'dropship', 'touring'];
const inBox = (car, n) => { const [w, h, l] = n.cargo.size, [x, y, z] = n.pivot, e = 0.012, by = new Map(car.nodes.map((q) => [q.name, q])), chain = (q) => { const out = []; for (; q; q = by.get(q.parent)) out.push(q); return out; }, own = chain(by.get(n.parent)).find((q) => q.part === 'container'); let hits = 0, who = '';
  for (const q of car.nodes) { if (!q.tris) continue; const c = chain(q); if (own ? !c.includes(own) : c.some((s) => LOAD.test(s.part))) continue;
    for (const p of Object.values(q.prims)) for (let i = 0; i < p.idx.length; i += 3) { const t = [0, 1, 2].map((j) => [0, 1, 2].map((a) => p.pos[p.idx[i + j] * 3 + a] + q.pivot[a] - [x, y, z][a])); if (t.every((v) => v[0] > w / 2) || t.every((v) => v[0] < -w / 2) || t.every((v) => v[1] > h) || t.every((v) => v[1] < 0) || t.every((v) => v[2] > l / 2) || t.every((v) => v[2] < -l / 2)) continue;
      let hit = false; const N = 24; for (let u = 0; u <= N && !hit; u++) for (let v = 0; u + v <= N && !hit; v++) { const s = [0, 1, 2].map((a) => (t[0][a] * u + t[1][a] * v + t[2][a] * (N - u - v)) / N); hit = Math.abs(s[0]) < w / 2 - e && s[1] > e && s[1] < h - e && Math.abs(s[2]) < l / 2 - e; } if (hit) { hits++; who = q.name; } } }
  return [hits, who]; };
function check(car, id) {
  const by = new Map(car.nodes.map((n) => [n.name, n])), { min, max } = car.bounds; assert.equal(by.size, car.nodes.length, `${id}: two parts share a name`);
  for (const n of car.spaces) { const { size, volume, doors = [], kind, open } = n.cargo, who = `${id} ${n.name}`; assert.ok(by.has(n.parent), who); assert.match(kind, /^(trunk|bed|hold|deck|tank|container)$/, who); assert.ok([...size, ...n.pivot, volume].every(Number.isFinite) && size.every((v) => v >= 0.15) && volume > 0, `${who}: ${size}`);
    for (const a of [0, 2]) assert.ok(n.pivot[a] - size[a] / 2 > min[a] - 0.02 && n.pivot[a] + size[a] / 2 < max[a] + 0.02, `${who} sticks out`); assert.ok(n.pivot[1] > min[1] && (open || n.pivot[1] + size[1] < max[1] + 0.05), `${who}: floor at ${n.pivot[1]}`);
    for (const q of doors) { const d = by.get(q); assert.ok(d && (d.hinge || d.slide || d.joint), `${who}: ${q} does not open`); }
    if (kind !== 'tank' && car.design.shape !== 'containership') { const [hits, part] = inBox(car, n); assert.equal(hits, 0, `${who}: ${hits} faces of ${part} stand in it`); } }
}

test('whatever is made to carry has room, and nothing drawn stands in it', () => { for (const t of types) { const c = make(t); check(c, t); if (CARRY.includes(t)) assert.ok(c.spaces.length, `${t} has no room`); } });

test('the room follows the sliders', () => {
  for (const [i, t] of types.entries()) if (CARRY.includes(t) || i % 6 === 0) for (const end of [0, 1]) { const d = make(t).design, set = {}; for (const [, k] of CONTROLS) if (/^(length|width|height|wheelbase|wheelRadius)$/.test(k) && k in d) set[k] = limits(t, k)[end]; const c = make(t, { set }); check(c, `${t} ${end ? 'biggest' : 'smallest'}`); if (CARRY.includes(t) && end) assert.ok(c.spaces.length, `${t} lost its room`); }
  const long = (l) => make('boxsemi', { set: { length: l } }).spaces[0].cargo.size[2]; assert.ok(Math.abs(long(14) - long(12) - 2) < 0.05);
});

test('the right lid for the right trunk', () => {
  const one = (t, more) => make(t, more).spaces[0]; assert.deepEqual(one('sedan').cargo.doors, ['Trunk']); assert.ok(one('sedan').pivot[2] < -1); assert.match(one('maluch').cargo.doors[0], /^Hood/); assert.ok(one('maluch').pivot[2] > 0.5, 'the engine is in the back');
  assert.deepEqual(one('van').cargo.doors, ['Door_BL', 'Door_BR']); assert.ok(one('estate').cargo.volume > one('sedan').cargo.volume); assert.ok(!make('boxtruck').spaces[0].cargo.doors.some((d) => /Door_F/.test(d))); assert.equal(one('dumper').parent, 'Dump', 'the load tips with the tub');
});

test('things fit into each other: a car into the plane, a pallet into the box', () => {
  const size = (c) => c.bounds.max.map((v, a) => v - c.bounds.min[a]), fits = (s, room) => assert.ok(s.every((v, a) => v < room.cargo.size[a]), `${s} into ${room.cargo.size}`); fits(size(make('suv')), make('airlifter').spaces[0]); fits(size(make('maluch')), make('heavylift').spaces[0]); fits(size(make('eurorig')), make('ferry').spaces[0]); fits(size(make('tank')), make('lander').spaces[0]);
  const c = make('flatsemi').spaces, box = c.find((n) => n.cargo.kind === 'container'), deck = c.find((n) => n.cargo.kind === 'bed'); assert.ok(box.cargo.volume > 60 && box.cargo.volume < 70, `a forty-foot box holds ${box.cargo.volume}`); assert.ok(deck.cargo.open); assert.equal(box.cargo.doors.length, 2);
  for (const cargo of ['none', 'crates', 'gravel']) assert.deepEqual(make('gondola', { set: { cargo } }).spaces[0].cargo, make('gondola').spaces[0].cargo, 'a load takes no room away');
});

test('a trailer brings its own room; far away there is none; the GLB carries it', () => {
  const pair = make('sedan', { set: { tow: 'trailer' } }), T = pair.spaces.filter((n) => n.name.endsWith('_T')); assert.equal(T.length, 1); assert.equal(T[0].parent, 'Trailer'); assert.deepEqual(T[0].cargo.doors, ['Tailgate_T']); check(pair, 'sedan with a trailer');
  const c = make('touring'), g = toGLB(c), dv = new DataView(g.buffer, g.byteOffset), j = JSON.parse(new TextDecoder().decode(g.subarray(20, 20 + dv.getUint32(12, true)))), marks = j.nodes.filter((n) => n.extras?.noor?.marker === 'cargo'); assert.equal(marks.length, c.spaces.length); assert.equal(j.asset.extras.vehicle.spaces, marks.length); assert.ok(marks.every((n) => n.mesh === undefined && n.extras.noor.size.length === 3 && n.extras.noor.doors.length === 1));
  for (const lod of [1, 2]) { const f = make('boxtruck', { lod }); assert.equal(f.spaces.length, 0); assert.ok(!f.nodes.some((n) => n.cargo)); assert.equal(vehicleData(f).spaces, undefined); }
});
