/**
 * The flatbed tow truck (`load: 'slide'`): a deck that slides back along a tilting frame and then tips until its tail lies on the road, and the car that stands on it.
 * extras.js (cargoBed) calls it like the bodies in bodies.js. Side views are [z, y], as in rig.js.
 */
import { space } from './holds.js';
import { lerp } from './mesh.js';
import { tools } from './bodies.js';
import { X, plate, pin, ram, fit } from './rig.js';
import { spread } from './rail.js';
import { TYPES } from './presets.js';

const Z = [0, 0, 1], TIP = 0.02; // how high the tail stays above the road
/** The truck's own frame ends here: behind it the deck comes down. */
export const frameEnd = (back) => back + 0.4;

export function slideBed(k0, box, { w, y, L, front, back, railY, fine }) {
  const k = tools(k0, box, fine), { d, lod, node } = k, hub = [frameEnd(back), y - 0.12], slide = +(L * 0.5).toFixed(3), wedge = 0.5, hw = w / 2;
  // ---- how far it has to tip: found by halving
  const over = hub[0] - back + slide, drop = y - 0.085 - hub[1]; let lo = 0, hi = 0.8; for (let i = 0; i < 30; i++) { const a = (lo + hi) / 2; if (hub[1] + drop * Math.cos(a) - over * Math.sin(a) > TIP) lo = a; else hi = a; }
  const a0 = [hub[0] + Math.min(0.5, L * 0.08), railY - 0.16], b0 = [hub[0] + Math.min(1.9, L * 0.46), y - 0.13], lim = fit(a0, b0, hub, [-lo, 0]);
  const frame = node('Tilt', 'Body', [0, hub[1], hub[0]], { part: 'tilting frame', joint: { axis: X, min: lim[0], max: 0 }, cycle: [0, 0, 0, lim[0], lim[0], lim[0], 0, 0, 0] });
  const bed = node('Bed', frame, [0, y, (front + back) / 2], { part: 'bed', joint: { axis: Z, slide: true, min: -slide, max: 0 }, cycle: [0, 0, -slide, -slide, -slide, -slide, -slide, 0, 0] });
  for (const m of [1, -1]) box([m * 0.27, y - 0.13, (hub[0] + front - 0.1) / 2], [0.09, 0.1, front - 0.1 - hub[0]], 'Trim', frame); pin(k, hub, 0.44, 0.045, frame);
  if (lod.detail) ram(k, 'Tilt', ['Body', a0], [frame, b0], hub, lim, 0, 0.065);
  // ---- the deck: steel plate with a rim, thin at the tail so a low car can drive up
  const zw = back + wedge, len = front - zw, mid = (front + zw) / 2;
  box([0, y - 0.04, mid], [w, 0.08, len], 'Rim', bed); plate(k, [[zw, y], [back, y - 0.055], [back, y - 0.085], [zw, y - 0.08]], [-hw, hw], 'Rim', bed);
  for (const m of [1, -1]) { box([m * (hw - 0.02), y - 0.015, mid], [0.07, 0.17, len - 0.01], 'Paint', bed); if (fine) for (const q of spread(zw + 0.3, front - 0.4, 3)) box([m * (hw + 0.018), y - 0.03, q], [0.012, 0.05, 0.1], 'LightIndicator', bed); }
  if (lod.detail) { for (const z of spread(zw + 0.1, front - 0.7, fine ? 9 : 5)) box([0, y + 0.004, z], [w - 0.16, 0.012, 0.035], 'Mechanical', bed); for (const m of [1, -1]) box([m * hw * 0.52, y + 0.006, mid], [0.05, 0.014, len - 0.7], 'Trim', bed); } // ribs to grip, slots for the straps
  space(k, bed, { w: w - 0.1, y, h: 2.2, z0: zw, z1: front - 0.5 }, { kind: 'deck' });
  // ---- a guard behind the cab
  const top = Math.min(d.height - 0.2, y + 0.95), zg = front - 0.05, bar = (a, b, r = 0.03) => k.tube([a, b], r, 'Paint', bed, 6);
  for (const m of [1, -1]) { bar([m * (hw - 0.1), y, zg], [m * (hw - 0.1), top, zg]); if (lod.detail) bar([m * (hw - 0.1), top - 0.1, zg], [m * (hw - 0.1), y, zg - 0.45]); } bar([-hw + 0.07, top, zg], [hw - 0.07, top, zg], 0.036);
  if (lod.detail) { for (const q of [0.33, 0.66]) bar([-hw + 0.1, lerp(y, top, q), zg], [hw - 0.1, lerp(y, top, q), zg], 0.02); if (fine) for (const x of spread(-hw + 0.45, hw - 0.45, 3)) bar([x, y, zg], [x, top, zg], 0.016); for (const m of [1, -1]) k.tube([[m * hw * 0.55, top + 0.09, zg + 0.03], [m * hw * 0.55, top + 0.09, zg - 0.05]], [0.05, 0.075], 'LightHead', bed, 9); }
  // ---- the winch and its rope
  const zd = front - 0.32, yd = y + 0.15; if (lod.detail) { k.tube([[-0.2, yd, zd], [0.2, yd, zd]], 0.075, 'Mechanical', bed, 10); for (const m of [1, -1]) box([m * 0.23, y + 0.13, zd], [0.05, 0.27, 0.26], 'Paint', bed, { chamfer: 0.02 }); box([0.34, yd, zd], [0.18, 0.17, 0.17], 'Trim', bed, { chamfer: 0.03 }); }
  // ---- the car
  const on = aboard(k0, { w, y, L, nose: zd - 0.22, tail: back + 0.02, bed }); if (lod.detail) k.tube([[0, yd + 0.06, zd], on ? [0, on.hook, on.nose - 0.02] : [0, y + 0.03, zd - 0.45]], 0.012, 'Trim', bed, 4);
  if (lod.detail && !on) k.tube([[0, y + 0.03, zd - 0.45], [0, y + 0.03, zd - 0.56], [0.05, y + 0.03, zd - 0.6], [0.08, y + 0.03, zd - 0.54]], 0.016, 'LightIndicator', bed, 5);
  return { part: 'Body', y: y - 0.32, z: frameEnd(back) - 0.03 };
}

/** Stands a whole car on the deck, one detail level lighter than the truck, as a single part. One that is too long gives way to a Maluch, and that to nothing. */
function aboard({ M, d, lod, node, build }, { w, y, nose, tail, bed }) {
  if ((d.aboard ?? 'none') === 'none' || !build) return null;
  for (const type of [d.aboard, 'maluch']) {
    if (TYPES[type].length > nose - tail || TYPES[type].width > w - 0.12) continue;
    const car = build({ type, era: TYPES[type].home ?? '90s', purpose: 'civilian', lod: Math.min(2, 2 - lod.detail + 1) }), { min, max } = car.bounds, dz = nose - max[2], part = node('Carried', bed, [0, y, dz], { part: 'car' });
    for (const n of car.nodes) for (const [mat, q] of Object.entries(n.prims)) {
      const own = mat === 'Paint' ? 'Frame' : mat === 'Paint2' ? 'Plate' : mat, id = [], at = (i) => (id[i] ??= M.loose([q.pos[i * 3] + n.pivot[0], q.pos[i * 3 + 1] + n.pivot[1] - min[1] + y + 0.012, q.pos[i * 3 + 2] + n.pivot[2] + dz])), up = (i) => [q.nrm[i * 3], q.nrm[i * 3 + 1], q.nrm[i * 3 + 2]]; // `Frame` is paint without a template: the car keeps a colour of its own
      for (let i = 0; i < q.idx.length; i += 3) { const v = [q.idx[i], q.idx[i + 1], q.idx[i + 2]], f = M.face(v.map(at), own, {}, v.map(up)); if (f) f.part = part; }
    }
    return { nose, hook: y + car.design.clearance + 0.1 };
  }
  return null;
}
/** The colour of the car on the deck; car.js asks for it. */
export function aboardPaint(d) { // the first of its own that stands out from the truck
  const rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)), T = rgb(d.paint), all = TYPES[d.aboard]?.paints ?? ['#d9a51a', '#24476b'];
  return all.find((c) => Math.hypot(...rgb(c).map((v, i) => v - T[i])) > 110) ?? all[0];
}
