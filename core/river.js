/** River traffic: a barge without an engine, and the pusher that shoves it along with two tall knees. y = 0 is the water, bow +Z. */
import { space } from './holds.js';
import { lerp } from './mesh.js';
import { SIDES, X, Y, plate } from './rig.js'; import { spread } from './rail.js'; import { nav } from './wings.js'; import { cargo } from './parts.js'; import { TYPES } from './presets.js';
import { vessel, posts, guard, port, screw, bumper, bollard, buoy, radar, anchor, raft, TURN } from './ships.js'; import { afloat, house, sash, door, bridge, lamp } from './boats.js';
const at = (v) => () => v;

/**
 * Draws something on a node of its own instead of on Body: whatever `draw` hangs on Body hangs on `name`.
 * towed: it belongs to another vehicle; its parts get `_T` behind their names and nothing on it works by itself.
 */
export function group(k, name, draw, towed = false) {
  const from = k.M.f.length, id = (p) => (!p || p === 'Body' ? name : towed && p !== name && !p.endsWith('_T') ? p + '_T' : p);
  const out = draw({ ...k, node: (n, parent, pivot, { joint, cycle, run, ...more } = {}) => k.node(id(n), id(parent), pivot, { ...more, ...(!towed && { ...(joint && { joint }), ...(cycle && { cycle }), ...(run && { run }) }) }) });
  for (const f of k.M.f.slice(from)) if (f.part === 'Body') f.part = name; return out;
}

/** The barge between zr (her stern) and zr + L. The hold's floor stays above the water: games and the preview draw the sea as one flat sheet. */
function hold(k, { L, W, H, D, zr, freight }) {
  const { lod, fine } = k, w = W / 2, zb = zr + L, s = L / 40, side = 0.8 * Math.min(1, w / 4.5), yr = 0.95, a = zr + 3.4 * s, e = zb - 5.2 * s, floor = 0.12, bow = (t) => (t > 0.93 ? 1 - 0.3 * ((t - 0.93) / 0.07) ** 2 : 1), up = (t) => yr + (t > 0.87 ? 0.35 * ((t - 0.87) / 0.13) ** 2 : 0), deck = (z) => up((z - zr) / L);
  const V = vessel(k, { cap: side, capMat: 'DeckGrey', wall: 'Scrap', cuts: [zr + 0.93 * L], rows: [{ z0: zr, z1: zb, y: up, w: (t) => bow(t) * w, mat: 'Paint' }, { z0: zr + 0.03, z1: zb - 0.5 * s, y: at(0.16), w: (t) => bow(t) * w * 0.995, mat: 'Antifoul' }, { z0: zr + 1.6 * s, z1: zb - 4.2 * s, y: at(-D + 0.12), w: at(w * 0.97), mat: 'Antifoul' }, { z0: zr + 1.7 * s, z1: zb - 4.4 * s, y: at(-D), w: at(0) }],
    decks: [{ to: a, y: deck, mat: 'DeckGrey' }, { to: e, y: at(floor), mat: 'Scrap', camber: 0 }, { to: 99, y: deck, mat: 'DeckGrey' }] });
  // ---- the coaming round the hold, with ribs outside
  const x = w - side, t = 0.14, top = H, yc = yr - 0.02; for (const m of [1, -1]) { k.box([m * (x + t / 2), (yc + top) / 2, (a + e) / 2], [t, top - yc, e - a + 2 * t], 'Paint2'); if (lod.detail) { k.box([m * (x + t / 2 + 0.03), top - 0.06, (a + e) / 2], [t + 0.12, 0.09, e - a + 2 * t], 'Paint'); for (const z of spread(a, e, fine ? 14 : 7)) k.box([m * (x + t + 0.05), (yc + top) / 2 - 0.05, z], [0.1, top - yc - 0.1, 0.08], 'Paint2'); } }
  for (const [z, q] of [[a, -1], [e, 1]]) { k.box([0, (yc + top) / 2, z + (q * t) / 2], [2 * x, top - yc, t], 'Paint2'); if (lod.detail) k.box([0, top - 0.06, z + q * (t / 2 + 0.03)], [2 * x, 0.09, t + 0.12], 'Paint'); }
  // ---- what is in it
  if (['coal', 'sand', 'gravel'].includes(freight)) { const n = 3, l = (e - a) / n; for (let i = 0; i < n; i++) cargo(k, freight, { w: 2 * x - 0.02, L: l, y: floor, mid: a + (i + 0.5) * l, h: (top - floor - 0.95) / 0.62, peak: 0.88, mark: false }); }
  space(k, 'Body', { w: 2 * x, y: floor, h: top - floor + 0.05, z0: a, z1: e });
  if (freight === 'covered') { const n = 6, l = (e - a) / n; for (let i = 0; i < n; i++) { const z = a + (i + 0.5) * l, hi = i % 2, y = top + 0.01 + (hi ? 0.2 : 0), N = k.node(`Hatch_${i + 1}`, 'Body', [0, y, z], { part: 'hatch', ...(!hi && { joint: { axis: [0, 0, 1], min: 0, max: l, slide: true }, cycle: [0, 0, 0.5, 1, 1, 1, 0.5, 0].map((q) => q * l) }) }), c = x + t + (hi ? 0.1 : 0.02), g = l / 2 + (hi ? 0.1 : -0.01);
    plate(k, [[-c, y - (hi ? 0.2 : 0)], [c, y - (hi ? 0.2 : 0)], [c, y + 0.06], [c * 0.55, y + 0.15], [-c * 0.55, y + 0.15], [-c, y + 0.06]], [z - g, z + g], 'Rim', N, 'front'); } }
  // ---- fore and aft: bollards, winch, anchors, a lamp at each corner
  for (const m of [1, -1]) { for (const z of [zr + 0.9 * s, zr + 2.4 * s, zb - 2.6 * s]) bollard(k, [m * (w * 0.78), deck(z), z], 1.4); if (lod.detail) { bumper(k, [m * (w + 0.0), 0.62, lerp(a, e, 0.3)], 0.36, m); bumper(k, [m * (w + 0.0), 0.62, lerp(a, e, 0.72)], 0.36, m); } const z = zb - 0.9 * s, p = V.half(z, 9) - 0.25; if (lod.detail) k.tube([[m * p, deck(z), z], [m * p, deck(z) + 0.55, z]], 0.03, 'Trim', 'Body', 5); lamp(k, [m * p, deck(z) + 0.6, z], `Light_Bow_${m > 0 ? 'L' : 'R'}`, 'LightHead', 0.08); }
  { const z = zb - 3.7 * s, y = deck(z); k.box([0, y + 0.32, z], [1.5, 0.64, 0.7], 'Frame', 'Body', { chamfer: 0.05 }); if (lod.detail) for (const m of [1, -1]) k.tube([[m * 0.75, y + 0.42, z], [m * 1.2, y + 0.42, z]], [0.3, 0.24], 'Mechanical', 'Body', 11); }
  const P = k.node('Push_Plate', 'Body', [0, yr, zr], { part: 'coupling', couple: 'push knees' }); for (const m of [1, -1]) k.box([m * 0.5 * w, 0.56, zr + 0.02], [0.9, 0.7, 0.04], 'Mechanical', P); // the length counts from here
  return { V, deck };
}

export function barge(k) {
  const { d } = k, L = d.length, { V } = hold(k, { L, W: d.width, H: d.height - (d.freight === 'covered' ? 0.36 : 0), D: d.draught, zr: -L / 2, freight: d.freight });
  k.couple = { type: 'push plate', at: [0, 0.95, +(-L / 2).toFixed(3)] }; return afloat(k, V, 0.866);
}

/** A river pusher: a flat box with a square bow, two screws, and a wheelhouse that rides up on a column to see over the load and down to get under a bridge. */
export function pusher(k) {
  const { d, lod, fine } = k, L = d.length, s = L / 19, w = d.width / 2, b = w / 4.1, H = d.height, D = d.draught, z1 = L / 2, z0 = -z1, zn = z1 - 0.45, yr = 1.3, h = (H - yr) / 7.6, soft = (t) => (t < 0.08 ? 1 - 0.1 * (1 - t / 0.08) ** 2 : t > 0.95 ? 1 - 0.05 * ((t - 0.95) / 0.05) ** 2 : 1);
  const V = vessel(k, { cap: 0.12, capMat: 'Trim', cuts: [z0 + 0.08 * (zn - z0)], rows: [{ z0, z1: zn, y: at(yr), w: (t) => soft(t) * w, mat: 'Paint2' }, { z0, z1: zn, y: at(yr - 0.22), w: (t) => soft(t) * w, mat: 'Paint' }, { z0: z0 + 0.1, z1: zn - 0.05, y: at(0.16), w: (t) => soft(t) * w * 0.985, mat: 'Antifoul' }, { z0: z0 + 3.4 * s, z1: zn - 1.3 * s, y: at(-D + 0.1), w: at(w * 0.95), mat: 'Antifoul' }, { z0: z0 + 3.5 * s, z1: zn - 1.4 * s, y: at(-D), w: at(0) }],
    decks: [{ to: 99, y: at(yr), mat: 'DeckGreen', camber: 0.01 }] });
  if (lod.detail) for (const m of [1, -1]) k.tube([[m * (w * 0.9), yr - 0.11, z0 + 0.02], [m * (w + 0.0), yr - 0.11, z0 + 1.4 * s], [m * (w + 0.0), yr - 0.11, zn - 0.6]], 0.1, 'Rubber', 'Body', 6);
  // ---- the knees
  const kn = k.node('Push_Knees', 'Body', [0, 0.95, z1], { part: 'coupling', couple: 'push plate' }), xk = 0.55 * w, yk = yr + 1.75; for (const m of [1, -1]) { for (const q of [-0.36, 0.36]) plate(k, [[z1 - 0.08, -0.15], [z1 - 0.08, yk], [z1 - 0.5, yk], [zn - 1.5 * s, yr - 0.02], [zn - 0.1, -0.15]], [m * xk + q - 0.07, m * xk + q + 0.07], 'Frame', kn); k.box([m * xk, (yk - 0.15) / 2, z1 - 0.3], [0.6, yk + 0.15, 0.3], 'Frame', kn); k.box([m * xk, (yk - 0.15) / 2, z1 - 0.075], [0.95, yk + 0.12, 0.15], 'Rubber', kn); if (fine) for (const y of spread(0.1, yk - 0.1, 5)) k.box([m * xk, y, z1 - 0.012], [0.9, 0.07, 0.024], 'Mechanical', kn); }
  // ---- the house: cabins and the engine
  const za = -0.33 * L, zf = 0.2 * L, hw = 0.74 * w, y1 = yr + 2.35 * h; house(k, [za, zf], hw, [yr - 0.02, y1], [0.3, 0.2], 'Paint2'); k.box([0, y1 + 0.04, (za + zf) / 2], [2 * hw + 0.3, 0.09, zf - za + 0.3], 'DeckGreen'); if (lod.detail) k.box([0, y1 - 0.06, (za + zf) / 2], [2 * hw + 0.2, 0.12, zf - za + 0.2], 'Paint');
  for (const m of [1, -1]) { for (const z of spread(za + 3.2 * s, zf - 0.5, fine ? 4 : 2)) sash(k, m, hw, [z - 0.42 * s, z + 0.42 * s], [yr + 1.05 * h, yr + 1.75 * h]); door(k, m, hw, za + 2.5 * s, yr + 0.04, Math.min(1.85, y1 - yr - 0.3)); if (fine) for (let i = 0; i < 4; i++) k.box([m * (hw + 0.01), yr + (0.85 + i * 0.22) * h, za + 1.1 * s], [0.04, 0.09, 1.1 * s], 'Trim'); buoy(k, [m * hw, yr + 1.15 * h, zf - 0.55 * s], m, 0.3); }
  if (lod.detail) for (const x of [-0.5, 0.5]) k.box([x * hw, yr + 1.4 * h, zf + 0.01], [0.6 * hw, 0.7 * h, 0.03], 'GlassDark');
  const up = y1 + 0.085, e = hw + 0.05; if (lod.detail) { for (const m of [1, -1]) guard(k, posts(za + 0.05, zf - 0.1, 7).map((z) => [m * e, up, z]), 0.9, { wires: 2, r: 0.024 }); guard(k, posts(-e, e, 5).map((x) => [x, up, za - 0.05]), 0.9, { wires: 2, r: 0.024 }); }
  for (const m of [1, -1]) { const x = m * 0.62 * hw, z = za + 1.2 * s, F = [[-1, -0.5], [-0.5, -1], [0.5, -1], [1, -0.5], [1, 0.5], [0.5, 1], [-0.5, 1], [-1, 0.5]].map(([p, q]) => [x + p * 0.42 * b, z + q * 0.55 * s]); plate(k, F, [y1, y1 + 1.35 * h], 'Paint', 'Body', true); plate(k, F, [y1 + 1.35 * h, y1 + 1.7 * h], 'Trim', 'Body', true); if (lod.detail) k.tube([[x, y1 + 1.65 * h, z], [x, y1 + 2.0 * h, z - 0.05]], 0.12, 'Mechanical', 'Body', 8); } raft(k, [0, up, za + 0.65 * s]);
  // ---- the wheelhouse on its column
  const rise = 1.7 * h, ww = 0.5 * w, zw = zf - 0.55 * s, wl = 3.1 * s, y2 = y1 + 0.55 * h, wh = 2.35 * h, top = y2 + wh; k.box([0, y1 + 0.15 * h, zw - wl / 2], [1.5 * ww, 0.3 * h, 0.75 * wl], 'Mechanical');
  const W = k.node('Wheelhouse', 'Body', [0, y2, zw - wl / 2], { part: 'cab', joint: { axis: Y, min: 0, max: rise, slide: true }, cycle: [0, 0, 0.5, 1, 1, 0.5, 0, 0].map((q) => q * rise) });
  const open = group(k, W, (g) => {
    k.box([0, y2 - 0.12, zw - wl / 2], [2 * ww + 0.25, 0.22, wl + 0.35], 'Paint'); for (const x of [-0.5, 0.5]) k.box([x * ww, y2 - 0.2 - (y2 - yr - 0.3) / 2, zw - wl / 2], [0.3, y2 - yr - 0.3, 0.36], 'Chrome'); // the rams, most of them inside the house
    bridge(g, { z0: zw, L: wl, w: ww, y0: y2, H: wh, sill: 0.78 * h, taper: -0.08, lean: 0.2, bow: 0.25, front: [-1, -0.95, -0.42, 0.42, 0.95, 1] }); const zm = zw - wl * 0.6, t = H - 0.15; g.tube([[0, top - 0.05, zm], [0, t, zm]], [0.09, 0.05], 'Paint2', 'Body', 8); if (lod.detail) g.box([0, lerp(top, t, 0.55), zm], [1.5 * b, 0.05, 0.05], 'Paint2'); lamp(g, [0, H - 0.08, zm], 'Light_Mast', 'LightHead', 0.08); radar(g, [0, top - 0.02, zw - 0.35 * s], 1.5); for (const m of [1, -1]) { nav(g, m, [m * (ww + 0.18), top - 0.33, zw - 0.45], 'Body'); lamp(g, [m * 0.7 * ww, top + 0.14, zw - 0.25], `Headlight_Search_${m > 0 ? 'L' : 'R'}`, 'LightHead', 0.13); } return 0;
  });
  // ---- foredeck and stern: winches that hold the barge tight, anchors, screws
  const zq = zn - 1.9 * s, xq = 0.55 * w; for (const [m, id] of SIDES) { const N = k.node(`Winch_${id}`, 'Body', [m * xq, yr + 0.45, zq], { part: 'winch', spin: { axis: X }, cycle: TURN.map((q) => q * m * 0.5 + 0) }); k.tube([[m * xq - 0.3, yr + 0.45, zq], [m * xq + 0.3, yr + 0.45, zq]], 0.22, 'Rope', N, 10); for (const q of [-0.32, 0.32]) { k.tube([[m * xq + q - 0.025, yr + 0.45, zq], [m * xq + q + 0.025, yr + 0.45, zq]], 0.36, 'Frame', N, 12); k.box([m * xq + q * 1.35, yr + 0.24, zq], [0.1, 0.5, 0.42], 'Mechanical'); } for (const z of [zn - 0.75, z0 + 1.0 * s]) bollard(k, [m * 0.86 * w, yr, z], 1.3); for (const z of [-0.18, 0.12]) bumper(k, [m * (w + 0.08), 0.6, z * L], 0.4, m); screw(k, `_${id}`, [m * 0.5 * w, -D * 0.55, z0 + 1.45 * s], Math.min(0.62, D * 0.38), { shaft: 2.0 * s, rudder: 0.85 }); }
  if (lod.detail) guard(k, posts(-0.8 * w, 0.8 * w, 6).map((x) => [x, yr, z0 + 0.15]), 0.9, { wires: 1, r: 0.024 });
  // ---- and the barge, if she has one: always as long and wide as the River barge comes, and loaded as deep as the pusher
  let more = 0; if (d.push === 'barge') { const T = TYPES.barge, N = k.node('Barge', 'Body', [0, 0.95, z1], { part: 'barge' }), B = group(k, N, (g) => hold(g, { L: T.length, W: T.width, H: T.height - (d.freight === 'covered' ? 0.36 : 0), D: d.draught, zr: z1 + 0.01, freight: d.freight }), true); more = B.V.open;
    if (lod.detail) for (const m of [1, -1]) k.tube([[m * xq, yr + 0.66, zq], [m * 0.78 * w, yr + 0.3, zn - 0.75], [m * 0.78 * T.width / 2, 1.2, z1 + 2.4 * (T.length / 40)]], 0.028, 'Trim', 'Body', 4); k.towed = { type: 'push knees', at: [0, 0.95, +z1.toFixed(3)] }; }
  k.couple = { type: 'push knees', at: [0, 0.95, +z1.toFixed(3)] }; return afloat(k, V, 0.7786) + more;
}
