import test from 'node:test';
import { assert, buildCar, eras, sound, rng } from './helpers.mjs'; import { OPTIONS, PURPOSES, TYPES, design, limits } from '../core/presets.js'; import { buildSkin } from '../core/body.js'; import { LODS } from '../core/car.js';

const at = (over = {}) => buildCar({ type: 'powerhauler', era: '40s', purpose: 'civilian', seed: 0, set: {}, ...over }), box = (c, name, below = 9) => { const n = c.nodes.find((q) => q.name === name), lo = [9, 9, 9], hi = [-9, -9, -9]; for (const g of Object.values(n.prims)) for (let i = 0; i < g.pos.length; i++) { if (g.pos[i - (i % 3) + 1] + n.pivot[1] > below) continue; const v = g.pos[i] + n.pivot[i % 3]; lo[i % 3] = Math.min(lo[i % 3], v); hi[i % 3] = Math.max(hi[i % 3], v); } return { lo, hi }; };
test('the old truck keeps its wheels under its fenders and its bed between them', () => {
  const r = rng(5); for (let i = 0; i < 24; i++) {
    const set = {}; if (i) for (const k of ['width', 'wheelbase', 'wheelRadius', 'tyreWidth', 'clearance', 'frontTaper']) { const [lo, hi] = limits('powerhauler', k); set[k] = lo + (hi - lo) * (0.25 + r() * 0.5); }
    const c = at({ set, seed: i }), id = JSON.stringify(set); sound(c, id);
    for (const w of ['FL', 'RL']) { const f = box(c, 'Fender_' + w), t = box(c, 'Wheel_' + w); assert.ok(f.hi[0] >= t.hi[0] - 0.03 && f.hi[1] > t.hi[1], `${id} ${w}`); }
    const lamp = box(c, 'Headlight_L'), fender = box(c, 'Fender_FL'); assert.ok(lamp.hi[0] < fender.hi[0] + 0.02 && lamp.lo[1] < fender.hi[1] + 0.03, id + ' the lamp stands on the fender');
    assert.ok(box(c, 'Bed', box(c, 'Wheel_RL').hi[1]).hi[0] < box(c, 'Wheel_RL').lo[0] + 0.02, id + ' bed');
  }
});
test('lamps on pods and a steel box suit other vehicles too', () => {
  for (const type of ['sedan', 'gazik', 'supercar', 'van', 'bonnet']) for (const lod of [0, 1, 2]) { const c = buildCar({ type, era: '40s', set: { lamps: 'pods', ...(type === 'bonnet' && { load: 'express' }) }, lod }); sound(c, type); assert.ok(c.nodes.some((n) => n.name === 'Headlight_L'), type); }
});
test('the old hood opens in two halves, and in one piece where something sits on it', () => {
  const hoods = (set) => at({ set }).nodes.filter((n) => /^Hood/.test(n.name)); const [l, r] = hoods({});
  assert.ok(l.hinge.max > 0 && r.hinge.max === -l.hinge.max); assert.deepEqual(l.pivot, r.pivot); for (const n of [l, r]) assert.ok(Object.keys(n.prims).length, n.name);
  assert.equal(hoods({ scoop: 'big' }).length, 1); assert.equal(at({ purpose: 'wasteland' }).nodes.filter((n) => /^Hood/.test(n.name)).length, 1);
});
test('with any load but a box with sides, the deck lies above the back wheels and needs no fenders', () => {
  for (const load of Object.keys(OPTIONS.load)) for (const lod of [0, 1, 2]) {
    const c = at({ set: { load }, lod }), narrow = /planks|canvas|express/.test(load); sound(c, load); assert.equal(c.nodes.some((n) => n.name === 'Fender_RL'), narrow, load);
    if (load === 'flat') assert.ok(box(c, 'Bed').lo[1] > box(c, 'Wheel_RL').hi[1], load);
  }
});
test('the short old nose never folds the hood over, however round it is', () => {
  for (const type of ['powerhauler']) for (const era of eras) for (const noseRound of [0, 0.08, 0.15]) for (const noseCorner of [0.06, 0.15, 0.3]) {
    const S = buildSkin(design({ type, era, set: { noseRound, noseCorner } }), LODS[0]); S.hood.forEach((c, i) => assert.ok(c[1][2] < c[0][2], `${type} ${era} ${noseRound} ${noseCorner} column ${i}`));
  }
});
test('a door over the front wheel still swings outwards, all of it', () => {
  const c = buildCar({ type: 'bochenek', era: '60s' }), n = c.nodes.find((q) => q.name === 'Door_FL'), a = n.hinge.max * 0.5, s = Math.sin(a), C = Math.cos(a), d = c.design; let inside = 0;
  for (const g of Object.values(n.prims)) for (let i = 0; i < g.pos.length; i += 3) { const x = g.pos[i] * C + g.pos[i + 2] * s; if (x + n.pivot[0] < d.width / 2 - d.tumblehome - 0.2) inside++; } assert.equal(inside, 0);
});
test('hooded lamps and painted slats suit other vehicles too', () => {
  for (const type of ['sedan', 'gazik', 'supercar', 'van', 'bonnet', 'maluch']) for (const lod of [0, 1, 2]) { const c = buildCar({ type, era: '60s', set: { lamps: 'hooded', grille: 'slats' }, lod }); sound(c, type); assert.ok(c.nodes.some((n) => n.name === 'Headlight_L'), type); }
});
test('a curved screen never bulges out ahead of a short nose', () => {
  const r = rng(9); for (let i = 0; i < 160; i++) { const type = ['cranetruck', 'containertruck', 'dumper', 'bochenek'][i % 4], set = { frontOverhang: 0.55 + r() * 0.6, noseLean: r() * 0.25, noseRound: r() * 0.15, screenBase: -0.9 + r() * 0.6 }; sound(buildCar({ type, era: eras[i % eras.length], lod: 2, set }), type + JSON.stringify(set)); }
});
const PREWAR = ['flivver', 'boxsedan', 'oldvan', 'staketruck', 'speedster', 'streetcoupe', 'gangster', 'kumpel', 'grandroadster', 'streamliner', 'farmpickup'];
test('cars from before the war survive their sliders, with the wheels under the fenders and the nose between them', () => {
  const r = rng(23); PREWAR.forEach((type, t) => { for (let i = 0; i < 9; i++) {
    const set = {}; if (i) for (const k of ['length', 'width', 'wheelbase', 'wheelRadius', 'tyreWidth', 'clearance', 'screenBase', 'noseY', 'height', 'frontOverhang']) { const [lo, hi] = limits(type, k); set[k] = lo + (hi - lo) * (0.15 + r() * 0.7); }
    const c = buildCar({ type, era: i % 3 ? TYPES[type].home : eras[(t + i) % eras.length], purpose: 'civilian', seed: i, set, lod: i % 3 }), id = `${type} ${i} ${JSON.stringify(set)}`; sound(c, id);
    for (const w of ['FL', 'RL']) { const f = box(c, 'Fender_' + w), q = box(c, 'Wheel_' + w); assert.ok(f.hi[0] >= q.hi[0] - 0.05 && f.hi[1] > q.hi[1] && q.lo[1] > -0.03, `${id} ${w}`); }
    assert.ok(box(c, 'Headlight_L').hi[0] < box(c, 'Fender_FL').hi[0] + 0.03, id + ' lamp');
  } });
});
test('they take every job, and every wheel, bumper and spare', () => {
  Object.keys(PURPOSES).forEach((purpose, j) => PREWAR.forEach((type, t) => { const pick = (k, q) => Object.keys(OPTIONS[k])[(j + t * q) % Object.keys(OPTIONS[k]).length], set = j % 2 ? { rim: pick('rim', 1), bumper: pick('bumper', 3), spare: pick('spare', 1), tyres: pick('tyres', 1) } : {}; sound(buildCar({ type, era: TYPES[type].home, purpose, seed: j, set, lod: (j + t) % 3 }), `${type} ${purpose} ${JSON.stringify(set)}`); }));
});
test('an everyday type borrows a body from before the war, and keeps its own name', () => {
  for (const type of ['sedan', 'coupe', 'city', 'van', 'pickup', 'fullsize']) for (const era of ['20s', '30s']) { const c = buildCar({ type, era }); assert.ok(c.nodes.some((n) => n.name === 'Step_L') && c.nodes.some((n) => n.name === 'Fender_FL'), `${type} ${era}`); }
  assert.ok(!buildCar({ type: 'sedan', era: '40s' }).nodes.some((n) => n.name === 'Step_L'));
});
