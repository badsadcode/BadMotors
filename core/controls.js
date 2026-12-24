/**
 * What there is to work on a vehicle, who works it, and how it moves. A control gathers the parts that move together (both flaps, a bin and its lid)
 * behind one value: 0 is the pose it was built in, 1 the far end, -1 the other end if there is one. What a value means:
 *   steer, yaw, roll   1 is to the left          pitch   1 is nose up
 *   an arm, a gun, a hook   1 is up              gear, ramps, legs   1 is moved all the way
 *   spin   the value is a speed, not a position
 * `nodes` gives for every part where it is at -1 and at 1, in radians, or metres when it slides (for `spin`: how fast it turns beside the others).
 * `by` names the places it is worked from, the usual one first; what is worked by hand has `at` instead, a spot to stand.
 * `clips()` turns all of it into animations with the rams and ropes already following, so that an engine needs no code of ours.
 */
import { pose, cycle } from './joints.js'; import { ground } from './seats.js';

const Y = [0, 1, 0];
/** Things that move by themselves: wind, the road, the engine, a rope that is pulled. */
const ALONE = /^(Vane|Pennant|Flag|Tow_Hook|Bogie|Axle|Idler|Sprocket|Roller|Roll_|Flywheel|Radar|Sensor$|Wheel_|Hull$|Thigh|Shin|Foot|Steering$)/;
/** First match wins: [name, id, use, more]. `who`: hand = from outside, crew = whoever sits there, all = everybody. */
const RULES = [
  [/^Flap_[LR]$/, 'Flaps', 'flight'], [/^Aileron_/, 'Ailerons', 'roll'], [/^Elevator_|^Stabilizer/, 'Elevators', 'pitch'], [/^Planes_/, null, 'pitch'],
  [/^Rudder|^Outboard/, 'Steering', 'steer', { behind: true }], [/^SteeringWheel$/, 'Steering', 'steer', { geared: true }], [/^Tail_Leg/, 'Steering', 'steer', { behind: true }], [/^(Nose_Leg|Steer_[LR]|Fork|Yoke|Front)$/, 'Steering', 'steer'], [/^Thruster/, null, 'steer', { behind: true }],
  [/^Gear_|^Leg_[FR][LR]$/, 'Gear', 'gear'], [/^(Leg_[LR])$/, 'Legs', 'support', { who: 'hand' }], [/^Jack_/, 'Jacks', 'support'], [/^Engine_/, 'Engines', 'flight'], [/^Pad_/, 'Pads', 'flight'],
  [/^Cannon_L/, 'Cannons_L', 'fire'], [/^Cannon_R/, 'Cannons_R', 'fire'], [/^Barrel/, 'Barrels', 'fire'], [/^Gun/, 'Guns', 'aim'], [/^(Turret|Launcher|Rack|Sensor|Kit_Harpoon)$/, null, 'aim'],
  [/^(Comb|Bin|Lid)_L$/, 'Bin_Lift_L', 'tool', { who: 'hand' }], [/^(Comb|Bin|Lid)_R$/, 'Bin_Lift_R', 'tool', { who: 'hand' }], [/^Ladder_\d/, 'Ladder_Reach', 'tool'], [/^(Mast_Inner|Carriage)$/, 'Forks', 'tool'], [/^(Net|Warp)$/, 'Net', 'tool'], [/^Water_Door/, 'Water_Doors', 'tool'], [/^Yard/, 'Yards', 'sail', { who: 'helm' }], [/^Winch_Hook$/, null, 'tool', { who: 'winch' }],
  [/^Fan/, 'Fans', 'drive', { spin: true }], [/^Propeller/, 'Propellers', 'drive', { spin: true }], [/^Rotor/, 'Rotors', 'drive', { spin: true }], [/^Oar/, 'Oars', 'drive', { spin: true, who: 'crew' }], [/^(Winch|Net_Drum|Capstan|Windlass|Drum)/, null, 'tool', { spin: true }],
];
/** Lids that are tools: worked while everybody stays where they are. `part` decides, for a `Boom` may be many things. */
const LIDS = { dump: ['tool'], boom: ['tool'], chute: ['tool', 'hand'], pump: ['drive', 'all'], ramp: ['ramp'], 'pop-up roof': ['tool', 'hand'], canvas: ['tool', 'hand'], 'slide-out room': ['tool', 'hand'], shutter: ['tool'] };

function rule(n, all) {
  const T = /_T$/.test(n.name) ? '_T' : '', name = n.name.replace(/_T$/, '');
  if (n.hinge || n.slide) { const l = LIDS[n.part]; if (!l) return null; const id = n.part === 'canvas' ? 'PopTop' : n.part === 'ramp' ? (all.has('Ramp_L' + T) ? 'Ramps' : /Upper/.test(name) ? 'Ramp' : name) : name; return { id: id + T, use: l[0], who: n.part === 'ramp' && all.has('Ramp_L' + T) ? 'hand' : l[1], lid: true }; }
  if (ALONE.test(name) && !(name === 'Sensor' && n.joint) || !(n.joint || n.spin)) return null; if (n.part === 'sail' || (name === 'Boom' && all.get('Jib')?.part === 'sail')) return { id: name + T, use: 'sail' };
  if (name === 'Outboard' && n.joint.axis[0]) return { id: name + T, use: 'tool', who: 'hand' }; // tipped up for the road
  const r = RULES.find(([q]) => q.test(name));
  if (!r) return n.joint || /^(house|crane)$/.test(n.part) ? { id: name + T, use: 'tool' } : null; return { id: (r[1] ?? name) + T, use: r[2], ...r[3] };
}

/** All controls of a finished vehicle. Farther away (LOD1 and 2) nobody has a place, so there it says only what moves. */
export function controls(out, places, vehicle, lod = 0) {
  const by = new Map(out.map((n) => [n.name, n])), found = new Map(), up = (n) => { const l = []; for (let q = n; q; q = by.get(q.parent)) l.push(q.name); return l; }, tidy = (v) => +v.toFixed(4) + 0;
  const heavy = (n) => { let z = 0, c = 0; for (const q of out) if (q.tris && up(q).includes(n.name)) for (const p of Object.values(q.prims)) for (let i = 2; i < p.pos.length; i += 3) { z += p.pos[i] + q.pivot[2] - n.pivot[2]; c++; } return c ? z / c : 1; }; // is it in front of its pivot or behind?
  for (const n of out) {
    const r = rule(n, by); if (!r) continue; const c = found.get(r.id) ?? { id: r.id, use: r.use, who: r.who, kind: 'turn', nodes: {}, list: [] }; found.set(r.id, c); c.list.push(n);
    if (r.spin) { c.kind = 'spin'; c.nodes[n.name] = n.run ?? 1; continue; }
    if (r.geared) { c.nodes[n.name] = [6.2832, -6.2832]; continue; }
    if (r.lid) { const m = n.hinge ?? n.slide; if (n.slide) c.kind = 'slide'; c.nodes[n.name] = [0, tidy(m.max)]; continue; }
    const j = n.joint ?? { axis: n.spin.axis, min: -Math.PI, max: Math.PI }; let lo = Math.abs(j.min) < 1e-6 ? 0 : j.min, hi = Math.abs(j.max) < 1e-6 ? 0 : j.max; if (j.slide) c.kind = 'slide'; if (!j.slide && hi - lo > 6.28) c.free = true;
    const flip = r.behind || /^Aileron_R/.test(n.name) || n.name === 'Planes_Front' || (!j.slide && Math.abs(j.axis[0]) > 0.7 && !/^(roll|pitch|flight|gear)$/.test(r.use) && heavy(n) > 0);
    if (!lo || !hi) c.nodes[n.name] = [0, tidy(lo || hi)]; else c.nodes[n.name] = (flip ? [hi, lo] : [lo, hi]).map(tidy);
  }
  const list = [...found.values()], role = (...r) => r.map((q) => places.find((p) => p.seat.role === q)).filter(Boolean), G = !lod && ground(out);
  for (const c of list) {
    if (c.kind === 'spin') { const m = Math.max(...Object.values(c.nodes).map(Math.abs)); let least = Math.min(...Object.values(c.nodes).map(Math.abs)); if (!(least > 0)) least = m; for (const k in c.nodes) c.nodes[k] = Math.round(c.nodes[k] / least) || 1; }
    else c.range = [Object.values(c.nodes).some(([a]) => a) ? -1 : 0, 1];
    const n = c.list[0], chain = up(n), aboard = places.filter((p) => (p.parent !== 'Body' && p.parent !== 'Trailer') && chain.includes(p.parent)), who = c.who; delete c.who; delete c.list; if (lod) continue;
    const pilots = role('driver', 'copilot'), flies = vehicle?.on === 'air' || pilots.length > 1; let seats = [];
    if (who === 'crew') seats = places.filter((p) => p.seat.role === 'crew'); else if (who === 'all') seats = places; else if (who === 'winch') seats = places.filter((p) => p.seat.role === 'passenger').sort((a, b) => Math.hypot(...a.pivot.map((v, i) => v - n.pivot[i])) - Math.hypot(...b.pivot.map((v, i) => v - n.pivot[i]))).slice(0, 1);
    else if (who !== 'hand') seats = /^(aim|fire)$/.test(c.use) ? [role('gunner', 'operator')[0] ?? (/^Kit/.test(n.name) ? role('passenger')[0] : null) ?? role('driver')[0]].filter(Boolean) : aboard.filter((p) => /operator|driver/.test(p.seat.role)).slice(0, 1);
    if (!seats.length && who !== 'hand') { const o = /^(Turntable|Ladder|Jack)/.test(c.id) ? role('operator') : []; seats = o.length ? o : flies ? pilots : role('driver'); }
    if (seats.length) c.by = [...new Set(seats.map((p) => p.name))];
    else { let x = 0, a = 1e9, b = -1e9; const s = n.pivot[0] < -0.05 ? -1 : 1; for (const q of out) if (q.tris && up(q).includes(n.name)) for (const p of Object.values(q.prims)) for (let i = 0; i < p.pos.length; i += 3) { x = Math.max(x, s * (p.pos[i] + q.pivot[0])); a = Math.min(a, p.pos[i + 2] + q.pivot[2]); b = Math.max(b, p.pos[i + 2] + q.pivot[2]); } c.at = G.walk([s * (x + 0.35), 0, (a + b) / 2], [s, 0]).map((v) => +v.toFixed(3) + 0); }
  }
  return list;
}

/** Where the parts of one control are at this value: ready for `pose()`. A spinning one takes the angle it has reached. */
export const moved = (c, v) => Object.fromEntries(Object.entries(c.nodes).map(([k, q]) => [k, c.kind === 'spin' ? q * v : v < 0 ? q[0] * -v : q[1] * v]));

const lcm = (a, b) => { let x = a, y = b; while (y) [x, y] = [y, x % y]; return (a / x) * b; }, TEMPO = 0.9, FINE = 8, SIDE = 12;
/** Animations: one for each control, and `Work`, the vehicle's whole working day in a loop. Each is { name, loop, times, tracks: { node: { rotation, translation, scale } } } and holds only what really moves. */
export function clips(car) {
  const list = [], by = new Map(car.nodes.map((n) => [n.name, n]));
  const film = (name, loop, times, at) => {
    const tracks = {}, shots = times.map((_, i) => pose(car, at(i)));
    for (const n of car.nodes) {
      const all = shots.map((s) => s[n.name] ?? {}), up = by.get(n.parent)?.pivot ?? [0, 0, 0], home = n.pivot.map((v, a) => v - up[a]), t = {};
      if (all.some((q) => Math.abs(q.turn ?? 0) > 1e-5)) { let last = null; t.rotation = new Float32Array(all.flatMap(({ turn = 0, axis = Y }) => { const l = Math.hypot(...axis), s = Math.sin(turn / 2) / l; let q = [axis[0] * s, axis[1] * s, axis[2] * s, Math.cos(turn / 2)]; if (last && q.reduce((a, v, i) => a + v * last[i], 0) < 0) q = q.map((v) => -v); return (last = q); })); }
      if (all.some((q) => Math.abs(q.move ?? 0) > 1e-5)) t.translation = new Float32Array(all.flatMap(({ move = 0, axis = Y }) => home.map((v, a) => v + axis[a] * move)));
      if (all.some((q) => Math.abs((q.stretch ?? 1) - 1) > 1e-5)) t.scale = new Float32Array(all.flatMap(({ stretch = 1 }) => [1, stretch, 1]));
      if (Object.keys(t).length) tracks[n.name] = t;
    }
    if (Object.keys(tracks).length) list.push({ name, loop, times: new Float32Array(times), tracks });
  };
  for (const c of car.controls ?? []) {
    if (c.kind === 'spin') { const N = 8 * Math.max(...Object.values(c.nodes).map(Math.abs)); film(c.id, true, Array.from({ length: N + 1 }, (_, i) => i / N), (i) => moved(c, (i / N) * Math.PI * 2)); continue; }
    const [a, b] = c.range, N = (b - a) * SIDE; film(c.id, false, Array.from({ length: N + 1 }, (_, i) => i / SIDE), (i) => moved(c, a + i / SIDE));
  }
  const own = car.nodes.filter((n) => n.cycle || n.stride || n.run); if (!own.length || !car.joints) return list; // a day has as many beats as the longest part, and ends where it began
  const beats = own.reduce((b, n) => lcm(b, n.stride?.beats ?? n.cycle?.length ?? 1), 1), whole = (n) => (Math.round((n.run * beats) / (Math.PI * 2)) || Math.sign(n.run)) * Math.PI * 2 / beats, even = { ...car, nodes: car.nodes.map((n) => (n.run ? { ...n, run: whole(n) } : n)) };
  film('Work', true, Array.from({ length: beats * FINE + 1 }, (_, i) => i / FINE / TEMPO), (i) => cycle(even, i / FINE)); return list;
}
