/**
 * Trams, locomotives and wagons. y = 0 is the top of the rail, nose +Z, standard gauge.
 * Bogies turn about Y (`Bogie_F`, `Bogie_R`), wheelsets spin about X (`Axle_1`…), and `Coupler_F`/`Coupler_R` sit where the next vehicle hooks on.
 * To add one: a line in fleet.js and a function in SHAPES.
 */
import { space } from './holds.js';
import { place } from './seats.js';
import { Mesh, lerp } from './mesh.js';
import { plainDesign } from './presets.js';
import { finish } from './pack.js';
import { shell, row } from './shell.js';
import { tube, slab, strut, cargo } from './parts.js';

const SIDES = [[1, 'L'], [-1, 'R']], ENDS = [[1, 'F'], [-1, 'R']];

export function buildRail(recipe, lod) {
  const d = plainDesign(recipe), M = new Mesh(), nodes = new Map([['Body', { name: 'Body', parent: null, pivot: [0, 0, 0] }]]);
  const node = (name, parent, pivot, more = {}) => { if (!nodes.has(name)) nodes.set(name, { name, parent, pivot, ...more }); return name; };
  const claim = (faces, part) => { for (const f of faces) if (f) f.part = part; return faces; };
  const k = { M, d, lod, nodes, node, claim, axles: 0, fine: lod.detail > 1, box: (c, s, mat, part = 'Body', o) => claim(M.box(c, s, mat, {}, o), part), slab: (x, y, z, mat, part = 'Body', o) => slab({ M, claim }, x, y, z, mat, part, o), tube: (pts, r, mat, part = 'Body', seg = 8, caps = true) => claim(tube({ M }, pts, r, mat, lod.detail > 1 ? seg : Math.max(4, Math.round(seg * (lod.detail ? 0.7 : 0.45))), caps), part) };
  const open = SHAPES[d.shape](k) ?? 0, t = { tram: 1500, oldtram: 1250, railbus: 1300, coach: 1750, electric: 5200, diesel: 5200, steam: 5500, minecart: 280, handcar: 210 }[d.shape] ?? 1700; // kg per metre
  return finish({ M, nodes, d, recipe, colors: { Paint: d.paint, Paint2: d.paint2 }, openEdges: open, vehicle: { on: 'rail', gauge: 1.435, axles: k.axles, mass: Math.round((d.length * t) / 10) * 10, coupler_height: k.hook } });
}

// ---- running gear --------------------------------------------------------------------------------------------------------
function wheelset(k, z, R, parent = 'Body', { spokes = 0, name } = {}) {
  const { d, node, lod } = k, part = node(name ?? `Axle_${++k.axles}`, parent, [0, R, z], { spin: { axis: [1, 0, 0] }, part: 'wheelset' }), g = d.shape === 'minecart' ? 0.42 : 1, seg = R > 0.55 ? 22 : 18; if (name) k.axles++;
  k.tube([[-0.68 * g, R, z], [0.68 * g, R, z]], R * 0.17, 'Mechanical', part, 8, false);
  for (const m of [1, -1]) {
    const at = (x) => [m * x * g, R, z], fl = Math.min(0.03, R * 0.09), a = lod.detail ? [[0.678, 1 + fl / R - 0.02], [0.692, 1 + fl / R], [0.712, 1 + fl / R], [0.722, 1], [0.812, 0.995], [0.812, 0.86]] : [[0.69, 1], [0.812, 1]];
    k.tube(a.map(([x]) => at(x)), a.map(([, r]) => r * R), 'Mechanical', part, seg); // tread with its flange
    if (spokes && lod.detail) { k.tube([at(0.8), at(0.816)], R * 0.85, 'Underbody', part, seg); for (let i = 0; i < spokes; i++) { const q = (i / spokes) * Math.PI * 2, c = Math.cos(q), s = Math.sin(q); strut(k, [m * 0.822, R + c * R * 0.12, z + s * R * 0.12], [m * 0.822, R + c * R * 0.87, z + s * R * 0.87], [0.03, R * 0.09], 'Paint2', part, [1, 0, 0]); } k.tube([at(0.8), at(0.85)], R * 0.2, 'Paint2', part, 10); }
    else if (lod.detail) { k.tube([at(0.8), at(0.8145)], R * 0.76, 'Underbody', part, seg); k.tube([at(0.8), at(0.835)], [R * 0.4, R * 0.27], 'Mechanical', part, 10); }
  }
  return part;
}
/** Side frames outside the wheels, axle boxes, coil springs and a bolster. */
function bogie(k, id, z, R, base = 1.9, parent = 'Body', closed = false) {
  const part = k.node(`Bogie_${id}`, parent, [0, R, z], { spin: { axis: [0, 1, 0] }, part: 'bogie' }), y = R + 0.1, x = 0.93;
  for (const s of [1, -1]) wheelset(k, z + (s * base) / 2, R, part);
  k.box([0, y + 0.06, z], [1.9, 0.18, 0.36], 'Underbody', part);
  for (const m of [1, -1]) {
    k.box([m * x, y + 0.05, z], [0.09, 0.15, base + 0.36], 'Trim', part); if (!k.lod.detail) continue;
    k.slab([m * (x - 0.045), m * (x + 0.045)], [y - 0.24, y], [z - base * 0.17, z + base * 0.17], 'Trim', part, { chamfer: 0.02 });
    for (const s of [1, -1]) { const zz = z + (s * base) / 2; k.box([m * (x + 0.02), R, zz], [0.15, 0.24, 0.22], 'Mechanical', part, { chamfer: 0.05 }); if (k.fine) { k.tube([[m * (x + 0.02), R - 0.06, zz - s * 0.26], [m * (x + 0.02), y + 0.02, zz - s * 0.26]], 0.065, 'Mechanical', part, 8); strut(k, [m * x, y - 0.02, z + s * base * 0.17], [m * x, R - 0.02, zz - s * 0.1], [0.07, 0.07], 'Trim', part); } }
    if (k.fine) for (const s of [1, -1]) k.tube([[m * (x + 0.03), y - 0.2, z + s * 0.12], [m * (x + 0.03), y + 0.14, z + s * 0.12]], 0.085, 'Mechanical', part, 8);
    if (closed && k.fine) k.box([m * (x + 0.06), y - 0.02, z], [0.03, 0.1, base * 0.8], 'Mechanical', part);
  }
  return part;
}
const axle2 = (k, base, R, spokes) => { for (const s of [1, -1]) { const z = (s * base) / 2; wheelset(k, z, R, 'Body', { spokes }); for (const m of [1, -1]) { k.box([m * 0.95, R + 0.02, z], [0.14, 0.28, 0.24], 'Mechanical', 'Body', { chamfer: 0.05 }); if (k.lod.detail) { k.box([m * 0.95, R + 0.24, z], [0.09, 0.05, 1.0], 'Trim'); k.box([m * 0.95, R + 0.2, z], [0.085, 0.05, 0.62], 'Trim'); for (const e of [1, -1]) k.box([m * 0.91, R + 0.16, z + e * 0.19], [0.05, 0.5, 0.05], 'Trim'); } } } };

/** Floor frame: side channels, spine, headstocks. y = its top. */
function frame(k, y, w, L, mat = 'Trim', h = 0.24) {
  for (const m of [1, -1]) { k.box([m * (w / 2 - 0.05), y - h / 2, 0], [0.1, h, L], mat); if (k.lod.detail) k.box([m * 0.22, y - h * 0.7, 0], [0.12, h * 1.2, L - 0.1], 'Underbody'); }
  for (const s of [1, -1]) k.box([0, y - h / 2 - 0.02, s * (L / 2 - 0.06)], [w, h + 0.06, 0.12], mat);
  k.box([0, y - 0.03, 0], [w - 0.18, 0.05, L - 0.2], 'Underbody');
}
/** Buffers, screw coupling, hoses. */
function buffers(k, zEnd, y = 1.05) {
  k.hook = y;
  for (const [s, id] of ENDS) {
    const part = k.node(`Coupler_${id}`, 'Body', [0, y, s * (zEnd + 0.52)], { part: 'coupler' }), Z = (q) => s * (zEnd + q);
    for (const m of [1, -1]) { k.tube([[m * 0.875, y, Z(-0.02)], [m * 0.875, y, Z(0.34)]], 0.105, 'Trim', 'Body', 10); k.tube([[m * 0.875, y, Z(0.3)], [m * 0.875, y, Z(0.5)]], 0.075, 'Mechanical', 'Body', 8); k.tube([[m * 0.875, y, Z(0.49)], [m * 0.875, y, Z(0.52)], [m * 0.875, y, Z(0.545)]], [0.225, 0.225, 0.16], 'Trim', 'Body', 14); if (k.fine) k.box([m * 0.875, y, Z(0.01)], [0.32, 0.32, 0.04], 'Trim', 'Body', { chamfer: 0.04 }); }
    k.box([0, y, Z(0.14)], [0.09, 0.14, 0.34], 'Mechanical', part, { chamfer: 0.02 }); if (!k.fine) continue;
    k.tube([[0, y + 0.03, Z(0.3)], [0, y + 0.12, Z(0.36)], [0, y + 0.06, Z(0.42)]], 0.028, 'Mechanical', part, 5); for (const m of [1, -1]) k.tube([[m * 0.06, y - 0.02, Z(0.26)], [m * 0.06, y - 0.3, Z(0.32)], [0, y - 0.42, Z(0.34)]], 0.02, 'Mechanical', part, 4);
    for (const m of [1, -1]) k.tube([[m * 0.36, y - 0.08, Z(0)], [m * 0.37, y - 0.14, Z(0.16)], [m * 0.38, y - 0.42, Z(0.2)]], 0.025, 'Rubber', 'Body', 5);
  }
}
function drawbar(k, zEnd, y) { k.hook = y; for (const [s, id] of ENDS) { const part = k.node(`Coupler_${id}`, 'Body', [0, y, s * (zEnd + 0.3)], { part: 'coupler' }); k.box([0, y, s * (zEnd + 0.05)], [0.12, 0.1, 0.5], 'Mechanical', part, { chamfer: 0.02 }); k.box([0, y, s * (zEnd + 0.26)], [0.24, 0.16, 0.12], 'Trim', part, { chamfer: 0.03 }); } }
/** What hangs under the floor; an option, so distant or cheap ones can do without. */
function under(k, y, w, room) {
  const u = k.d.under; if (!u || u === 'none' || !k.lod.detail || room < 1) return; const n = Math.max(1, Math.floor(room / 1.25)), h = Math.min(0.55, y - 0.28);
  for (let i = 0; i < n; i++) for (const m of [1, -1]) {
    const z = ((i + 0.5) / n - 0.5) * room, t = (i * 2 + (m > 0 ? 1 : 0)) % 3, L = (room / n) * 0.82, x = m * (w / 2 - 0.36);
    if (u === 'tanks' && t === 0) { k.tube([[x, y - h * 0.5, z - L / 2], [x, y - h * 0.5, z - L / 2 + 0.06], [x, y - h * 0.5, z + L / 2 - 0.06], [x, y - h * 0.5, z + L / 2]], [0.6, 1, 1, 0.6].map((q) => q * Math.min(0.24, h * 0.5)), 'Mechanical', 'Body', 12); for (const e of [-0.25, 0.25]) if (k.fine) k.box([x, y - h * 0.5, z + e * L], [Math.min(0.5, h) + 0.02, 0.04, 0.05], 'Trim'); }
    else { k.box([x, y - h / 2 - 0.01, z], [0.56, h * (t === 1 ? 0.8 : 1), L], 'Trim', 'Body', { chamfer: 0.025 }); if (k.fine) for (const e of [-0.22, 0.22]) k.box([x + m * 0.284, y - h / 2 - 0.01, z + e * L], [0.012, h * 0.55, L * 0.36], 'Plastic'); }
  }
}

// ---- things on the outside -------------------------------------------------------------------------------------------------
export function lamp(k, p, r, s, name, mat = 'LightHead', ring = 'Chrome') { const part = k.node(name, 'Body', p, { light: mat === 'LightTail' ? 'tail' : 'head' }); k.tube([[p[0], p[1], p[2] - s * 0.06], [p[0], p[1], p[2] + s * 0.03]], r * 1.18, ring, part, 12); k.tube([[p[0], p[1], p[2] + s * 0.025], [p[0], p[1], p[2] + s * 0.042], [p[0], p[1], p[2] + s * 0.055]], [r, r, r * 0.6], mat, part, 12); }
function face(k, z, y, x, r = 0.1, tail = true) { for (const [s, e] of ENDS) for (const [m, id] of SIDES) { lamp(k, [m * x, y, s * z], r, s, `Headlight_${e}${id}`); if (tail && k.lod.detail) lamp(k, [m * (x + r * 2.3), y, s * z], r * 0.55, s, `Taillight_${e}${id}`, 'LightTail', 'Trim'); } }
// rails, ladders and steps vanish at the far LOD: without their posts they'd float
function handrail(k, pts, posts, y0, mat = 'Paint2') { if (!k.lod.detail) return; k.tube(pts, 0.02, mat, 'Body', 5); if (k.lod.detail) for (const p of posts) k.tube([[p[0], y0, p[2]], p], 0.018, mat, 'Body', 5); }
function ladder(k, x, z, y0, y1, w = 0.36, mat = 'Trim', across = 'z') { if (!k.lod.detail) return; const at = (t, y) => (across === 'z' ? [x, y, z + t] : [x + t, y, z]); for (const m of [1, -1]) k.tube([at((m * w) / 2, y0), at((m * w) / 2, y1)], 0.018, mat, 'Body', 4); if (k.fine) for (let y = y0 + 0.12; y < y1; y += 0.32) k.tube([at(-w / 2, y), at(w / 2, y)], 0.014, mat, 'Body', 4); }
function step(k, x, y, z, w = 0.5) { if (!k.lod.detail) return; k.box([x, y, z], [0.2, 0.035, w], 'Mechanical'); if (k.fine) for (const m of [1, -1]) k.box([x, y + 0.2, z + (m * w) / 2], [0.05, 0.42, 0.025], 'Trim'); }
/** Current from above: an arm that folds, or a pole on a spring. */
function current(k, y, z, dir = 1, id = '') {
  const kind = k.d.current; if (!kind || kind === 'none') return; const part = k.node(`Pantograph${id}`, 'Body', [0, y, z], { part: 'pantograph' });
  if (kind === 'pole') { k.tube([[0, y, z], [0, y + 0.2, z]], [0.2, 0.12], 'Trim', part, 10); k.tube([[0, y + 0.18, z], [0, y + 1.5, z - 3.4]], [0.035, 0.018], 'Mechanical', part, 6); k.box([0, y + 1.53, z - 3.44], [0.06, 0.1, 0.16], 'Chrome', part); return; }
  for (const m of [1, -1]) { k.box([m * 0.42, y + 0.12, z], [0.05, 0.05, 1.15], 'Trim', part); for (const s of [1, -1]) k.tube([[m * 0.42, y - 0.02, z + s * 0.45], [m * 0.42, y + 0.11, z + s * 0.45]], [0.07, 0.045], 'Paint2', part, 8); } for (const s of [1, -1]) k.box([0, y + 0.12, z + s * 0.5], [0.86, 0.05, 0.05], 'Trim', part);
  const kn = [0, y + 0.72, z - dir * 0.78], top = [0, y + 1.42, z + dir * 0.12]; k.tube([[0, y + 0.16, z + dir * 0.42], kn], 0.045, 'Mechanical', part, 6); for (const m of [1, -1]) k.tube([[m * 0.06, kn[1], kn[2]], [m * 0.4, top[1], top[2]]], 0.026, 'Mechanical', part, 5); if (k.fine) k.tube([[0.1, y + 0.16, z + dir * 0.16], [0.08, kn[1] - 0.08, kn[2]]], 0.02, 'Trim', part, 4);
  for (const s of [0.09, -0.09]) k.tube([[-0.82, top[1] - 0.08, top[2] + s], [-0.58, top[1] + 0.03, top[2] + s], [0.58, top[1] + 0.03, top[2] + s], [0.82, top[1] - 0.08, top[2] + s]], 0.022, 'Chrome', part, 5);
}
/** Seats down both sides, poles to hold on to. */
function seats(k, y, hw, zs, facing = -1, aisle = 0.3, top = 0) {
  if (!k.lod.open) return; const part = k.node('Seats', 'Body', [0, y, 0], { part: 'interior' });
  for (const z of zs) for (const m of [1, -1]) { const x0 = m * aisle, x1 = m * (hw - 0.08), n = Math.abs(x1 - x0) > 0.8 ? 2 : 1; for (let i = 0; i < n; i++) place(k, 'Body', [lerp(x0, x1, (i + 0.5) / n), y + 0.44, z], { turn: facing < 0 ? 0 : Math.PI }); k.slab([x0, x1], [y + 0.36, y + 0.44], [z - 0.21, z + 0.21], 'Plastic', part); k.slab([x0, x1], [y + 0.44, y + 0.92], [z + facing * 0.21, z + facing * 0.27], 'Plastic', part); k.slab([m * (aisle + 0.12), m * (aisle + 0.17)], [y, y + 0.36], [z - 0.05, z + 0.05], 'Mechanical', part); }
  if (top) for (const z of zs.filter((_, i) => i % 2 === 0)) for (const m of [1, -1]) k.tube([[m * aisle, y, z + facing * 0.24], [m * aisle, top, z + facing * 0.24]], 0.017, 'Chrome', part, 5, false);
}
function desk(k, y, hw, z, s, id = '') { if (!k.lod.open) return; const part = k.node(`Desk${id}`, 'Body', [0, y, z], { part: 'interior' }); k.box([0, y + 0.42, z], [hw * 1.5, 0.84, 0.34], 'Plastic', part, { chamfer: 0.05 }); k.box([hw * 0.1, y + 0.88, z - s * 0.03], [0.34, 0.1, 0.2], 'Trim', part); const st = k.node(`Seat_Driver${id}`, 'Body', [0, y, z - s * 0.62], { part: 'seat' }); k.box([0, y + 0.5, z - s * 0.62], [0.44, 0.09, 0.42], 'Plastic', st); k.box([0, y + 0.8, z - s * 0.82], [0.42, 0.55, 0.07], 'Plastic', st); k.tube([[0, y, z - s * 0.62], [0, y + 0.46, z - s * 0.62]], 0.05, 'Mechanical', st, 6); }

/** Usual half-section: sill, waist, windows, cantrail, round roof. */
const section = (hw, y0, belt, top, cant, H, stripe = 0) => [[hw - 0.03, y0], [hw, y0 + (belt - y0) * 0.45], [hw, belt - stripe], ...(stripe ? [[hw, belt - 0.001]] : []), [hw - 0.03, top], [hw - 0.06, cant], [hw * 0.87, lerp(cant, H, 0.55)], [hw * 0.52, lerp(cant, H, 0.88)], [0, H]];
export const spread = (a, b, n) => Array.from({ length: n }, (_, i) => lerp(a, b, (i + 0.5) / n));

const SHAPES = {
  tram(k) {
    const { d } = k, hw = d.width / 2, L = d.length, y0 = 0.78, belt = 1.6, top = 2.5, prof = section(hw, y0, belt, top, 2.66, d.height), n = d.windows, end = 1.17, dw = 0.62, sets = n > 4 ? 3 : 2, win = (L - end * 2 - sets * dw * 2) / n, bays = [{ L: end - 0.22, kind: 'win', s: 0.84 }], split = sets === 3 ? [Math.ceil(n / 2), Math.floor(n / 2)] : [n];
    const doors = () => row(2, dw * 2, { l: 'win', r: 'door' }); for (const q of split) bays.push(...doors(), ...row(q, q * win, 'win')); bays.push(...doors(), { L: end - 0.22, kind: 'win' });
    const rake = (r) => [0.06, 0, 0, 0.1, 0.16, 0.34, 0.62, 0.8][r], nose = { cuts: [-1, -0.6, 0.6, 1], win: [0, 1, 2], bow: 0.22, rake };
    const S = shell(k, { z0: L / 2 - 0.22, prof, win: [2, 3], bays, front: nose, rear: { ...nose, s: 0.84 }, mat: (r) => (r < 2 ? 'Paint' : r < 4 ? 'Paint2' : 'Roof'), lined: true, inside: 'Lining', frame: 0.055 });
    const zb = L * 0.27; for (const [s, id] of ENDS) bogie(k, id, s * zb, d.wheelRadius, 1.75); for (const m of [1, -1]) for (const [a, b] of [[-zb + 1.35, zb - 1.35], [zb + 1.3, L / 2 - 1.15], [-L / 2 + 1.15, -zb - 1.3]]) if (b - a > 0.2) k.slab([m * (hw - 0.09), m * (hw - 0.035)], [0.36, y0 + 0.02], [a, b], 'Paint');
    k.box([0, 0.6, 0], [1.2, 0.3, L - 1.6], 'Underbody'); under(k, y0, d.width - 0.24, zb * 2 - 2.8); drawbar(k, L / 2 - 0.02, 0.56);
    for (const s of [1, -1]) { k.box([0, 0.62, s * (L / 2 - 0.12)], [hw * 1.5, 0.26, 0.24], 'Trim', 'Body', { chamfer: 0.05 }); k.box([0, 2.62, s * (L / 2 - 0.3)], [0.95, 0.26, 0.16], 'GlassDark', k.node(`Sign_${s > 0 ? 'F' : 'R'}`, 'Body', [0, 2.62, s * (L / 2 - 0.3)], { part: 'sign' }), { chamfer: 0.03 }); }
    face(k, L / 2 - 0.06, 1.12, 0.6, 0.1); current(k, d.height - 0.02, L * 0.12); for (const z of [-0.2, 0.32]) if (k.lod.detail) k.box([0, d.height + 0.05, -L * z], [1.1, 0.2, 1.7], 'Roof', 'Body', { chamfer: 0.05 });
    seats(k, y0 + 0.045, hw, spread(L / 2 - 2.6, -L / 2 + 2.6, n), -1, 0.38, 2.5); desk(k, y0 + 0.045, hw * 0.7, L / 2 - 0.62, 1); return S.open;
  },
  oldtram(k) {
    const { d } = k, hw = d.width / 2, L = d.length, y0 = 0.82, belt = 1.62, top = 2.44, prof = section(hw, y0, belt, top, 2.58, d.height - 0.24, 0.07), n = d.windows, plat = 1.45, mid = L - plat * 2 - 0.4;
    const nose = { cuts: [-1, -0.36, 0.36, 1], win: [0, 1, 2], bow: 0.3, rake: (r) => (r > 4 ? 0.05 * (r - 4) : 0) }, S = shell(k, { z0: L / 2 - 0.2, prof, win: [3, 4], bays: [{ L: 0.55, kind: 'win', s: 0.88 }, { L: 0.9, kind: 'door' }, ...row(n, mid, 'win'), { L: 0.9, kind: 'door' }, { L: 0.55, kind: 'win' }], front: nose, rear: { ...nose, s: 0.88 }, mat: (r) => (r < 2 ? 'Paint' : r === 2 ? 'Trim' : r < 5 ? 'Paint2' : 'Roof'), lined: true, inside: 'Lining', frame: 0.06 });
    k.box([0, d.height - 0.2, 0], [hw * 1.02, 0.24, mid + 0.7], 'Paint2', 'Body', { chamfer: 0.04 }); k.box([0, d.height - 0.05, 0], [hw * 1.16, 0.08, mid + 0.9], 'Roof', 'Body', { chamfer: 0.035 }); if (k.fine) for (const m of [1, -1]) for (const z of spread(mid / 2 + 0.2, -mid / 2 - 0.2, n + 1)) k.box([m * hw * 0.515, d.height - 0.18, z], [0.02, 0.12, 0.5], 'GlassDark');
    axle2(k, 3.0, d.wheelRadius, 0); k.box([0, 0.66, 0], [1.7, 0.2, L - 1.6], 'Underbody'); under(k, y0, d.width, 1.7);
    for (const m of [1, -1]) { for (const s of [1, -1]) step(k, m * (hw - 0.06), 0.46, s * (L / 2 - 1.2), 0.8); if (k.lod.detail) k.box([m * (hw - 0.1), 0.42, 0], [0.04, 0.26, 4.6], 'Trim'); }
    drawbar(k, L / 2 + 0.06, 0.62); for (const [s, e] of ENDS) { lamp(k, [0, 1.24, s * (L / 2 + 0.1)], 0.13, s, `Headlight_${e}`); if (k.lod.detail) { lamp(k, [0.62, 1.05, s * (L / 2 - 0.02)], 0.05, s, `Taillight_${e}`, 'LightTail', 'Trim'); k.tube([[-hw * 0.72, 0.62, s * (L / 2 + 0.02)], [0, 0.3, s * (L / 2 + 0.24)], [hw * 0.72, 0.62, s * (L / 2 + 0.02)]], 0.025, 'Trim', 'Body', 5); } }
    current(k, d.height - 0.02, 0); seats(k, y0 + 0.045, hw, spread(mid / 2 - 0.2, -mid / 2 + 0.2, n), -1, 0.3); desk(k, y0 + 0.045, hw * 0.5, L / 2 - 0.42, 1, '_F'); return S.open;
  },
  railbus(k) {
    const { d } = k, hw = d.width / 2, L = d.length, y0 = 1.0, belt = 1.86, top = 2.62, prof = section(hw, y0, belt, top, 2.76, d.height), n = d.windows, half = Math.ceil(n / 2), w = (L - 0.7 - 2 * 0.95 - 1.4) / n;
    const rake = (r) => [0.04, 0, 0.02, 0.24, 0.3, 0.42, 0.58, 0.7][r], nose = { cuts: [-1, -0.5, 0.5, 1], win: [0, 1, 2], bow: 0.24, rake };
    const S = shell(k, { z0: L / 2 - 0.35, prof, win: [2, 3], bays: [{ L: 0.95, kind: 'win', s: 0.9 }, ...row(half, half * w, 'win'), ...row(2, 1.4, 'door'), ...row(n - half, (n - half) * w, 'win'), { L: 0.95, kind: 'win' }], front: nose, rear: { ...nose, s: 0.9 }, mat: (r) => (r < 2 ? 'Paint' : r < 4 ? 'Paint2' : 'Roof'), lined: true, inside: 'Lining', frame: 0.06 });
    axle2(k, L * 0.48, d.wheelRadius); k.box([0, 0.84, 0], [1.9, 0.24, L - 1.4], 'Underbody'); under(k, y0, d.width, L * 0.48 - 1.6); buffers(k, L / 2 - 0.34, 1.0); for (const s of [1, -1]) k.box([0, 0.94, s * (L / 2 - 0.36)], [d.width * 0.86, 0.3, 0.16], 'Trim');
    face(k, L / 2 - 0.16, 1.5, 0.78, 0.1); for (const m of [1, -1]) step(k, m * (hw - 0.08), 0.56, 0, 1.3); if (k.lod.detail) for (const z of [-2.2, 2.2]) k.box([0, d.height + 0.02, z], [0.9, 0.14, 1.3], 'Roof', 'Body', { chamfer: 0.04 });
    seats(k, y0 + 0.045, hw, [...spread(L / 2 - 1.5, 0.9, half), ...spread(-0.9, -L / 2 + 1.5, n - half)], -1, 0.32); desk(k, y0 + 0.045, hw * 0.7, L / 2 - 0.85, 1, '_F'); desk(k, y0 + 0.045, hw * 0.7, -L / 2 + 0.85, -1, '_R'); return S.open;
  },
  coach(k) {
    const { d } = k, hw = d.width / 2, L = d.length, y0 = 1.12, belt = 2.06, top = 2.98, prof = section(hw, y0, belt, top, 3.34, d.height), n = d.windows, pitch = (L - 3.2) / n;
    const bays = [{ L: 0.35 }, { L: 0.78, kind: 'door' }, { L: 0.47 }]; for (let i = 0; i < n; i++) bays.push({ L: pitch * 0.12 }, { L: pitch * 0.76, kind: 'win' }, { L: pitch * 0.12 }); bays.push({ L: 0.47 }, { L: 0.78, kind: 'door' }, { L: 0.35 });
    const S = shell(k, { z0: L / 2, prof, win: [2, 3], bays, front: { cuts: [-1, 1] }, rear: { cuts: [-1, 1] }, mat: (r) => (r < 4 ? 'Paint' : 'Roof'), lined: true, inside: 'Lining', frame: 0.05, hinged: true });
    for (const s of [1, -1]) { k.box([0, 2.16, s * (L / 2 + 0.17)], [1.1, 2.1, 0.34], 'Rubber', k.node(`Gangway_${s > 0 ? 'F' : 'R'}`, 'Body', [0, 1.2, s * L / 2], { part: 'gangway' }), { chamfer: 0.12 }); k.box([0, 2.12, s * (L / 2 + 0.345)], [0.78, 1.84, 0.02], 'Trim'); for (const m of [1, -1]) { for (const e of [1]) step(k, m * (hw - 0.12), 0.62, s * (L / 2 - 0.74), 0.7); if (k.lod.detail) lamp(k, [m * 1.1, 1.62, s * (L / 2 + 0.03)], 0.06, s, `Taillight_${s > 0 ? 'F' : 'R'}${m > 0 ? 'L' : 'R'}`, 'LightTail', 'Trim'); } }
    if (k.lod.detail) for (const z of spread(L / 2 - 2, -L / 2 + 2, Math.max(2, Math.round(n / 2)))) k.box([0, d.height + 0.02, z], [0.34, 0.14, 0.42], 'Roof', 'Body', { chamfer: 0.04 });
    for (const [s, id] of ENDS) bogie(k, id, s * (L / 2 - 2.9), d.wheelRadius, 2.3); k.box([0, 1.0, 0], [2.0, 0.24, L - 0.3], 'Underbody'); under(k, y0, d.width, L - 5.8 - 4.2); buffers(k, L / 2 - 0.06);
    seats(k, y0 + 0.045, hw, spread(L / 2 - 1.7, -L / 2 + 1.7, n), -1, 0.32); return S.open;
  },
  electric(k) {
    const { d } = k, hw = d.width / 2, L = d.length, y0 = 1.02, belt = 2.2, top = 2.98, prof = section(hw, y0, belt, top, 3.16, d.height - 0.12, 0.16), rake = (r) => [0.03, 0, 0, 0.05, 0.36, 0.44, 0.62, 0.8, 0.9][r], nose = { cuts: [-1, -0.88, -0.05, 0.05, 0.88, 1], win: [1, 3], bow: 0.26, rake }, mid = L - 0.7 - 2 * 2.4;
    const m5 = Math.max(4, Math.round(mid / 1.5)), S = shell(k, { z0: L / 2 - 0.35, prof, win: [3, 4], bays: [{ L: 0.95, s: 0.92 }, { L: 0.65, kind: 'win' }, { L: 0.65, kind: 'door' }, { L: 0.15 }, ...row(m5, mid, 'vent'), { L: 0.15 }, { L: 0.65, kind: 'door' }, { L: 0.65, kind: 'win' }, { L: 0.95 }], front: nose, rear: { ...nose, s: 0.92 }, mat: (r) => (r === 2 ? 'Paint2' : r < 5 ? 'Paint' : 'Roof'), lined: true, frame: 0.07, hinged: true, crease: 38 });
    for (const [s, id] of ENDS) { bogie(k, id, s * L * 0.265, d.wheelRadius, 2.8, 'Body', true); current(k, d.height - 0.14, s * L * 0.29, s, `_${id}`); for (const m of [1, -1]) { step(k, m * (hw - 0.1), 0.62, s * (L / 2 - 2.275), 0.55); if (k.fine) for (const e of [-0.4, 0.4]) k.tube([[m * (hw + 0.035), 1.25, s * (L / 2 - 2.275) + e], [m * (hw + 0.035), 2.4, s * (L / 2 - 2.275) + e]], 0.016, 'Chrome', 'Body', 4); } k.box([0, 0.96, s * (L / 2 - 0.36)], [d.width * 0.88, 0.36, 0.18], 'Trim'); k.box([0, 0.4, s * (L / 2 - 0.34)], [d.width * 0.8, 0.3, 0.06], 'Trim', 'Body', { chamfer: 0.04 }); }
    k.box([0, 0.9, 0], [2.1, 0.26, L - 1.2], 'Underbody'); under(k, y0, d.width, L * 0.53 - 4.2); buffers(k, L / 2 - 0.34); face(k, L / 2 - 0.17, 1.6, 0.86, 0.12); for (const [s, e] of ENDS) lamp(k, [0, 3.22, s * (L / 2 - 0.62)], 0.12, s, `Headlight_${e}T`);
    if (k.lod.detail) { k.box([0, d.height - 0.1, 0], [1.3, 0.22, L * 0.26], 'Roof', 'Body', { chamfer: 0.07 }); if (k.fine) { for (const z of spread(L * 0.12, -L * 0.12, 5)) k.box([0, d.height + 0.02, z], [0.9, 0.04, 0.3], 'Trim'); k.tube([[0.55, d.height + 0.16, L * 0.3], [0.55, d.height + 0.16, -L * 0.3]], 0.02, 'Mechanical', 'Body', 4); for (const z of spread(L * 0.28, -L * 0.28, 5)) k.tube([[0.55, d.height - 0.2, z], [0.55, d.height + 0.15, z]], [0.06, 0.035], 'Paint2', 'Body', 6); } }
    for (const [s, id] of ENDS) desk(k, y0 + 0.045, hw * 0.8, s * (L / 2 - 1.05), s, `_${id}`); return S.open;
  },
  diesel(k) {
    const { d } = k, hw = d.width / 2, L = d.length, y = 1.36, H = d.height, cabL = 2.5, zc = -L * 0.2, h1 = H - 1.02, hood = 0.84;
    frame(k, y, d.width, L, 'Trim', 0.3); k.slab([-hw, hw], [y - 0.01, y + 0.03], [-L / 2, L / 2], 'Mechanical'); for (const m of [1, -1]) k.slab([m * hw, m * (hw + 0.012)], [y - 0.3, y - 0.17], [-L / 2 + 0.02, L / 2 - 0.02], 'Paint2');
    const cab = section(hw - 0.02, y + 0.03, y + 1.12, y + 1.98, y + 2.1, H), hp = (h) => [[hood, y + 0.03], [hood, Math.min(y + 0.75, h - 0.7)], [hood, h - 0.62], [hood, h - 0.2], [hood * 0.86, h - 0.06], [hood * 0.5, h - 0.01], [0, h]], flat = { cuts: [-1, 1] };
    const S = shell(k, { z0: zc + cabL / 2, prof: cab, win: [2, 3], bays: [{ L: 0.72, kind: 'door' }, { L: 0.16 }, { L: cabL - 1.04, kind: 'win' }, { L: 0.16 }], front: { cuts: [-1, -0.64, 0.64, 1], win: [0, 2] }, rear: { cuts: [-1, -0.64, 0.64, 1], win: [0, 2] }, mat: (r) => (r < 4 ? 'Paint' : 'Roof'), lined: true, frame: 0.08, hinged: true });
    const z1 = zc + cabL / 2, z2 = zc - cabL / 2, long = L / 2 - 0.75 - z1, short = z2 + L / 2 - 0.75, n = Math.max(3, Math.round(long / 1.05)), nose = { bow: 0.12, cuts: [-1, -0.4, 0.4, 1], rake: (r) => (r > 3 ? (r - 3) * 0.05 : 0) };
    const A = shell(k, { z0: L / 2 - 0.75, prof: hp(h1), win: [1, 3], bays: row(n, long, 'wall').map((b, i) => ({ ...b, kind: i === 0 || i % 3 === 1 ? 'vent' : 'wall' })), front: nose, rear: flat, mat: (r) => (r < 5 ? 'Paint' : 'Roof'), frame: 0.1, name: '_A' }), B = shell(k, { z0: z2, prof: hp(h1 - 0.25), win: [1, 3], bays: row(2, short, 'wall').map((b, i) => ({ ...b, kind: i ? 'vent' : 'wall' })), front: flat, rear: nose, mat: (r) => (r < 5 ? 'Paint' : 'Roof'), frame: 0.1, name: '_B' });
    if (k.fine) for (let i = 0; i < n; i++) if (!(i === 0 || i % 3 === 1)) for (const m of [1, -1]) for (const e of [-0.25, 0.25]) { const z = L / 2 - 0.75 - (i + 0.5 + e) * (long / n); k.box([m * (hood + 0.006), y + 0.86, z], [0.02, 1.0, (long / n) * 0.42], 'Paint'); k.box([m * (hood + 0.022), y + 0.9, z + 0.12], [0.02, 0.14, 0.03], 'Chrome'); }
    k.tube([[0, h1 - 0.06, L * 0.2], [0, h1 + 0.2, L * 0.2]], [0.2, 0.17], 'Trim', 'Body', 12); k.tube([[0, h1 - 0.05, L * 0.36], [0, h1 + 0.06, L * 0.36]], 0.5, 'Trim', 'Body', 16); for (const m of [1, -1]) if (k.lod.detail) k.tube([[m * 0.2, H - 0.02, zc + 0.5], [m * 0.2, H + 0.05, zc + 0.75], [m * 0.2, H + 0.05, zc + 1.15]], [0.03, 0.035, 0.08], 'Chrome', 'Body', 8);
    for (const m of [1, -1]) { const x = m * (hw - 0.05), yy = y + 1.0; handrail(k, [[x, yy, z1 + 0.1], [x, yy, L / 2 - 0.1]], spread(z1 + 0.1, L / 2 - 0.1, 5).map((z) => [x, yy, z]), y); handrail(k, [[x, yy, z2 - 0.1], [x, yy, -L / 2 + 0.1]], spread(z2 - 0.1, -L / 2 + 0.1, 2).map((z) => [x, yy, z]), y); for (const s of [1, -1]) { handrail(k, [[x, yy, s * (L / 2 - 0.1)], [m * 0.42, yy, s * (L / 2 - 0.1)]], [[m * 0.42, yy, s * (L / 2 - 0.1)], [x, yy, s * (L / 2 - 0.1)]], y); if (k.lod.detail) for (const q of [0.42, 0.74, 1.04]) k.box([m * (hw - 0.14), q, s * (L / 2 - 0.36)], [0.24, 0.035, 0.5], 'Mechanical'); if (k.lod.detail) k.box([m * (hw - 0.28), 0.8, s * (L / 2 - 0.36)], [0.04, 0.8, 0.52], 'Trim'); } }
    for (const [s, id] of ENDS) { bogie(k, id, s * L * 0.29, d.wheelRadius, 2.3, 'Body', true); for (const [m, q] of SIDES) { lamp(k, [m * 0.45, (s > 0 ? h1 : h1 - 0.25) - 0.5, s * (L / 2 - 0.66)], 0.1, s, `Headlight_${id}${q}`); if (k.lod.detail) lamp(k, [m * 1.05, y - 0.12, s * (L / 2 + 0.02)], 0.06, s, `Taillight_${id}${q}`, 'LightTail', 'Trim'); } }
    if (k.d.under === 'tanks') { k.box([0, 0.7, 0], [d.width - 0.3, 0.72, L * 0.58 - 3.5], 'Trim', k.node('FuelTank', 'Body', [0, 0.7, 0], { part: 'fuel tank' }), { chamfer: 0.16 }); if (k.fine) for (const m of [1, -1]) k.tube([[m * (hw - 0.2), 0.86, 0.3], [m * (hw - 0.02), 0.98, 0.3]], 0.05, 'Mechanical', 'Body', 8); } else under(k, 1.06, d.width, L * 0.58 - 3.4);
    buffers(k, L / 2); desk(k, y + 0.075, hw * 0.75, z1 - 0.32, 1); return S.open + A.open + B.open;
  },
  steam(k) {
    const { d } = k, hw = d.width / 2, L = d.length, R = d.wheelRadius, y = 1.36, H = d.height, by = 2.42, br = 0.74, f = L / 2, cabL = 2.0, zc1 = -f + 1.35 + cabL, zc0 = zc1 - cabL, sm = f - 1.55, seg = 18;
    frame(k, y, d.width - 0.1, L - 0.5, 'Paint2', 0.2); k.box([0, 1.0, 0.2], [0.9, 0.5, L - 1.4], 'Underbody'); k.slab([-hw + 0.05, hw - 0.05], [y - 0.02, y + 0.03], [-f + 0.25, f - 0.25], 'Paint');
    k.tube([[0, by, f - 0.42], [0, by, f - 0.48], [0, by, f - 0.62], [0, by, sm]], [br * 0.5, br * 0.9, br + 0.03, br + 0.03], 'Trim', 'Body', seg); k.tube([[0, by, sm + 0.01], [0, by, zc1 - 0.02]], br, 'Paint', 'Body', seg); if (k.lod.detail) for (const t of [0.02, 0.34, 0.67]) k.tube([[0, by, lerp(sm, zc1, t) + 0.03], [0, by, lerp(sm, zc1, t) - 0.03]], br + 0.014, 'Chrome', 'Body', seg);
    k.tube([[0, by, f - 0.44], [0, by, f - 0.36]], [0.09, 0.05], 'Chrome', 'Body', 8); if (k.fine) k.tube([[0, by, f - 0.36], [0.2, by - 0.16, f - 0.35]], 0.02, 'Chrome', 'Body', 5); k.box([0, y + 0.22, f - 1.0], [0.95, 0.55, 1.1], 'Trim', 'Body', { taper: 0.92 });
    const zt0 = zc1, zt1 = sm - 0.35; for (const [m, s] of SIDES) { k.slab([m * 0.62, m * (hw - 0.06)], [y + 0.03, y + 1.22], [zt0, zt1], 'Paint', k.node(`Tank_${s}`, 'Body', [m * 1, y, (zt0 + zt1) / 2], { part: 'water tank' }), { chamfer: 0.06 }); if (k.fine) { k.slab([m * (hw - 0.064), m * (hw - 0.05)], [y + 0.2, y + 0.24], [zt0 + 0.12, zt1 - 0.12], 'Paint2', `Tank_${s}`); k.slab([m * (hw - 0.064), m * (hw - 0.05)], [y + 1.02, y + 1.06], [zt0 + 0.12, zt1 - 0.12], 'Paint2', `Tank_${s}`); k.tube([[m * 0.95, y + 1.2, zt1 - 0.4], [m * 0.95, y + 1.3, zt1 - 0.4]], 0.16, 'Trim', `Tank_${s}`, 10); k.tube([[m * (br + 0.06), by + 0.34, sm + 0.1], [m * (br + 0.06), by + 0.34, zc1]], 0.018, 'Chrome', 'Body', 5); } }
    const ty = by + br, chim = k.node('Chimney', 'Body', [0, ty, f - 1.02], { part: 'chimney' }), dome = (z, r, h, mat) => k.tube([[0, ty - 0.12, z], [0, ty - 0.02, z], [0, ty + h * 0.6, z], [0, ty + h * 0.88, z], [0, ty + h, z]], [r * 1.25, r, r * 0.96, r * 0.7, r * 0.2], mat, 'Body', 14); k.tube([[0, ty - 0.1, f - 1.02], [0, ty + 0.06, f - 1.02], [0, H - 0.18, f - 1.02], [0, H - 0.14, f - 1.02], [0, H - 0.05, f - 1.02]], [0.3, 0.2, 0.23, 0.29, 0.28], 'Trim', chim, 14); k.tube([[0, H - 0.055, f - 1.02], [0, H - 0.045, f - 1.02]], 0.2, 'Underbody', chim, 12);
    dome(lerp(sm, zc1, 0.24), 0.27, 0.5, 'Paint'); dome(lerp(sm, zc1, 0.6), 0.32, 0.58, 'Paint'); if (k.fine) for (const m of [0.1, -0.1]) k.tube([[m, ty - 0.02, zc1 + 0.35], [m, ty + 0.34, zc1 + 0.35]], [0.05, 0.035], 'Chrome', 'Body', 7);
    const S = shell(k, { z0: zc1, prof: section(hw - 0.06, y + 0.03, y + 1.16, y + 1.98, y + 2.08, H - 0.14), win: [2, 3], bays: [{ L: 0.3 }, { L: 0.8, kind: 'win' }, { L: 0.68, kind: 'door' }, { L: cabL - 1.78 }], front: { cuts: [-1, -0.6, 0.6, 1], win: [0, 2] }, rear: { cuts: [-1, -0.6, 0.6, 1], win: [0, 2] }, mat: (r) => (r < 4 ? 'Paint' : 'Roof'), lined: true, frame: 0.09, hinged: true });
    for (const [m, role] of [[-1, 'driver'], [1, 'crew']]) place(k, 'Body', [m * 0.55, y + 0.03, zc1 - 0.75], { role, pose: 'stand' });
    const bun = k.node('Bunker', 'Body', [0, y, zc0 - 0.5], { part: 'bunker' }), bz = -f + 0.3; for (const m of [1, -1]) k.slab([m * (hw - 0.12), m * (hw - 0.06)], [y + 0.03, y + 1.32], [bz, zc0], 'Paint', bun); k.slab([-hw + 0.12, hw - 0.12], [y + 0.03, y + 1.32], [bz, bz + 0.06], 'Paint', bun); cargo(k, 'coal', { w: d.width - 0.25, L: zc0 - bz - 0.07, y: y + 0.03, mid: (bz + 0.06 + zc0) / 2, h: 1.4, mark: false }, bun);
    const ax = [f - 2.75, f - 2.75 - R * 2.55, f - 2.75 - R * 5.1]; ax.forEach((z) => wheelset(k, z, R, 'Body', { spokes: k.fine ? 11 : 7 })); wheelset(k, -f + 1.5, R * 0.66);
    for (const m of [1, -1]) { // cylinder, piston rod, coupling and connecting rods
      const x = m * 0.97, cy = R + 0.02, zcyl = f - 1.35, crank = R * 0.42; k.tube([[m * 1.06, cy + 0.06, zcyl + 0.48], [m * 1.06, cy + 0.06, zcyl + 0.42], [m * 1.06, cy + 0.06, zcyl - 0.42], [m * 1.06, cy + 0.06, zcyl - 0.48]], [0.2, 0.26, 0.26, 0.2], 'Paint', 'Body', 14); k.box([m * 0.98, cy + 0.36, zcyl], [0.36, 0.3, 0.72], 'Paint', 'Body', { chamfer: 0.06 });
      const rods = k.node(m > 0 ? 'Rods_L' : 'Rods_R', 'Body', [x, cy, ax[1]], { part: 'rods' }), a = m > 0 ? [crank, 0] : [0, crank]; strut(k, [x, R + a[0], ax[0] + a[1] + 0.1], [x, R + a[0], ax[2] + a[1] - 0.1], [0.045, 0.1], 'Rim', rods); for (const z of ax) k.tube([[x - m * 0.12, R + a[0], z + a[1]], [x + m * 0.05, R + a[0], z + a[1]]], 0.075, 'Mechanical', rods, 8);
      const cross = zcyl - 1.0; k.tube([[m * 1.06, cy + 0.06, zcyl - 0.46], [m * 1.06, cy + 0.06, cross]], 0.032, 'Chrome', 'Body', 6); k.box([m * 1.06, cy + 0.06, cross], [0.1, 0.2, 0.2], 'Mechanical', 'Body'); k.box([m * 1.06, cy + 0.2, zcyl - 0.95], [0.08, 0.05, 1.0], 'Mechanical'); strut(k, [m * 1.06, cy + 0.06, cross], [m * 1.05, R + a[0], ax[1] + a[1]], [0.05, 0.11], 'Rim', rods);
      step(k, m * (hw - 0.14), 0.72, (zc0 + zc1) / 2 - 0.35, 0.5);
    }
    buffers(k, f - 0.25); for (const [s, e] of ENDS) for (const [m, q] of SIDES) lamp(k, [m * 0.92, y + 0.24, s * (f - 0.24)], 0.11, s, `Headlight_${e}${q}`); lamp(k, [0, by + br + 0.1, f - 0.5], 0.13, 1, 'Headlight_FT'); return S.open;
  },
  boxcar(k) {
    const { d } = k, hw = d.width / 2, L = d.length - 1.1, y0 = 1.22, H = d.height, cant = H - 0.62, prof = [[hw, y0], [hw, y0 + 0.4], [hw, cant - 0.32], [hw, cant], [hw * 0.86, lerp(cant, H, 0.55)], [hw * 0.5, lerp(cant, H, 0.88)], [0, H]], door = Math.min(1.9, L * 0.22), side = (L - door) / 2, flat = { cuts: [-1, 1] };
    const S = shell(k, { z0: L / 2, prof, win: [2, 3], bays: [{ L: side * 0.72 }, { L: side * 0.28, kind: 'vent' }, { L: door, kind: 'gate' }, { L: side * 0.28, kind: 'vent' }, { L: side * 0.72 }], front: flat, rear: flat, mat: (r) => (r < 3 ? 'Paint' : 'Roof'), lined: true, inside: 'Wood', frame: 0.06, doorPop: 0.09 });
    space(k, 'Body', { w: d.width - 0.06, y: y0, h: cant - y0, z0: -L / 2, z1: L / 2 }); frame(k, y0, d.width - 0.06, L, 'Trim'); axle2(k, L * 0.58, d.wheelRadius); buffers(k, L / 2);
    if (k.lod.detail) for (const m of [1, -1]) {
      for (const [a, b] of [[L / 2, door / 2], [-door / 2, -L / 2]]) { const n = 3; for (let i = 0; i <= n; i++) k.box([m * (hw + 0.018), (y0 + cant) / 2, lerp(a, b, i / n) + (i === 0 ? -1 : i === n ? 1 : 0) * 0.04], [0.05, cant - y0, 0.07], 'Paint'); if (k.fine) strut(k, [m * (hw + 0.012), y0 + 0.05, a > 0 ? a - 0.1 : b + 0.1], [m * (hw + 0.012), cant - 0.4, a > 0 ? b + 0.35 : a - 0.35], [0.03, 0.07], 'Paint'); }
      k.box([m * (hw + 0.1), y0 + 0.02, -door / 2], [0.05, 0.05, door * 2.05], 'Mechanical'); k.box([m * (hw + 0.1), cant - 0.24, -door / 2], [0.05, 0.05, door * 2.05], 'Mechanical'); const part = m > 0 ? 'Door_1L' : 'Door_2R'; if (k.nodes.has(part)) { for (const e of [-0.3, 0.3]) k.box([m * (hw + 0.02), (y0 + cant) / 2 - 0.1, e * door], [0.035, cant - y0 - 0.45, 0.06], 'Paint', part); k.box([m * (hw + 0.03), y0 + 1.1, door * 0.42], [0.05, 0.3, 0.05], 'Chrome', part); }
      if (k.fine) for (let q = 1; q < 6; q++) for (const [a, b] of [[L / 2 - 0.08, door / 2 + 0.08], [-door / 2 - 0.08, -L / 2 + 0.08]]) k.slab([m * hw, m * (hw + 0.003)], [y0 + q * 0.29, y0 + q * 0.29 + 0.014], [b, a], 'Trim');
    }
    for (const s of [1, -1]) { ladder(k, s * (hw - 0.5), s * (L / 2 + 0.05), y0 - 0.1, H - 0.3, 0.36, 'Trim', 'x'); step(k, hw - 0.1, 0.62, s * (L / 2 - 0.35), 0.4); step(k, -hw + 0.1, 0.62, s * (L / 2 - 0.35), 0.4); if (k.lod.detail) for (const m of [1, -1]) k.box([m * 0.6, (y0 + cant) / 2, s * (L / 2 + 0.02)], [0.07, cant - y0, 0.05], 'Paint'); }
    return S.open;
  },
  gondola(k) {
    const { d } = k, hw = d.width / 2, L = d.length - 1.1, y = 1.24, T = 0.06, H = d.height; frame(k, y, d.width - 0.08, L); k.box([0, y + 0.02, 0], [d.width - 0.02, 0.06, L], 'Wood'); for (const [s, id] of ENDS) { bogie(k, id, s * (L / 2 - 1.75), d.wheelRadius, 1.8); k.slab([-hw + T, hw - T], [y + 0.05, H], [s * (L / 2 - T), s * L / 2], 'Paint'); for (const x of [-0.6, 0, 0.6]) if (k.lod.detail) k.box([x * hw, (y + H) / 2, s * (L / 2 + 0.03)], [0.1, H - y, 0.07], 'Paint'); ladder(k, s * (hw - 0.3), s * (L / 2 + 0.09), y - 0.25, H - 0.05, 0.34, 'Trim', 'x'); }
    const n = Math.max(4, Math.round(L / 1.45)); for (const m of [1, -1]) {
      k.slab([m * (hw - T), m * hw], [y + 0.05, H], [-L / 2, L / 2], 'Paint'); k.box([m * (hw - 0.01), H, 0], [0.12, 0.09, L + 0.04], 'Paint'); if (k.lod.detail) for (let i = 0; i <= n; i++) k.box([m * (hw + 0.035), (y + H) / 2, lerp(L / 2 - 0.05, -L / 2 + 0.05, i / n)], [0.08, H - y + 0.02, 0.1], 'Paint');
      if (k.fine) for (let i = 0; i < n; i += 2) { const z = lerp(L / 2 - 0.05, -L / 2 + 0.05, (i + 0.5) / n), w = (L / n) * 0.72, part = k.node(`Hatch_${i / 2 + 1}${m > 0 ? 'L' : 'R'}`, 'Body', [m * (hw + 0.01), y + 0.12, z], { hinge: { axis: [0, 0, 1], max: -m * 2.2 }, part: 'door' }); k.box([m * (hw + 0.012), y + 0.12 + 0.46, z], [0.03, 0.9, w], 'Paint', part); for (const e of [-0.34, 0.34]) k.box([m * (hw + 0.034), y + 0.58, z + e * w], [0.02, 0.92, 0.05], 'Trim', part); }
    }
    buffers(k, L / 2); cargo(k, d.cargo, { w: d.width - T * 2 - 0.01, L: L - T * 2 - 0.01, y: y + 0.05, mid: 0, h: d.cargo === 'container' ? 0 : H - y - 0.05 });
  },
  hopper(k) {
    const { d, M, claim } = k, hw = d.width / 2, L = d.length - 1.1, y = 1.24, H = d.height, T = 0.05, yb = 1.95, f = L / 2 - 0.55; frame(k, y, d.width - 0.3, L);
    // the tub: outer and inner skin between two rings, so it's hollow
    const ring = (x, yy, z) => [[x, yy, z], [x, yy, -z], [-x, yy, -z], [-x, yy, z]], out = [ring(hw * 0.62, y + 0.06, f * 0.42), ring(hw, yb, f), ring(hw, H, f)], inn = [ring(hw * 0.6, y + 0.12, f * 0.4), ring(hw - T, yb + 0.02, f - T), ring(hw - T, H, f - T)], wall = (A, B, sgn) => { for (let i = 0; i < 4; i++) { const j = (i + 1) % 4, q = [A[i], A[j], B[j], B[i]], g = M.face(q.map((p) => M.loose(p)), 'Paint', {}), c = q.reduce((s, p) => s.map((v, a) => v + p[a] / 4), [0, 0, 0]), nn = M.areaNormal(g); if ((nn[0] * c[0] + nn[2] * c[2]) * sgn < 0) g.v.reverse(); claim([g], 'Body'); } };
    wall(out[0], out[1], 1); wall(out[1], out[2], 1); wall(inn[0], inn[1], -1); wall(inn[1], inn[2], -1); k.box([0, y + 0.09, 0], [hw * 1.22, 0.06, f * 0.84], 'Paint'); for (const m of [1, -1]) { k.box([m * (hw - 0.01), H, 0], [0.13, 0.09, f * 2 + 0.06], 'Paint'); k.box([0, H, m * (f - 0.01)], [d.width - 0.1, 0.09, 0.13], 'Paint'); }
    const n = Math.max(4, Math.round(L / 1.5)); if (k.lod.detail) for (const m of [1, -1]) { for (let i = 0; i <= n; i++) { const z = lerp(f - 0.05, -f + 0.05, i / n); k.box([m * (hw + 0.03), (yb + H) / 2, z], [0.07, H - yb, 0.09], 'Paint'); } for (const s of [1, -1]) { strut(k, [m * (hw - 0.12), y, s * (f + 0.35)], [m * (hw - 0.06), yb + 0.2, s * f], [0.1, 0.1], 'Trim'); if (k.fine) k.tube([[m * 0.75, y + 0.02, s * f * 0.2 - 0.3], [m * (hw + 0.02), y + 0.34, s * f * 0.2 - 0.3]], 0.035, 'Mechanical', 'Body', 6); } k.box([m * hw * 0.78, y + 0.2, 0], [0.5, 0.05, f * 0.7], 'Trim', 'Body', { frame: { x: [0.8, m * -0.6, 0], y: [m * 0.6, 0.8, 0], z: [0, 0, 1] } }); }
    for (const [s, id] of ENDS) { bogie(k, id, s * (L / 2 - 1.45), d.wheelRadius, 1.8); ladder(k, s * 0.7, s * (f + 0.08), y, H, 0.36, 'Trim', 'x'); handrail(k, [[-hw + 0.2, y + 1, s * (L / 2 - 0.06)], [hw - 0.2, y + 1, s * (L / 2 - 0.06)]], [[-hw + 0.2, y + 1, s * (L / 2 - 0.06)], [hw - 0.2, y + 1, s * (L / 2 - 0.06)]], y); }
    buffers(k, L / 2); cargo(k, d.cargo, { w: d.width - T * 2 - 0.01, L: (f - T) * 2 - 0.01, y: yb, mid: 0, h: H - yb });
  },
  tankcar(k) {
    const { d } = k, hw = d.width / 2, L = d.length - 1.1, y = 1.24, H = d.height, r = Math.min(hw * 0.94, (H - 0.42 - y - 0.1) / 2), cy = y + 0.1 + r, e = L / 2 - 0.42, part = k.node('Tank', 'Body', [0, cy, 0], { part: 'tank' }), seg = 22; space(k, 'Body', { w: r * 2, y: cy - r, h: r * 2, z0: -e, z1: e }, { kind: 'tank', exact: true, open: false, fill: 0.76 }); frame(k, y, d.width - 0.3, L);
    const prof = [[e, 0.32], [e - 0.05, 0.62], [e - 0.16, 0.88], [e - 0.34, 1]]; k.tube([...prof.map(([z]) => [0, cy, z]), ...[...prof].reverse().map(([z]) => [0, cy, -z])], [...prof.map(([, q]) => q * r), ...[...prof].reverse().map(([, q]) => q * r)], 'Paint', part, seg); if (k.lod.detail) k.tube([[0, cy, 0.24], [0, cy, -0.24]], r + 0.008, 'Paint2', part, seg);
    k.tube([[0, cy + r - 0.08, 0], [0, H - 0.12, 0], [0, H - 0.04, 0], [0, H, 0]], [0.42, 0.4, 0.34, 0.16], 'Paint', part, 14); for (const s of [1, -1]) { k.box([0, y + 0.22, s * e * 0.72], [d.width * 0.72, 0.44, 0.22], 'Trim'); if (k.lod.detail) k.tube([[0, cy, s * e * 0.72 + 0.04], [0, cy, s * e * 0.72 - 0.04]], r + 0.012, 'Trim', part, seg); }
    if (k.lod.detail) { for (const m of [1, -1]) { ladder(k, m * (r + 0.1), 0, y, cy + r * 0.82, 0.4, 'Trim'); strut(k, [m * (r + 0.1), cy + r * 0.82, 0], [m * 0.35, cy + r + 0.02, 0], [0.4, 0.03], 'Trim', 'Body'); k.box([m * 0.62, cy + r * 0.9 + 0.04, 0], [0.34, 0.03, L * 0.5], 'Mechanical'); handrail(k, [[m * 0.8, cy + r * 0.9 + 0.55, -L / 4], [m * 0.8, cy + r * 0.9 + 0.55, L / 4]], spread(-L / 4, L / 4, 3).map((z) => [m * 0.8, cy + r * 0.9 + 0.55, z]), cy + r * 0.8, 'Trim'); } k.tube([[0, y + 0.14, 0.3], [0, 0.72, 0.3]], 0.1, 'Mechanical', 'Body', 8); k.tube([[-hw * 0.7, 0.76, 0.3], [hw * 0.7, 0.76, 0.3]], 0.06, 'Mechanical', 'Body', 8); }
    for (const [s, id] of ENDS) bogie(k, id, s * (L / 2 - 1.6), d.wheelRadius, 1.8); buffers(k, L / 2);
  },
  flatcar(k) {
    const { d } = k, hw = d.width / 2, L = d.length - 1.1, y = d.height; frame(k, y - 0.06, d.width, L, 'Paint', 0.3); k.box([0, y - 0.03, 0], [d.width - 0.02, 0.06, L], 'Wood'); if (k.fine) for (let i = 1; i < 26; i++) k.box([0, y + 0.0015, lerp(-L / 2, L / 2, i / 26)], [d.width - 0.05, 0.003, 0.014], 'Trim');
    const n = Math.max(4, Math.round(L / 1.9)); if (k.lod.detail) for (const m of [1, -1]) { for (let i = 0; i < n; i++) { const z = lerp(L / 2 - 0.5, -L / 2 + 0.5, i / (n - 1)); k.box([m * (hw + 0.04), y - 0.18, z], [0.09, 0.22, 0.14], 'Trim'); if (d.cargo === 'logs' || d.cargo === 'none') k.box([m * (hw + 0.045), y + 0.52, z], [0.06, 1.25, 0.09], 'Mechanical', k.node('Stakes', 'Body', [0, y, 0], { part: 'stakes' })); } k.slab([m * (hw - 0.4), m * (hw - 0.3)], [y - 0.62, y - 0.3], [-L * 0.24, L * 0.24], 'Trim'); }
    for (const [s, id] of ENDS) { bogie(k, id, s * (L / 2 - 1.75), d.wheelRadius, 1.8); step(k, hw - 0.12, 0.62, s * (L / 2 - 0.35), 0.4); step(k, -hw + 0.12, 0.62, s * (L / 2 - 0.35), 0.4); } buffers(k, L / 2, 1.0); cargo(k, d.cargo, { w: d.width - (d.cargo === 'container' ? 0 : 0.3), L: L - 0.25, y, mid: 0, h: 0 });
  },
  handcar(k) {
    const { d } = k, L = d.length, y = d.wheelRadius * 2 + 0.16, hw = d.width / 2, H = d.height; for (const s of [1, -1]) { wheelset(k, s * L * 0.31, d.wheelRadius, 'Body', { spokes: k.fine ? 8 : 0 }); for (const m of [1, -1]) k.box([m * 0.58, d.wheelRadius + 0.02, s * L * 0.31], [0.1, 0.18, 0.16], 'Mechanical'); k.box([0, y - 0.09, s * (L / 2 - 0.1)], [d.width - 0.3, 0.1, 0.1], 'Paint'); }
    for (const m of [1, -1]) k.box([m * 0.58, y - 0.1, 0], [0.09, 0.13, L], 'Paint'); const n = k.fine ? 9 : 3; for (let i = 0; i < n; i++) k.box([0, y, lerp(-L / 2, L / 2, (i + 0.5) / n)], [d.width, 0.05, L / n - 0.012], 'Wood');
    for (const m of [1, -1]) { for (const s of [1, -1]) strut(k, [m * 0.2, y, s * 0.42], [m * 0.09, H - 0.32, 0], 0.055, 'Paint', 'Body'); } k.box([0, H - 0.3, 0], [0.3, 0.12, 0.14], 'Mechanical'); const beam = k.node('Pump', 'Body', [0, H - 0.26, 0], { hinge: { axis: [1, 0, 0], max: 0.3 }, part: 'pump' }); k.box([0, H - 0.22, 0], [0.07, 0.1, L * 0.76], 'Paint', beam); for (const s of [1, -1]) { k.tube([[-0.42, H - 0.2, s * L * 0.37], [0.42, H - 0.2, s * L * 0.37]], 0.022, 'Wood', beam, 8); } k.tube([[0.12, H - 0.24, 0.3], [0.12, d.wheelRadius + 0.05, L * 0.2]], 0.022, 'Mechanical', 'Body', 6);
    for (const s of [-1, 1]) place(k, 'Body', [0, y + 0.025, s * (L / 2 - 0.13)], { role: s < 0 ? 'driver' : 'crew', pose: 'stand', turn: s < 0 ? 0 : Math.PI }); k.hook = y - 0.1; void hw;
  },
  minecart(k) {
    const { d, M, claim } = k, L = d.length, w = d.width, R = d.wheelRadius, y = R * 2 + 0.1, H = d.height, T = 0.025; for (const s of [1, -1]) { wheelset(k, s * L * 0.22, R, 'Body'); k.box([0, y - 0.05, s * (L * 0.44)], [w * 0.5, 0.12, 0.1], 'Mechanical'); k.tube([[0, y - 0.05, s * L * 0.46], [0, y - 0.05, s * (L * 0.5 + 0.04)]], 0.05, 'Trim', 'Body', 8); } for (const m of [1, -1]) k.box([m * w * 0.23, y - 0.05, 0], [0.07, 0.1, L * 0.86], 'Trim');
    const half = (g) => [[w * 0.18 - g, y + g], [w * 0.36 - g, y + 0.1 + g * 0.6], [w / 2 - g, y + 0.36], [w / 2 - g, H]], P = (h, z, m) => h.map(([x, q]) => [x * m, q, z]), z = L * 0.46, tub = k.node('Tub', 'Body', [0, y + 0.1, 0], { hinge: { axis: [0, 0, 1], max: -0.8 }, part: 'dump' });
    const skin = (h, zz, sgn) => { const loop = (e) => [...P(h, e, 1).reverse(), ...P(h, e, -1)], A = loop(zz).map((p) => M.loose(p)), B = loop(-zz).map((p) => M.loose(p)), fs = []; for (let i = 0; i + 1 < A.length; i++) { const f = M.face([A[i], A[i + 1], B[i + 1], B[i]], 'Paint', {}), c = M.p[A[i]].map((v, a) => (v + M.p[A[i + 1]][a]) / 2), nn = M.areaNormal(f); if ((nn[0] * c[0] + nn[1] * (c[1] - H)) * sgn < 0) f.v.reverse(); fs.push(f); } for (const [loopIds, dir] of [[A, 1], [B, -1]]) { const f = M.face([...loopIds], 'Paint', {}); if (M.areaNormal(f)[2] * dir * sgn < 0) f.v.reverse(); fs.push(f); } claim(fs, tub); }; skin(half(0), z, 1); skin(half(T), z - T, -1);
    for (const m of [1, -1]) { k.box([m * (w / 2 - 0.005), H, 0], [0.055, 0.05, z * 2 + 0.05], 'Mechanical', tub); k.box([0, H, m * (z - 0.005)], [w, 0.05, 0.055], 'Mechanical', tub); if (k.lod.detail) for (const s of [-0.55, 0.55]) k.box([m * (w / 2 + 0.008), (y + 0.36 + H) / 2, s * z], [0.02, H - y - 0.36, 0.07], 'Mechanical', tub); }
    if (k.fine) for (const m of [1, -1]) for (const s of [-0.55, 0, 0.55]) for (const q of [0.1, 0.3]) k.box([m * (w / 2 + 0.014), H - q, s * z], [0.02, 0.025, 0.025], 'Trim', tub);
    cargo(k, d.cargo, { w: w - T * 2, L: (z - T) * 2, y: y + 0.36, mid: 0, h: H - y - 0.36 }, tub); k.hook = y - 0.05;
  },
};
