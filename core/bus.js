/**
 * Buses: the bodies of shell.js on four road wheels. y = 0 is the road, nose +Z, doors on the right.
 * The passengers stand on a deck above the axles; the skirt hangs down to `clearance`, with steps behind the doors.
 * To add one: a line in fleet.js and a function in SHAPES.
 */
import { place } from './seats.js';
import { Mesh, lerp, add } from './mesh.js';
import { plainDesign } from './presets.js';
import { finish } from './pack.js';
import { shell, row } from './shell.js';
import { tube, slab } from './parts.js';
import { lamp, spread } from './rail.js'; import { land } from './campers.js'; import { touring, school } from './coaches.js';

const SIDES = [[1, 'L'], [-1, 'R']];
const X = [1, 0, 0], Y = [0, 1, 0];

export function buildBus(recipe, lod) {
  const d = plainDesign(recipe), M = new Mesh(), nodes = new Map([['Body', { name: 'Body', parent: null, pivot: [0, 0, 0] }]]);
  const node = (name, parent, pivot, more = {}) => { if (!nodes.has(name)) nodes.set(name, { name, parent, pivot, ...more }); return name; };
  const claim = (faces, part) => { for (const f of faces) if (f) f.part = part; return faces; };
  const k = { M, d, lod, nodes, node, claim, fine: lod.detail > 1, box: (c, s, mat, part = 'Body', o) => claim(M.box(c, s, mat, {}, o), part), slab: (x, y, z, mat, part = 'Body', o) => slab({ M, claim }, x, y, z, mat, part, o), tube: (pts, r, mat, part = 'Body', seg = 8, caps = true) => claim(tube({ M }, pts, r, mat, lod.detail > 1 ? seg : Math.max(4, Math.round(seg * 0.6)), caps), part) };
  const open = SHAPES[d.shape](k);
  return finish({ M, nodes, d, recipe, colors: { Paint: d.paint, Paint2: d.paint2 }, openEdges: open, vehicle: { on: 'road', drive: k.joint ? 'middle' : 'rear', ...(k.joint && { joint: k.joint }), ...(d.trolley && { power: 'wires', joints: [...nodes.values()].filter((n) => n.joint).map((n) => n.name) }), wheelbase: +d.wheelbase.toFixed(3), mass: Math.round((d.length * (d.trolley ? 900 : 850)) / 10) * 10 } });
}

/** The same toolbox, but whatever would hang on the body hangs on `root`. */
export function onto(k, root) {
  const q = (p) => (!p || p === 'Body' ? root : p);
  return { ...k, node: (n, p, at, more) => k.node(n, q(p), at, more), claim: (fs, p) => k.claim(fs, q(p)), box: (c, s, mat, p, o) => k.box(c, s, mat, q(p), o), slab: (x, y, z, mat, p, o) => k.slab(x, y, z, mat, q(p), o), tube: (pts, r, mat, p, ...o) => k.tube(pts, r, mat, q(p), ...o) };
}
/** A second body, all of it on `root`. */
function shellOn(k, root, o) { const old = new Set(k.M.f), S = shell(onto(k, root), o); for (const f of k.M.f) if (!old.has(f) && (!f.part || f.part === 'Body')) f.part = root; return S; }

const FOLDS = 7, BEND = 0.7;
/**
 * The bend of a long bus: a turntable to walk over and a bellows. Every fold is a node of its own on the same pivot as the rear half
 * and turns by its `share` of the angle, so a game bends the lot with one number.
 */
function bellows(k, { hw, y0, belt, top, H, D, zJ, g, R }) {
  const { M, lod } = k, half = [[hw * 0.95, y0 + 0.02], [hw * 0.97, belt], [hw * 0.945, top], [hw * 0.82, H - 0.15], [hw * 0.45, H - 0.06]], loop = [...half, ...half.map(([x, y]) => [-x, y]).reverse()], mid = (y0 + H) / 2, pitch = (2 * g) / (FOLDS + 1), h = pitch * 0.92;
  const ring = (z, s) => loop.map(([x, y]) => [x * s, mid + (y - mid) * s, z]), band = (A, B, part, inner) => { const fs = []; loop.forEach(([x, y], i) => { const j = (i + 1) % loop.length, f = M.face([A[i], A[j], B[j], B[i]].map((p) => M.loose(p)), 'Rubber', {}), c = [x + loop[j][0], y + loop[j][1] - 2 * mid], n = M.areaNormal(f); if ((n[0] * c[0] + n[1] * c[1] < 0) !== !!inner) f.v.reverse(); fs.push(f); }); k.claim(fs, part); };
  const fold = (z, part, ends) => { for (const s of ends) { band(ring(z, 1), ring(z + s * h, 0.94), part); if (lod.open) band(ring(z, 0.985), ring(z + s * h, 0.94), part, true); } };
  fold(zJ + g, 'Body', [-1]); fold(zJ - g, 'Trailer', [1]);
  for (let i = 1; i <= FOLDS; i++) fold(zJ + g - i * pitch, k.node(`Bellows_${i}`, 'Body', [0, R, zJ], { part: 'bellows', bend: { axis: [0, 1, 0], share: i / (FOLDS + 1), max: BEND } }), [1, -1]);
  if (lod.open) k.tube([[0, D - 0.05, zJ], [0, D + 0.012, zJ]], Math.min(0.9, hw * 0.72), 'Mechanical', 'Body', 16);
  k.box([0, R, zJ], [0.5, 0.18, 2 * g + 0.3], 'Mechanical');
}

/** Lorry wheel: a deep dish in front, a bulging hub behind; `twin` puts a second tyre beside it. A long bus has six, so they do without what nobody sees. */
function wheel(k, name, [x, y, z], R, W, twin, axle = twin ? 1 : 0) {
  const { M, lod, claim } = k, m = Math.sign(x), w = W / 2, r = R * 0.57, lean = !!k.d.bendy, seg = [9, 13, lean ? 16 : 20][lod.detail], part = k.node(name, 'Body', [x, y, z], { part: 'wheel', wheel: { radius: R, width: twin ? W * 2 + 0.03 : W, side: m > 0 ? 'left' : 'right', axle, steer: twin ? 0 : 0.6 } });
  const turn = (prof, mat, deg, out) => { const fs = M.lathe([x, y, z], prof.map(([q, rr]) => [q * m, rr]), seg, mat, {}, deg); if ((m < 0) !== !!out) fs.forEach((f) => { f.v.reverse(); f.n?.reverse(); }); claim(fs, part); };
  const tyre = (o, hidden) => (lod.detail && !hidden ? [[w - 0.012, r], [w, R * 0.8], [w - 0.03, R], [-w + 0.03, R], ...(lean ? [] : [[-w, R * 0.8]]), [-w + 0.012, r]] : [[w, r], [w - 0.02, R], [-w + 0.02, R], [-w, r]]).map(([q, rr]) => [q + o, rr]);
  turn(tyre(0), 'Rubber', 40, true); if (twin) turn(tyre(-W - 0.03, lean), 'Rubber', 40, true);
  const dish = twin ? [[w - 0.012, r], [w - 0.03, r * 0.93], [w - 0.15, r * 0.84], [w - 0.15, r * 0.42], [w - 0.03, r * 0.36], [w - 0.02, 0]] : [[w - 0.012, r], [w - 0.03, r * 0.93], [w - 0.055, r * 0.86], [w - 0.015, r * 0.55], [w + 0.015, r * 0.42], [w + 0.05, r * 0.32], [w + 0.055, 0]];
  turn(lod.detail ? dish : [[w - 0.012, r], [w - 0.02, 0]], (q) => (q > (twin ? 2 : 3) ? 'Mechanical' : 'Rim'), 32);
  const back = twin ? -W * 1.5 - 0.03 : -w; k.tube([[x + m * (back + 0.02), y, z], [x + m * (back + 0.03), y, z]], r * 1.02, 'Underbody', part, lean ? 8 : seg);
  if (k.fine && !(lean && twin)) for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2, rr = r * (twin ? 0.62 : 0.7), q = twin ? w - 0.15 : w - 0.035; k.box([x + m * (q + 0.01), y + Math.cos(a) * rr, z + Math.sin(a) * rr], [0.03, 0.03, 0.03], 'Mechanical', part); }
}

/** Figures on the blind: seven strokes, like the real ones in the dark. */
const STROKES = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg' };
function figures(k, text, [x, y, z], h, s, part) {
  const w = h * 0.5, t = h * 0.15, step = w + h * 0.24, at = { a: [0, h / 2 - t / 2, 1], g: [0, 0, 1], d: [0, -h / 2 + t / 2, 1], b: [1, h / 4, 0], c: [1, -h / 4, 0], f: [-1, h / 4, 0], e: [-1, -h / 4, 0] };
  [...text].forEach((c, i) => { const cx = x + s * (i - (text.length - 1) / 2) * step, one = c === '1' ? 0 : 1; for (const q of STROKES[c] ?? '') { const [u, v, flat] = at[q]; k.box([cx + s * u * one * (w / 2 - t / 2), y + v, z], flat ? [w, t, 0.006] : [t, h / 2, 0.006], 'Plate', part); } });
}

const SHAPES = {
  land: (k) => land(k, wheel), touring: (k) => touring(k, wheel, inside), school: (k) => school(k, wheel, inside),
  /** The square town bus of the seventies and eighties: two-leaf doors, high floor, engine under it. With `d.bendy` it goes on behind a joint, with `d.trolley` it runs on wires. */
  city(k) {
    const { d, fine, lod } = k, hw = d.width / 2, L = d.length, H = d.height, R = d.wheelRadius, y0 = d.clearance, ra = R + 0.085, aw = ra + 0.07, bendy = !!d.bendy, g = hw * 0.42, gate = 0.35; // g: half the gap at the joint, enough for the corners at full bend
    const low = R + ra + 0.06, belt = Math.max(1.4, low + 0.22), top = Math.max(belt + 0.6, H - 0.5), cant = lerp(top, H, 0.42), nose = 0.2;
    const zF = L / 2 - Math.max(nose + 1.05 + aw, d.frontOverhang), zR = Math.max(zF - Math.max(d.wheelbase, aw * 2 + 2), -L / 2 + aw + (bendy ? 4.8 + 2 * g + gate : 0.5));
    const prof = [[hw - 0.03, y0], [hw, low], [hw, belt], [hw - 0.035, top], [hw - 0.07, cant], [hw * 0.86, lerp(cant, H, 0.6)], [hw * 0.5, lerp(cant, H, 0.92)], [0, H]];
    // ---- bays, from the front: corner, door, wheel, windows, door, windows, wheel, door, corner
    const doors = (w) => row(2, w, { l: 'win', r: 'door' }).map((q, i) => ({ ...q, join: i === 1 })), arch = (z, xi) => ({ L: aw * 2, kind: 'win', arch: { z, y: R, r: ra, xi } });
    const zJ = zR - aw - gate - g, rear = zJ - g + L / 2, zT = bendy ? -L / 2 + Math.min(2.6, rear * 0.4) : zR, T = bendy ? onto(k, 'Trailer') : k; // joint, length behind it, last axle, and what the tail hangs on
    if (bendy) { k.node('Trailer', 'Body', [0, R, zJ], { part: 'trailer', bend: { axis: [0, 1, 0], share: 1, max: BEND } }); k.joint = { at: [0, R, +zJ.toFixed(3)], axis: [0, 1, 0], max: BEND }; }
    const a = L / 2 - nose - zF - aw, b = zF - zR - aw * 2, c = zT - aw + L / 2 - 0.12, dw = (room) => Math.min(1.24, room), post = Math.max(0.05, (a - dw(a - 0.1)) / 2), pane = b - dw(b * 0.5), n = Math.max(2, Math.min(bendy ? Math.ceil(d.windows / 2) : Math.round(d.windows) - 4, Math.floor(pane / 0.42))), n1 = Math.ceil(n / 2), end = c > 1.75;
    const stern = [...(end ? [{ L: 0.08 }, ...doors(1.24), { L: c - 1.46, kind: 'win' }] : [{ L: Math.max(0.05, c - 0.14), kind: 'win' }]), { L: 0.14 }];
    const bays = [{ L: 0.14, s: 0.95 }, { L: post }, ...doors(a - 2 * post), { L: post }, arch(zF, hw - 0.66), ...row(n1, (pane * n1) / n, 'win'), ...doors(b - pane), ...row(n - n1, (pane * (n - n1)) / n, 'win'), arch(zR, hw - 0.78), ...(bendy ? [{ L: gate }] : stern)];
    const same = { prof, win: [2, 3], doorWin: [1, 3], mat: (r) => (r < 2 ? 'Paint' : 'Paint2'), lined: true, inside: 'Lining', frame: 0.05, hinged: 'pair' }, gap = { cuts: [-1, -0.74, 0.74, 1], win: [1], rows: [0, 3], gap: true, mat: 'Plastic' };
    const back = { s: 0.96, cuts: [-1, -0.72, 0, 0.72, 1], win: [[1, 2]], bow: 0.05, rake: (r) => [0.02, 0, 0.01, 0.04, 0.06, 0.13, 0.22, 0.26][r] };
    bays[0].L = nose - 0.06; const z0 = L / 2 - 0.06, S = shell(k, { ...same, z0, bays, front: { cuts: [-1, -0.93, -0.5, 0, 0.5, 0.93, 1], win: [[1, 2], [3, 4]], rows: [1, 3], bow: 0.1, rake: (r) => [0.02, 0, 0.03, 0.1, 0.13, 0.22, 0.36, 0.42][r] }, rear: bendy ? gap : back });
    let S2 = null, bays2 = null; if (bendy) { // the rear half: windows, door, windows, wheel, and the same stern
      const room = zJ - g - zT - aw - 0.16, w = dw(room * 0.45), n = Math.max(2, Math.min(Math.floor(d.windows / 2), Math.floor((room - w) / 0.42))), q = Math.ceil(n / 2), p = (room - w) / n; bays2 = [{ L: 0.16 }, ...row(q, q * p, 'win'), ...doors(w), ...row(n - q, (n - q) * p, 'win'), arch(zT, hw - 0.78), ...stern];
      S2 = shellOn(k, 'Trailer', { ...same, z0: zJ - g, bays: bays2, front: gap, rear: back, name: '_T' });
    }
    const zs = S.zs, tail = (S2 ?? S).zs.at(-1), D = Math.min(low - 0.12, y0 + 0.5); // the deck
    for (const [z, id, w, twin, axle] of [[zF, 'F', 0.29, false], [zR, bendy ? 'M' : 'R', 0.27, true], ...(bendy ? [[zT, 'R', 0.27, true, 2]] : [])]) for (const [m, s] of SIDES) wheel(axle ? T : k, `Wheel_${id}${s}`, [m * (hw - 0.07 - w / 2), R, z], R, w, twin, axle);
    k.box([0, R, zF], [d.width - 1.2, 0.12, 0.14], 'Mechanical'); k.box([0, R, zR], [d.width - 1.3, 0.16, 0.2], 'Mechanical'); if (lod.detail) k.box([0, R + 0.02, zR], [0.42, 0.4, 0.44], 'Mechanical', 'Body', { chamfer: 0.1 });
    // ---- inside
    if (bendy) { T.box([0, R, zT], [d.width - 1.3, 0.16, 0.2], 'Mechanical'); bellows(k, { hw, y0, belt, top, H, D, zJ, g, R }); }
    if (lod.open) { inside(k, { S, bays, hw, D, y0, top, from: zF - 0.35, driver: true }); if (bendy) inside(T, { S: S2, bays: bays2, hw, D, y0, top, from: zJ - g - 0.45, name: '_T' }); }
    // ---- nose
    const face = (x) => z0 + 0.1 * (1 - (x / hw) ** 2), sign = (s, z, y, w) => { const on = s > 0 ? k : T, part = on.node(`Sign_${s > 0 ? 'F' : 'R'}`, 'Body', [0, y, z], { part: 'sign' }); k.box([0, y, z], [w, 0.24, 0.1], 'Trim', part, { chamfer: 0.015 }); if (fine) figures(k, line, [0, y, z + s * 0.053], 0.16, s, part); };
    const line = /^[0-9]{1,4}$/.test(d.number ?? '') ? d.number : String(117 + ((k.d.length * 100) % 7 | 0)), ys = lerp(top, cant, 0.5) + 0.02;
    sign(1, face(0) - 0.12, ys, 1.05); sign(-1, tail - 0.0, ys, 0.6);
    const yl = lerp(y0, low, 0.56); for (const [m, s] of SIDES) { lamp(k, [m * hw * 0.76, yl, face(hw * 0.76) + 0.01], 0.095, 1, `Headlight_${s}`); if (lod.detail) { k.box([m * hw * 0.76, yl - 0.18, face(hw * 0.76)], [0.2, 0.06, 0.04], 'LightIndicator', `Headlight_${s}`, { chamfer: 0.01 }); lamp(k, [m * hw * 0.57, yl, face(hw * 0.57) + 0.01], 0.095, 1, `Headlight_${s}`); } }
    k.box([0, yl, face(0) - 0.012], [hw * 0.82, 0.24, 0.06], 'Trim', 'Body', { chamfer: 0.02 }); if (fine) for (const q of [-0.07, 0, 0.07]) k.box([0, yl + q, face(0) + 0.02], [hw * 0.76, 0.022, 0.012], 'Chrome');
    const bumper = (z, s, part) => { (s > 0 ? k : T).node(part, 'Body', [0, 0, 0], { part: 'bumper' }); const y = y0 + 0.1, P = [-0.99, -0.95, -0.5, 0, 0.5, 0.95, 0.99].map((u, i) => ({ p: [u * hw * (s > 0 ? 0.985 : 0.99), y, z(u * hw) - s * (i === 0 || i === 6 ? 0.2 : i === 1 || i === 5 ? 0.02 : 0)], n: i === 0 ? [-1, 0, 0] : i === 6 ? [1, 0, 0] : [0, 0, s] })); k.claim(k.M.sweep(P, [[-0.02, -0.11], [0.05, -0.11], [0.065, -0.07], [0.065, 0.07], [0.05, 0.1], [-0.02, 0.1]], 'Trim', {}, 30), part); };
    bumper(face, 1, 'Bumper_Front'); bumper((x) => tail - 0.05 * (1 - (x / hw) ** 2), -1, 'Bumper_Rear');
    // ---- tail
    const zt = (x) => tail - 0.05 * (1 - (x / hw) ** 2);
    for (const [m, s] of SIDES) { const part = T.node(`Taillight_${s}`, 'Body', [m * hw * 0.84, 1, tail], { light: 'tail' }), x = m * hw * 0.83; [['LightTail', 0], ['LightIndicator', 0.15], ['LightTail', 0.3]].forEach(([mat, y]) => { if (lod.detail || !y) k.box([x, yl - 0.12 + y, zt(x) - 0.006], [0.17, lod.detail ? 0.13 : 0.4, 0.05], mat, part, { chamfer: 0.012 }); }); }
    if (d.trolley) trolley(k, { hw, H, L, low, tail });
    if (lod.detail) { if (!d.trolley) T.box([0, lerp(y0, low, 0.62), zt(0) - 0.004], [hw * 1.0, 0.34, 0.03], 'Trim'); if (fine && !d.trolley) for (const q of spread(-0.15, 0.15, 5)) T.box([0, lerp(y0, low, 0.62) + q, zt(0) - 0.024], [hw * 0.96, 0.03, 0.02], 'Paint'); T.box([0, low + 0.1, zt(0) - 0.004], [0.5, 0.12, 0.014], 'Plate'); }
    if (fine) k.box([0, y0 + 0.1, face(0) + 0.07], [0.5, 0.12, 0.012], 'Plate', 'Bumper_Front');
    if (lod.detail) { const o = { hw, H, low, belt, top, face, y0, zR: zT, aw, tail }; outside(k, { ...o, zs, bays, cells: S.cells, nose: true, stern: !bendy }); if (bendy) outside(T, { ...o, zs: S2.zs, bays: bays2, cells: S2.cells, stern: true }); }
    return S.open + (S2?.open ?? 0);
  },
};

/**
 * What makes a bus a trolleybus: two poles on turning bases, the gear box in front of them, hooks to park them on and a ladder up the back.
 * Built with the poles on the wires. `Trolley_*` turns left and right, `Pole_*` on it goes up and down, and the shoe at the tip stays level by itself.
 */
function trolley(k, { hw, H, L, low, tail }) {
  const { fine, lod } = k, zb = -L * 0.02, y = H + 0.42, wire = H + 2.5, tip = -L / 2 - 0.4, a = Math.atan2(wire - 0.14 - y, zb - tip), at = (s, x, o = 0) => [x, y + Math.sin(a) * s + Math.cos(a) * o, zb - Math.cos(a) * s + Math.sin(a) * o], len = (zb - tip) / Math.cos(a), low0 = +(0.01 - a).toFixed(3);
  k.box([0, H + 0.07, zb], [1.25, 0.12, 0.95], 'Paint2', 'Body', { chamfer: 0.03 });
  const z1 = L / 2 - 1.5, z0 = zb + 0.95, n = lod.detail ? 2 : 1, gap = 0.18, box = (z1 - z0 - gap * (n - 1)) / n; // resistors and switchgear, in two housings
  for (let i = 0; i < n; i++) { const z = z0 + box / 2 + i * (box + gap); k.box([0, H + 0.16, z], [1.5, 0.34, box], 'Paint2', 'Body', { chamfer: 0.08 }); if (lod.detail) for (const m of [1, -1]) { k.box([m * 0.746, H + 0.15, z], [0.02, 0.16, box * 0.8], 'Trim'); if (fine) for (const q of spread(-box * 0.38, box * 0.38, 7)) k.box([m * 0.757, H + 0.15, z + q], [0.02, 0.15, 0.035], 'Paint2'); } }
  if (lod.detail) for (const m of [1, -1]) k.box([m * 0.62, H - 0.01, lerp(zb - 0.6, tail + 0.7, 0.5)], [0.22, 0.05, zb - tail - 1.4], 'Mechanical'); // planks for the fitter
  const zh = tail + 0.55; for (const m of [1, -1]) k.box([m * 0.31, H + 0.13, zh], [0.05, 0.46, 0.05], 'Trim'); k.box([0, H + 0.2, zh], [0.66, 0.04, 0.04], 'Trim'); if (lod.detail) for (const m of [1, -1]) for (const s of [1, -1]) k.box([m * 0.31 + s * 0.06, H + 0.39, zh], [0.025, 0.12, 0.05], 'Trim'); if (lod.detail) for (const m of [1, -1]) k.box([m * 0.31, H + 0.345, zh], [0.14, 0.025, 0.05], 'Trim');
  for (const [m, s] of SIDES) {
    const x = m * 0.31, base = k.node(`Trolley_${s}`, 'Body', [x, H + 0.13, zb], { part: 'trolley', joint: { axis: Y, min: -0.7, max: 0.7 }, cycle: [0, 0.07, 0.03, 0, 0, 0, 0, 0, 0, -0.07, -0.05] });
    const pole = k.node(`Pole_${s}`, base, [x, y, zb], { part: 'pole', joint: { axis: X, min: low0, max: 0.12 }, cycle: m > 0 ? [0, 0.01, -0.01, low0, low0, low0, low0, 0, 0, 0.01, 0] : [0, 0.01, -0.01, 0, low0, low0, low0, low0, 0, 0.01, 0] }), shoe = k.node(`Shoe_${s}`, pole, at(len, x), { part: 'shoe', hang: true });
    k.tube([[x, H + 0.1, zb], [x, H + 0.2, zb], [x, H + 0.21, zb], [x, H + 0.27, zb]], [0.15, 0.15, 0.11, 0.11], 'Trim', base, 12); for (const q of [1, -1]) k.box([x + q * 0.065, y - 0.05, zb], [0.02, 0.24, 0.2], 'Mechanical', base); k.tube([[x - 0.09, y, zb], [x + 0.09, y, zb]], 0.035, 'Mechanical', base, 8);
    k.tube([at(-0.38, x), at(0.9, x), at(len, x)], [0.042, 0.04, 0.02], 'Trim', pole, 7);
    if (lod.detail) { for (const q of [1, -1]) k.tube([at(-0.34, x + q * 0.1, -0.02), at(0.62, x + q * 0.1, -0.02)], 0.03, 'Mechanical', pole, 6); for (const e of [-0.34, 0.62]) k.tube([at(e, x - 0.13, -0.02), at(e, x + 0.13, -0.02)], 0.018, 'Mechanical', pole, 5); }
    const [, yt, zt] = at(len, x); k.tube([[x, yt - 0.05, zt], [x, yt + 0.08, zt]], 0.03, 'Mechanical', shoe, 6); k.box([x, yt + 0.1, zt], [0.05, 0.06, 0.26], 'Mechanical', shoe); if (fine) for (const q of [1, -1]) k.box([x + q * 0.022, yt + 0.145, zt], [0.012, 0.05, 0.24], 'Chrome', shoe);
  }
  if (lod.detail) { const xl = hw * 0.45, z = tail - 0.1, w = 0.17; for (const q of [w, -w]) { k.tube([[xl + q, low, z], [xl + q, H + 0.16, z], [xl + q, H + 0.2, z + 0.08], [xl + q, H + 0.14, z + 0.5]], 0.016, 'Trim', 'Body', 5); for (const h of [low + 0.05, low + 0.55]) k.box([xl + q, h, z + 0.05], [0.025, 0.025, 0.12], 'Trim'); } if (fine) for (let h = low + 0.12; h < H + 0.1; h += 0.3) k.tube([[xl - w, h, z], [xl + w, h, z]], 0.013, 'Trim', 'Body', 5); }
}

/** Deck with steps at the doors, seats, poles, the driver's place. `high`: a thin floor above the wheels, more steps, and benches for two. */
function inside(k, { S, bays, hw, D, y0, top, from, driver, name = '', high }) {
  const zs = S.zs, wi = hw - 0.08, f = y0 + 0.05, isDoor = (b) => b.kind?.r === 'door', seats = k.node(`Seats${name}`, 'Body', [0, D, 0], { part: 'interior' }), run = [];
  bays.forEach((b, i) => { const door = isDoor(b), q = run.at(-1); if (q && q.door === door) q.z1 = zs[i + 1]; else run.push({ door, z0: zs[i], z1: zs[i + 1], i }); });
  run[0].z0 -= 0.05; run.at(-1).z1 += 0.05;
  for (const q of run) { k.slab([q.door ? -wi + 0.55 : -wi, wi], [high && !q.door ? D - 0.05 : f, D], [q.z1, q.z0], 'Plastic'); if (q.door) for (const i of high ? [1, 2] : [1]) k.slab([-wi + (high ? 0.18 * i : 0.27), -wi + 0.55], [f + (i - 1) * (D - f) / 3, lerp(f, D, high ? i / 3 : 0.5)], [q.z1, q.z0], 'Plastic'); if (high && q.door) for (const z of [q.z1, q.z0 - 0.02]) k.slab([-wi, -wi + 0.55], [f, D], [z, z + 0.02], 'Plastic'); }
  const seat = (x, z) => { if (high) { const w = Math.min(0.45, (wi - 0.24) / 2), c = Math.sign(x) * (wi - 0.02 - w); for (const q of w > 0.35 ? [1, -1] : [0]) place(k, 'Body', [c + q * w * 0.5, D + 0.44, z + 0.03]); k.slab([c - w, c + w], [D + 0.3, D + 0.44], [z - 0.2, z + 0.22], 'Seat', seats); k.slab([c - w, c + w], [D + 0.36, D + 1.04], [z - 0.27, z - 0.19], 'Seat', seats); k.slab([c - w + 0.05, c + w - 0.05], [D, D + 0.3], [z - 0.1, z + 0.1], 'Mechanical', seats); return; } place(k, 'Body', [x, D + 0.44, z]); k.slab([x - 0.2, x + 0.2], [D + 0.38, D + 0.44], [z - 0.2, z + 0.2], 'Seat', seats); k.slab([x - 0.2, x + 0.2], [D + 0.44, D + 0.86], [z - 0.24, z - 0.19], 'Seat', seats); k.slab([x - 0.04, x + 0.04], [D, D + 0.38], [z - 0.05, z + 0.05], 'Mechanical', seats); };
  const to = zs.at(-1) + 0.45, N = Math.max(2, Math.floor((from - to) / 0.78)); for (const z of spread(from, to, N)) for (const m of [1, -1]) if (m > 0 || !run.some((q) => q.door && z < q.z0 + 0.3 && z > q.z1 - 0.3)) { seat(m * (hw - 0.33), z); }
  if (k.fine) { for (const q of run) if (q.door) for (const z of [q.z0 + 0.04, q.z1 - 0.04]) k.tube([[-wi + 0.6, D, z], [-wi + 0.6, top + 0.12, z]], 0.018, 'Chrome', seats, 5, false); for (const m of [1, -1]) k.tube([[m * 0.42, top + 0.06, from + 0.25], [m * 0.42, top + 0.06, zs.at(-1) + 0.3]], 0.016, 'Chrome', seats, 5); }
  if (!driver) return;
  // on the left, a half wall behind
  const zd = zs[0] - 0.24, x = hw * 0.5, st = k.node('Seat_Driver', 'Body', [x, D, zd - 0.72], { part: 'seat' }), desk = k.node('Desk', 'Body', [0, D, zd], { part: 'interior' });
  k.box([hw * 0.12, D + 0.3, zd + 0.06], [hw * 1.55, 0.6, 0.26], 'Plastic', desk, { chamfer: 0.04 }); k.box([x, D + 0.42, zd - 0.72], [0.46, 0.1, 0.44], 'Plastic', st, { chamfer: 0.03 }); k.box([x, D + 0.78, zd - 0.94], [0.44, 0.62, 0.08], 'Plastic', st, { chamfer: 0.03 }); k.box([x, D + 0.19, zd - 0.72], [0.2, 0.38, 0.2], 'Mechanical', st); k.slab([0.12, wi], [D, D + 0.95], [zd - 1.12, zd - 1.08], 'Plastic', desk);
  const sw = k.node('SteeringWheel', 'Body', [x, D + 0.72, zd - 0.26], { part: 'steering' }), ring = Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * Math.PI * 2; return add([x, D + 0.72, zd - 0.26], [Math.cos(a) * 0.23, Math.sin(a) * 0.1, Math.sin(a) * 0.21]); }); k.tube(ring, 0.016, 'Trim', sw, 5, false); k.box([x, D + 0.72, zd - 0.26], [0.42, 0.02, 0.05], 'Trim', sw); k.tube([[x, D + 0.72, zd - 0.26], [x, D + 0.45, zd - 0.06]], 0.025, 'Trim', desk, 6);
}

/** Mirrors on arms, wipers, hatches, sliding vents in the windows, a strip along the flank, the engine's grille. */
function outside(k, { hw, H, belt, low, top, face, zs, zR, aw, tail, y0, bays, cells, nose, stern }) {
  for (const [m, s] of SIDES) {
    if (nose) { const part = k.node(`Mirror_${s}`, 'Body', [m * hw * 0.93, top, face(hw)], { part: 'mirror' }), a = [m * hw * 0.93, top + 0.02, face(hw * 0.93) - 0.1], b = [m * (hw + 0.17), top - 0.02, a[2] + 0.24], c = [b[0], top - 0.12, b[2]];
    k.tube([a, b, c], 0.014, 'Trim', part, 5); k.box([b[0], top - 0.32, b[2]], [0.2, 0.4, 0.07], 'Trim', part, { chamfer: 0.025 }); k.box([b[0], top - 0.32, b[2] - 0.037], [0.17, 0.35, 0.004], 'Chrome', part); }
    const way = [], solid = (b) => m > 0 || b.kind?.r !== 'door'; bays.forEach((b, i) => { if (i && i < bays.length - 1 && solid(b)) (i > 1 && solid(bays[i - 1]) ? way.at(-1) : (way[way.length] = [zs[i]]))[1] = zs[i + 1]; });
    for (const [z1, z2] of way) if (z1 - z2 > 0.3) k.box([m * (hw + 0.004), low + 0.06, (z1 + z2) / 2], [0.022, 0.05, z1 - z2 - 0.04], 'Trim');
    if (k.fine) for (const c of cells) if (c.m === m && c.kind === 'win') { const z = c.glass.flatMap((f) => f.v.map((v) => k.M.p[v][2])), y = top - 0.05 - (top - belt) * 0.24, a = Math.min(...z), b = Math.max(...z); if (b - a > (nose && stern ? 0.45 : 0.6)) k.box([m * (hw - 0.05), y, (a + b) / 2], [0.05, 0.028, b - a + 0.02], 'Trim'); }
    if (nose && k.fine) { const q = m * hw * 0.42; k.tube([[q - 0.32 * m, low + 0.02, face(q) + 0.012], [q + 0.1 * m, low + 0.42, face(q) - 0.004]], 0.012, 'Trim', 'Body', 4); }
  }
  if (k.d.trolley) return; // no engine, no exhaust, and the roof is taken
  if (stern) { const ze = Math.max(tail + 0.75, zR - aw - 0.7), we = Math.min(1.0, (zR - aw - tail) * 0.6); if (we > 0.4) { k.box([hw, lerp(y0, low, 0.5), ze], [0.03, 0.34, we], 'Trim'); if (k.fine) for (const q of spread(-0.15, 0.15, 5)) k.box([hw + 0.016, lerp(y0, low, 0.5) + q, ze], [0.022, 0.03, we - 0.05], 'Paint'); } }
  for (const z of spread(zs[0] - 0.8, zs.at(-1) + 0.8, nose && stern ? 3 : 2)) k.box([0, H + 0.01, z], [0.72, 0.09, 0.72], 'Paint2', 'Body', nose && stern ? { chamfer: 0.03 } : undefined);
  if (stern) k.tube([[-hw * 0.5, y0 + 0.03, tail + 0.4], [-hw * 0.5, y0 + 0.03, tail - 0.04]], 0.05, 'Mechanical', 'Body', 8);
}
