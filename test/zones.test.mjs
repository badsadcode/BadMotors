// The settings are sorted by part of the car: nothing may get lost, and pointing at a part must lead somewhere useful.
import test from 'node:test'; import assert from 'node:assert/strict';
import { ZONES, keysOf, offers, zoneOf } from '../zones.js'; import { CONTROLS, OPTIONS, TYPES } from '../core/presets.js'; import { buildCar } from '../core/car.js';

test('every slider and option has exactly one home', () => {
  const homes = Object.keys(ZONES).flatMap(keysOf), all = [...CONTROLS.map((c) => c[1]), ...Object.keys(OPTIONS)];
  assert.deepEqual([...homes].sort(), [...all].sort());
  for (const z of Object.values(ZONES)) { for (const k of [...z.main, ...z.more]) assert.ok(CONTROLS.some((c) => c[1] === k), k + ' is a slider'); for (const k in z.options) assert.ok(k in OPTIONS, k + ' is an option'); }
});
test('every part of every type leads to a zone that has something in it', () => {
  for (const type of Object.keys(TYPES)) { const { nodes, design } = buildCar({ type, era: TYPES[type].home ?? '80s', purpose: 'civilian', seed: 0, set: {}, lod: 0 }); for (const n of nodes) for (const along of [0, 0.5, 1]) for (const y of [0.5, 3]) assert.ok(offers(zoneOf(n.name, { along, y }, design), design), `${type} ${n.name}`); }
});
test('the obvious parts lead to the obvious zones', () => {
  const { design } = buildCar({ type: 'sedan', era: '70s', purpose: 'civilian', seed: 0, set: {} }), at = (n, along = 0.5, y = 0.6) => zoneOf(n, { along, y }, design);
  assert.deepEqual([at('Wheel_FL'), at('Hood'), at('Door_FL'), at('Trunk'), at('Windshield'), at('Body', 0.95), at('Body', 0.05), at('Body'), at('Body', 0.5, 1.35)], ['wheels', 'front', 'sides', 'rear', 'cabin', 'front', 'rear', 'sides', 'cabin']);
});
