/**
 * Buses: the bodies of shell.js on four road wheels. y = 0 is the road, nose +Z, doors on the right.
 * The passengers stand on a deck above the axles; the skirt hangs down to `clearance`, with steps behind the doors.
 * To add one: a line in fleet.js and a function in SHAPES.
 */
import { Mesh, lerp, add } from './mesh.js';
import { plainDesign } from './presets.js';
import { finish } from './pack.js';
import { shell, row } from './shell.js';
import { tube, slab } from './parts.js';
import { lamp, spread } from './rail.js';

const SIDES = [[1, 'L'], [-1, 'R']];

export function buildBus(recipe, lod) {
  const d = plainDesign(recipe), M = new Mesh(), nodes = new Map([['Body', { name: 'Body', parent: null, pivot: [0, 0, 0] }]]);
  const node = (name, parent, pivot, more = {}) => { if (!nodes.has(name)) nodes.set(name, { name, parent, pivot, ...more }); return name; };
  const claim = (faces, part) => { for (const f of faces) if (f) f.part = part; return faces; };
  const k = { M, d, lod, nodes, node, claim, fine: lod.detail > 1, box: (c, s, mat, part = 'Body', o) => claim(M.box(c, s, mat, {}, o), part), slab: (x, y, z, mat, part = 'Body', o) => slab({ M, claim }, x, y, z, mat, part, o), tube: (pts, r, mat, part = 'Body', seg = 8, caps = true) => claim(tube({ M }, pts, r, mat, lod.detail > 1 ? seg : Math.max(4, Math.round(seg * 0.6)), caps), part) };
  const open = SHAPES[d.shape](k);
  return finish({ M, nodes, d, recipe, colors: { Paint: d.paint, Paint2: d.paint2 }, openEdges: open, vehicle: { on: 'road', drive: 'rear', wheelbase: +d.wheelbase.toFixed(3), mass: Math.round((d.length * 850) / 10) * 10 } });
}

/** Lorry wheel: a deep dish in front, a bulging hub behind; `twin` puts a second tyre beside it. */
function wheel(k, name, [x, y, z], R, W, twin) {
  const { M, lod, claim } = k, m = Math.sign(x), w = W / 2, r = R * 0.57, seg = [9, 13, 20][lod.detail], part = k.node(name, 'Body', [x, y, z], { part: 'wheel', wheel: { radius: R, width: twin ? W * 2 + 0.03 : W, side: m > 0 ? 'left' : 'right', axle: twin ? 1 : 0, steer: twin ? 0 : 0.6 } });
  const turn = (prof, mat, deg, out) => { const fs = M.lathe([x, y, z], prof.map(([q, rr]) => [q * m, rr]), seg, mat, {}, deg); if ((m < 0) !== !!out) fs.forEach((f) => { f.v.reverse(); f.n?.reverse(); }); claim(fs, part); };
  const tyre = (o) => (lod.detail ? [[w - 0.012, r], [w, R * 0.8], [w - 0.03, R], [-w + 0.03, R], [-w, R * 0.8], [-w + 0.012, r]] : [[w, r], [w - 0.02, R], [-w + 0.02, R], [-w, r]]).map(([q, rr]) => [q + o, rr]);
  turn(tyre(0), 'Rubber', 40, true); if (twin) turn(tyre(-W - 0.03), 'Rubber', 40, true);
  const dish = twin ? [[w - 0.012, r], [w - 0.03, r * 0.93], [w - 0.15, r * 0.84], [w - 0.15, r * 0.42], [w - 0.03, r * 0.36], [w - 0.02, 0]] : [[w - 0.012, r], [w - 0.03, r * 0.93], [w - 0.055, r * 0.86], [w - 0.015, r * 0.55], [w + 0.015, r * 0.42], [w + 0.05, r * 0.32], [w + 0.055, 0]];
  turn(lod.detail ? dish : [[w - 0.012, r], [w - 0.02, 0]], (q) => (q > (twin ? 2 : 3) ? 'Mechanical' : 'Rim'), 32);
  const back = twin ? -W * 1.5 - 0.03 : -w; k.tube([[x + m * (back + 0.02), y, z], [x + m * (back + 0.03), y, z]], r * 1.02, 'Underbody', part, seg);
  if (k.fine) for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2, rr = r * (twin ? 0.62 : 0.7), q = twin ? w - 0.15 : w - 0.035; k.box([x + m * (q + 0.01), y + Math.cos(a) * rr, z + Math.sin(a) * rr], [0.03, 0.03, 0.03], 'Mechanical', part); }
}

/** Figures on the blind: seven strokes, like the real ones in the dark. */
const STROKES = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg' };
function figures(k, text, [x, y, z], h, s, part) {
  const w = h * 0.5, t = h * 0.15, step = w + h * 0.24, at = { a: [0, h / 2 - t / 2, 1], g: [0, 0, 1], d: [0, -h / 2 + t / 2, 1], b: [1, h / 4, 0], c: [1, -h / 4, 0], f: [-1, h / 4, 0], e: [-1, -h / 4, 0] };
  [...text].forEach((c, i) => { const cx = x + s * (i - (text.length - 1) / 2) * step, one = c === '1' ? 0 : 1; for (const q of STROKES[c] ?? '') { const [u, v, flat] = at[q]; k.box([cx + s * u * one * (w / 2 - t / 2), y + v, z], flat ? [w, t, 0.006] : [t, h / 2, 0.006], 'Plate', part); } });
}

const SHAPES = {
  /** The square town bus of the seventies and eighties: two-leaf doors, high floor, engine under it. */
  city(k) {
    const { d, fine, lod } = k, hw = d.width / 2, L = d.length, H = d.height, R = d.wheelRadius, y0 = d.clearance, ra = R + 0.085, aw = ra + 0.07;
    const low = R + ra + 0.06, belt = Math.max(1.4, low + 0.22), top = Math.max(belt + 0.6, H - 0.5), cant = lerp(top, H, 0.42), nose = 0.2;
    const zF = L / 2 - Math.max(nose + 1.05 + aw, d.frontOverhang), zR = Math.max(zF - Math.max(d.wheelbase, aw * 2 + 2), -L / 2 + aw + 0.5);
    const prof = [[hw - 0.03, y0], [hw, low], [hw, belt], [hw - 0.035, top], [hw - 0.07, cant], [hw * 0.86, lerp(cant, H, 0.6)], [hw * 0.5, lerp(cant, H, 0.92)], [0, H]];
    // ---- bays, from the front: corner, door, wheel, windows, door, windows, wheel, door, corner
    const doors = (w) => row(2, w, { l: 'win', r: 'door' }).map((q, i) => ({ ...q, join: i === 1 })), arch = (z, xi) => ({ L: aw * 2, kind: 'win', arch: { z, y: R, r: ra, xi } });
    const a = L / 2 - nose - zF - aw, b = zF - zR - aw * 2, c = zR - aw + L / 2 - 0.12, dw = (room) => Math.min(1.24, room), post = Math.max(0.05, (a - dw(a - 0.1)) / 2), pane = b - dw(b * 0.5), n = Math.max(2, Math.min(Math.round(d.windows) - 4, Math.floor(pane / 0.42))), n1 = Math.ceil(n / 2), end = c > 1.75;
    const bays = [{ L: 0.14, s: 0.95 }, { L: post }, ...doors(a - 2 * post), { L: post }, arch(zF, hw - 0.66), ...row(n1, (pane * n1) / n, 'win'), ...doors(b - pane), ...row(n - n1, (pane * (n - n1)) / n, 'win'), arch(zR, hw - 0.78), ...(end ? [{ L: 0.08 }, ...doors(1.24), { L: c - 1.46, kind: 'win' }] : [{ L: Math.max(0.05, c - 0.14), kind: 'win' }]), { L: 0.14 }];
    bays[0].L = nose - 0.06; const z0 = L / 2 - 0.06, S = shell(k, { z0, prof, win: [2, 3], doorWin: [1, 3], bays, front: { cuts: [-1, -0.93, -0.5, 0, 0.5, 0.93, 1], win: [[1, 2], [3, 4]], rows: [1, 3], bow: 0.1, rake: (r) => [0.02, 0, 0.03, 0.1, 0.13, 0.22, 0.36, 0.42][r] }, rear: { s: 0.96, cuts: [-1, -0.72, 0, 0.72, 1], win: [[1, 2]], bow: 0.05, rake: (r) => [0.02, 0, 0.01, 0.04, 0.06, 0.13, 0.22, 0.26][r] }, mat: (r) => (r < 2 ? 'Paint' : 'Paint2'), lined: true, inside: 'Lining', frame: 0.05, hinged: 'pair' });
    const zs = S.zs, tail = zs.at(-1), D = Math.min(low - 0.12, y0 + 0.5); // the deck
    for (const [z, id, w, twin] of [[zF, 'F', 0.29, false], [zR, 'R', 0.27, true]]) for (const [m, s] of SIDES) wheel(k, `Wheel_${id}${s}`, [m * (hw - 0.07 - w / 2), R, z], R, w, twin);
    k.box([0, R, zF], [d.width - 1.2, 0.12, 0.14], 'Mechanical'); k.box([0, R, zR], [d.width - 1.3, 0.16, 0.2], 'Mechanical'); if (lod.detail) k.box([0, R + 0.02, zR], [0.42, 0.4, 0.44], 'Mechanical', 'Body', { chamfer: 0.1 });
    // ---- inside
    if (lod.open) inside(k, { S, bays, hw, D, y0, top, zF });
    // ---- nose
    const face = (x) => z0 + 0.1 * (1 - (x / hw) ** 2), sign = (s, z, y, w) => { const part = k.node(`Sign_${s > 0 ? 'F' : 'R'}`, 'Body', [0, y, z], { part: 'sign' }); k.box([0, y, z], [w, 0.24, 0.1], 'Trim', part, { chamfer: 0.015 }); if (fine) figures(k, line, [0, y, z + s * 0.053], 0.16, s, part); };
    const line = /^[0-9]{1,4}$/.test(d.number ?? '') ? d.number : String(117 + ((k.d.length * 100) % 7 | 0)), ys = lerp(top, cant, 0.5) + 0.02;
    sign(1, face(0) - 0.12, ys, 1.05); sign(-1, tail - 0.0, ys, 0.6);
    const yl = lerp(y0, low, 0.56); for (const [m, s] of SIDES) { lamp(k, [m * hw * 0.76, yl, face(hw * 0.76) + 0.01], 0.095, 1, `Headlight_${s}`); if (lod.detail) { k.box([m * hw * 0.76, yl - 0.18, face(hw * 0.76)], [0.2, 0.06, 0.04], 'LightIndicator', `Headlight_${s}`, { chamfer: 0.01 }); lamp(k, [m * hw * 0.57, yl, face(hw * 0.57) + 0.01], 0.095, 1, `Headlight_${s}`); } }
    k.box([0, yl, face(0) - 0.012], [hw * 0.82, 0.24, 0.06], 'Trim', 'Body', { chamfer: 0.02 }); if (fine) for (const q of [-0.07, 0, 0.07]) k.box([0, yl + q, face(0) + 0.02], [hw * 0.76, 0.022, 0.012], 'Chrome');
    const bumper = (z, s, part) => { k.node(part, 'Body', [0, 0, 0], { part: 'bumper' }); const y = y0 + 0.1, P = [-0.99, -0.95, -0.5, 0, 0.5, 0.95, 0.99].map((u, i) => ({ p: [u * hw * (s > 0 ? 0.985 : 0.99), y, z(u * hw) - s * (i === 0 || i === 6 ? 0.2 : i === 1 || i === 5 ? 0.02 : 0)], n: i === 0 ? [-1, 0, 0] : i === 6 ? [1, 0, 0] : [0, 0, s] })); k.claim(k.M.sweep(P, [[-0.02, -0.11], [0.05, -0.11], [0.065, -0.07], [0.065, 0.07], [0.05, 0.1], [-0.02, 0.1]], 'Trim', {}, 30), part); };
    bumper(face, 1, 'Bumper_Front'); bumper((x) => tail - 0.05 * (1 - (x / hw) ** 2), -1, 'Bumper_Rear');
    // ---- tail
    const zt = (x) => tail - 0.05 * (1 - (x / hw) ** 2);
    for (const [m, s] of SIDES) { const part = k.node(`Taillight_${s}`, 'Body', [m * hw * 0.84, 1, tail], { light: 'tail' }), x = m * hw * 0.83; [['LightTail', 0], ['LightIndicator', 0.15], ['LightTail', 0.3]].forEach(([mat, y]) => { if (lod.detail || !y) k.box([x, yl - 0.12 + y, zt(x) - 0.006], [0.17, lod.detail ? 0.13 : 0.4, 0.05], mat, part, { chamfer: 0.012 }); }); }
    if (lod.detail) { k.box([0, lerp(y0, low, 0.62), zt(0) - 0.004], [hw * 1.0, 0.34, 0.03], 'Trim'); if (fine) for (const q of spread(-0.15, 0.15, 5)) k.box([0, lerp(y0, low, 0.62) + q, zt(0) - 0.024], [hw * 0.96, 0.03, 0.02], 'Paint'); k.box([0, low + 0.1, zt(0) - 0.004], [0.5, 0.12, 0.014], 'Plate'); }
    if (fine) k.box([0, y0 + 0.1, face(0) + 0.07], [0.5, 0.12, 0.012], 'Plate', 'Bumper_Front');
    if (lod.detail) outside(k, { hw, H, low, belt, top, face, zs, y0, zR, aw, tail, bays, cells: S.cells });
    return S.open;
  },
};

/** Deck with steps at the doors, seats, poles, the driver's place. */
function inside(k, { S, bays, hw, D, y0, top, zF }) {
  const zs = S.zs, wi = hw - 0.08, f = y0 + 0.05, isDoor = (b) => b.kind?.r === 'door', seats = k.node('Seats', 'Body', [0, D, 0], { part: 'interior' }), run = [];
  bays.forEach((b, i) => { const door = isDoor(b), q = run.at(-1); if (q && q.door === door) q.z1 = zs[i + 1]; else run.push({ door, z0: zs[i], z1: zs[i + 1], i }); });
  run[0].z0 -= 0.05; run.at(-1).z1 += 0.05;
  for (const q of run) { k.slab([q.door ? -wi + 0.55 : -wi, wi], [f, D], [q.z1, q.z0], 'Plastic'); if (q.door) k.slab([-wi + 0.27, -wi + 0.55], [f, lerp(f, D, 0.5)], [q.z1, q.z0], 'Plastic'); }
  const seat = (x, z) => { k.slab([x - 0.2, x + 0.2], [D + 0.38, D + 0.44], [z - 0.2, z + 0.2], 'Seat', seats); k.slab([x - 0.2, x + 0.2], [D + 0.44, D + 0.86], [z - 0.24, z - 0.19], 'Seat', seats); k.slab([x - 0.04, x + 0.04], [D, D + 0.38], [z - 0.05, z + 0.05], 'Mechanical', seats); };
  const from = zF - 0.35, to = zs.at(-1) + 0.45, N = Math.max(2, Math.floor((from - to) / 0.78)); for (const z of spread(from, to, N)) for (const m of [1, -1]) if (m > 0 || !run.some((q) => q.door && z < q.z0 + 0.3 && z > q.z1 - 0.3)) { seat(m * (hw - 0.33), z); }
  if (k.fine) { for (const q of run) if (q.door) for (const z of [q.z0 + 0.04, q.z1 - 0.04]) k.tube([[-wi + 0.6, D, z], [-wi + 0.6, top + 0.12, z]], 0.018, 'Chrome', seats, 5, false); for (const m of [1, -1]) k.tube([[m * 0.42, top + 0.06, zF - 0.1], [m * 0.42, top + 0.06, zs.at(-1) + 0.3]], 0.016, 'Chrome', seats, 5); }
  // driver: on the left, a half wall behind
  const zd = zs[0] - 0.24, x = hw * 0.5, st = k.node('Seat_Driver', 'Body', [x, D, zd - 0.72], { part: 'seat' }), desk = k.node('Desk', 'Body', [0, D, zd], { part: 'interior' });
  k.box([hw * 0.12, D + 0.3, zd + 0.06], [hw * 1.55, 0.6, 0.26], 'Plastic', desk, { chamfer: 0.04 }); k.box([x, D + 0.42, zd - 0.72], [0.46, 0.1, 0.44], 'Plastic', st, { chamfer: 0.03 }); k.box([x, D + 0.78, zd - 0.94], [0.44, 0.62, 0.08], 'Plastic', st, { chamfer: 0.03 }); k.box([x, D + 0.19, zd - 0.72], [0.2, 0.38, 0.2], 'Mechanical', st); k.slab([0.12, wi], [D, D + 0.95], [zd - 1.12, zd - 1.08], 'Plastic', desk);
  const sw = k.node('SteeringWheel', 'Body', [x, D + 0.72, zd - 0.26], { part: 'steering' }), ring = Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * Math.PI * 2; return add([x, D + 0.72, zd - 0.26], [Math.cos(a) * 0.23, Math.sin(a) * 0.1, Math.sin(a) * 0.21]); }); k.tube(ring, 0.016, 'Trim', sw, 5, false); k.box([x, D + 0.72, zd - 0.26], [0.42, 0.02, 0.05], 'Trim', sw); k.tube([[x, D + 0.72, zd - 0.26], [x, D + 0.45, zd - 0.06]], 0.025, 'Trim', desk, 6);
}

/** Mirrors on arms, wipers, hatches, sliding vents in the windows, a strip along the flank, the engine's grille. */
function outside(k, { hw, H, belt, low, top, face, zs, zR, aw, tail, y0, bays, cells }) {
  for (const [m, s] of SIDES) {
    const part = k.node(`Mirror_${s}`, 'Body', [m * hw * 0.93, top, face(hw)], { part: 'mirror' }), a = [m * hw * 0.93, top + 0.02, face(hw * 0.93) - 0.1], b = [m * (hw + 0.17), top - 0.02, a[2] + 0.24], c = [b[0], top - 0.12, b[2]];
    k.tube([a, b, c], 0.014, 'Trim', part, 5); k.box([b[0], top - 0.32, b[2]], [0.2, 0.4, 0.07], 'Trim', part, { chamfer: 0.025 }); k.box([b[0], top - 0.32, b[2] - 0.037], [0.17, 0.35, 0.004], 'Chrome', part);
    const way = [], solid = (b) => m > 0 || b.kind?.r !== 'door'; bays.forEach((b, i) => { if (i && i < bays.length - 1 && solid(b)) (i > 1 && solid(bays[i - 1]) ? way.at(-1) : (way[way.length] = [zs[i]]))[1] = zs[i + 1]; });
    for (const [z1, z2] of way) if (z1 - z2 > 0.3) k.box([m * (hw + 0.004), low + 0.06, (z1 + z2) / 2], [0.022, 0.05, z1 - z2 - 0.04], 'Trim');
    if (k.fine) for (const c of cells) if (c.m === m && c.kind === 'win') { const z = c.glass.flatMap((f) => f.v.map((v) => k.M.p[v][2])), y = top - 0.05 - (top - belt) * 0.24, a = Math.min(...z), b = Math.max(...z); if (b - a > 0.45) k.box([m * (hw - 0.05), y, (a + b) / 2], [0.05, 0.028, b - a + 0.02], 'Trim'); }
    if (k.fine) { const q = m * hw * 0.42; k.tube([[q - 0.32 * m, low + 0.02, face(q) + 0.012], [q + 0.1 * m, low + 0.42, face(q) - 0.004]], 0.012, 'Trim', 'Body', 4); }
  }
  const ze = Math.max(tail + 0.75, zR - aw - 0.7), we = Math.min(1.0, (zR - aw - tail) * 0.6); if (we > 0.4) { k.box([hw, lerp(y0, low, 0.5), ze], [0.03, 0.34, we], 'Trim'); if (k.fine) for (const q of spread(-0.15, 0.15, 5)) k.box([hw + 0.016, lerp(y0, low, 0.5) + q, ze], [0.022, 0.03, we - 0.05], 'Paint'); }
  for (const z of spread(zs[0] - 0.8, tail + 0.8, 3)) k.box([0, H + 0.01, z], [0.72, 0.09, 0.72], 'Paint2', 'Body', { chamfer: 0.03 });
  k.tube([[-hw * 0.5, y0 + 0.03, tail + 0.4], [-hw * 0.5, y0 + 0.03, tail - 0.04]], 0.05, 'Mechanical', 'Body', 8);
}
