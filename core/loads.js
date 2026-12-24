/**
 * Working gear for trucks: tipping body, concrete drum, crane, and the bolt-ons between the cab and the wheels.
 * extras.js (cargoBed) calls these with its own `box` helper and `at` = { w, y, h, L, mid, front, back, fine, railY }.
 */
import { space } from './holds.js';
import { lerp } from './mesh.js';
import { tube, strut, cargo } from './parts.js';
import { middleAxle } from './extras.js';

/** Steel tub that tips backwards; its gate hangs from the top edge and stays upright while the tub goes up. */
export function dumpBody(k, box, { w, y, h, L, mid, front, back, fine }) {
  const { d, node } = k, T = 0.05, y0 = y + 0.04, H = Math.max(0.7, h * 1.75), UP = 0.85, lid = Math.max(y0 + H + 0.05, d.height + 0.14);
  const tub = node('Dump', 'Body', [0, y - 0.04, back + 0.35], { hinge: { axis: [1, 0, 0], max: -UP }, part: 'dump' }), gate = node('Trunk', tub, [0, y0 + H - 0.03, back + T / 2], { hinge: { axis: [1, 0, 0], max: UP }, part: 'trunk' });
  box([0, y0, mid], [w, 0.08, L], 'Paint2', tub); for (const m of [1, -1]) box([m * 0.4, y - 0.06, mid], [0.1, 0.1, L - 0.1], 'Paint2', tub);
  for (const m of [1, -1]) {
    box([m * (w / 2 - T / 2), y0 + H / 2, mid], [T, H, L], 'Paint2', tub); box([m * (w / 2 - 0.02), y0 + H, mid], [0.12, 0.09, L + 0.01], 'Paint2', tub);
    if (fine) { const n = Math.max(3, Math.round(L / 0.62)); for (let i = 0; i <= n; i++) box([m * (w / 2 + 0.025), y0 + H / 2 - 0.02, lerp(front - 0.05, back + 0.05, i / n)], [0.06, H - 0.04, 0.09], 'Paint2', tub, { taper: 0.8 }); }
  }
  box([0, (y0 + lid) / 2, front - T / 2], [w - T * 2, lid - y0, T], 'Paint2', tub); // tall front wall, and a roof over the cab
  box([0, lid + 0.02, front + 0.34], [w * 0.96, 0.05, 0.86], 'Paint2', tub); if (fine) for (const x of [-0.42, -0.14, 0.14, 0.42]) box([x * w, lid + 0.06, front + 0.34], [0.07, 0.05, 0.84], 'Paint2', tub);
  for (const m of [1, -1]) box([m * w * 0.44, lerp(y0 + H, lid, 0.5), front - 0.12], [0.06, Math.max(0.05, lid - y0 - H), 0.2], 'Paint2', tub);
  box([0, y0 + H / 2, back + T / 2], [w - T * 2 - 0.02, H - 0.05, T], 'Paint2', gate); if (fine) { for (const x of [-0.3, 0, 0.3]) box([x * w, y0 + H / 2, back - 0.02], [0.09, H - 0.1, 0.05], 'Paint2', gate); box([0, y0 + H * 0.5, back - 0.022], [w - 0.2, 0.09, 0.05], 'Paint2', gate); }
  k.claim(tube(k, [[0, y - 0.25, front - 0.35], [0, y + 0.0, front - 0.35]], 0.12, 'Mechanical', 8), 'Body'); // the ram
  cargo(k, d.cargo, { w: w - T * 2 - 0.01, L: L - T * 2 - 0.02, y: y0 + 0.04, mid, h: H }, tub);
}

/** Concrete drum on its stands, with a hopper on top and a chute behind. */
export function mixerDrum(k, box, { w, y, L, front, back, fine }) {
  const { node, claim, lod } = k, R = Math.min(w * 0.47, L * 0.27), seg = lod.detail > 1 ? 16 : lod.detail ? 10 : 7, zf = front - 0.42, zb = back + 0.62, len = zf - zb, cy = y + R + 0.1, tilt = 0.17;
  const at = (t) => [0, cy + (t - 0.45) * len * tilt, lerp(zf, zb, t)], store = space(k, 'Body', { w: R * 2, y: cy - R, h: R * 2, z0: zb, z1: zf }, { kind: 'tank', exact: true, open: false, fill: 0.55 }), drum = node('Drum', 'Body', at(0.5), { spin: { axis: [0, tilt, -1].map((x) => x / Math.hypot(1, tilt)) }, part: 'drum' });
  const prof = [[0, 0.46], [0.04, 0.6], [0.24, 0.95], [0.4, 1], [0.58, 0.95], [0.94, 0.5], [1, 0.44]], fs = claim(tube(k, prof.map(([t]) => at(t)), prof.map(([, r]) => r * R), 'Paint2', seg), drum);
  for (const f of fs) if (fs.indexOf(f) >= seg * 2 && fs.indexOf(f) < seg * 4) f.mat = 'Paint';
  if (lod.detail) claim(tube(k, [at(0.865), at(0.895)], R * 0.72, 'Mechanical', seg), drum);
  claim(tube(k, [at(-0.03), at(0.02)], R * 0.3, 'Mechanical', 8), 'Body');
  for (const m of [1, -1]) { // stands: a post at the front, a frame at the back
    strut(k, [m * 0.36, y - 0.1, zf + 0.12], [m * 0.2, at(0)[1] + 0.05, zf + 0.12], 0.09, 'Trim', 'Body'); const top = at(0.9);
    strut(k, [m * 0.5, y - 0.1, top[2] - 0.05], [m * R * 0.55, top[1] - R * 0.52, top[2]], 0.1, 'Trim', 'Body'); strut(k, [m * 0.62, y - 0.1, back + 0.12], [m * 0.42, at(1)[1] + R * 0.55, back + 0.32], 0.07, 'Trim', 'Body');
    box([m * (w / 2 - 0.12), y - 0.05, (front + back) / 2], [0.26, 0.04, L * 0.9], 'Trim', 'Body');
  }
  const e = at(1), hop = node('Hopper', 'Body', e, { part: 'hopper' }); box([0, e[1] + R * 0.62, back + 0.42], [0.86, 0.42, 0.7], 'Paint2', hop, { chamfer: 0.08 }); box([0, e[1] + R * 0.62 + 0.215, back + 0.42], [0.68, 0.01, 0.52], 'Trim', hop);
  const ch = node('Chute', 'Body', [0, e[1] - 0.1, back + 0.2], { hinge: { axis: [0, 1, 0], max: 0.9 }, part: 'chute' }), a = [0, e[1] - 0.12, back + 0.3], b = [0, y - 0.12, back - 0.5];
  strut(k, a, b, [0.4, 0.04], 'Mechanical', ch); for (const m of [1, -1]) strut(k, [m * 0.2, a[1] + 0.06, a[2]], [m * 0.2, b[1] + 0.06, b[2]], [0.03, 0.16], 'Mechanical', ch);
  if (fine) { claim(tube(k, [[-0.55, y + 0.42, front - 0.18], [0.55, y + 0.42, front - 0.18]], 0.17, 'Rim', 12), 'Body'); for (let i = 0; i < 6; i++) box([w * 0.36, y + 0.25 + i * 0.27, back + 0.12 + i * 0.03], [0.34, 0.03, 0.03], 'Trim', 'Body'); for (const x of [-0.16, 0.16]) strut(k, [w * 0.36 + x, y - 0.05, back + 0.09], [w * 0.36 + x, y + 1.75, back + 0.27], 0.035, 'Trim', 'Body'); }
}

/** Turntable, driver's box and a telescopic boom that rests over the cab. */
export function crane(k, box, { w, y, L, mid, front, back, fine }) {
  const { d, node, claim, lod } = k, zc = back + L * 0.36, y1 = y + 0.2, rest = Math.max(d.height + 0.34, y1 + 1.1), tip = d.length / 2 + 0.25;
  box([0, y - 0.03, mid], [w, 0.12, L], 'Paint', 'Body', { chamfer: 0.03 }); if (fine) box([0, y + 0.034, mid], [w - 0.16, 0.012, L - 0.12], 'Mechanical', 'Body');
  claim(tube(k, [[0, y, zc], [0, y1 + 0.02, zc]], 0.62, 'Trim', lod.detail > 1 ? 16 : 8), 'Body');
  const top = node('Crane', 'Body', [0, y1, zc], { spin: { axis: [0, 1, 0] }, part: 'crane' }), pivot = [0, rest - 0.02, zc - 0.75], boom = node('Boom', top, pivot, { hinge: { axis: [1, 0, 0], max: -0.95 }, part: 'boom' });
  box([0, y1 + 0.1, zc - 0.2], [1.5, 0.18, 1.9], 'Paint2', top, { chamfer: 0.04 }); box([0, y1 + 0.45, zc - 1.1], [1.6, 0.62, 0.42], 'Paint', top, { chamfer: 0.08 }); // counterweight
  for (const m of [1, -1]) k.claim(k.M.solid([[[0.29, y1 + 0.1, zc + 0.35], [0.29, y1 + 0.1, zc - 0.95], [0.29, rest + 0.12, zc - 0.92], [0.29, rest + 0.12, zc - 0.6]], [[0.35, y1 + 0.1, zc + 0.35], [0.35, y1 + 0.1, zc - 0.95], [0.35, rest + 0.12, zc - 0.92], [0.35, rest + 0.12, zc - 0.6]]].flatMap((q, i, A) => (i ? [q] : [q, ...[0, 1, 2, 3].map((j) => [A[0][j], A[0][(j + 1) % 4], A[1][(j + 1) % 4], A[1][j]])])).map((q) => q.map(([x, a, b]) => [x * m, a, b])), 'Paint2', {}), top);
  const cx = -0.76, ch = 1.25; box([cx, y1 + 0.19 + ch / 2, zc + 0.12], [0.72, ch, 1.15], 'Paint2', top, { chamfer: 0.05 }); // the operator's cab: glass in shallow panes
  if (lod.detail) { box([cx, y1 + 0.19 + ch * 0.62, zc + 0.695], [0.58, ch * 0.56, 0.012], 'GlassDark', top); for (const m of [1, -1]) box([cx + m * 0.36, y1 + 0.19 + ch * 0.64, zc + 0.16], [0.012, ch * 0.5, 0.8], 'GlassDark', top); }
  const stages = lod.detail ? 3 : 1; for (let i = stages - 1; i >= 0; i--) { const s = 0.44 - i * 0.07, z0 = pivot[2] - 0.15 + i * 0.4, z1 = tip - 0.5 + i * 0.22; box([0, rest + 0.02, (z0 + z1) / 2], [s, s * 1.12, z1 - z0], 'Paint', boom, { chamfer: 0.05 }); if (fine) box([0, rest + 0.02, z1 - 0.04], [s + 0.03, s * 1.12 + 0.03, 0.09], 'Trim', boom); }
  box([0, rest - 0.06, tip + 0.06], [0.2, 0.42, 0.24], 'Trim', boom, { chamfer: 0.04 });
  claim(tube(k, [[0, y1 + 0.3, zc + 0.5], [0, rest - 0.2, zc + 1.2]], [0.11, 0.08], 'Mechanical', 8), top);
  const hook = node('Hook', boom, [0, rest - 0.2, tip + 0.1], { part: 'hook' }); claim(tube(k, [[0, rest - 0.2, tip + 0.1], [0, rest - 0.42, tip + 0.1]], 0.012, 'Trim', 4), hook); box([0, rest - 0.5, tip + 0.1], [0.1, 0.2, 0.2], 'LightIndicator', hook, { chamfer: 0.03 }); claim(tube(k, [[0, rest - 0.6, tip + 0.1], [0, rest - 0.7, tip + 0.1], [0, rest - 0.77, tip + 0.06], [0, rest - 0.75, tip - 0.02], [0, rest - 0.69, tip - 0.03]], 0.024, 'Trim', 5), hook);
  for (const z of [front - 0.25, back + 0.22]) for (const m of [1, -1]) { box([m * (w / 2 - 0.1), y - 0.18, z], [0.26, 0.2, 0.26], 'Paint2'); claim(tube(k, [[m * (w / 2 - 0.06), y - 0.2, z], [m * (w / 2 - 0.06), y - 0.62, z]], 0.06, 'Mechanical', 8), 'Body'); box([m * (w / 2 - 0.06), y - 0.65, z], [0.3, 0.05, 0.3], 'Trim'); }
}

/** Fuel tanks and lockers in the free stretch between the cab and the first rear wheel. */
export function underBed(k, { w, front, railY, fine, y }) {
  const { d, Z, claim, node, M } = k, first = d.axles > 1 ? middleAxle(d, Z) : Z.R, z1 = Math.min(front + 0.3, Z.F - d.wheelRadius - 0.62), z0 = first + d.wheelRadius + 0.12, room = z1 - z0; if (room < 0.4) return;
  const L = Math.min(room, 1.35), z = z1 - L / 2, r = Math.min(0.31, (y - 0.12 - d.clearance * 0.75) / 2), cy = y - 0.13 - r, x = w / 2 - r - 0.07;
  const sides = { none: [], box: [1], round: [1], twin: [1, -1] }[d.fuel] ?? [];
  for (const m of sides) {
    const part = node(m > 0 ? 'FuelTank_L' : 'FuelTank_R', 'Body', [m * x, cy, z], { part: 'fuel tank' });
    if (d.fuel === 'box') claim(M.box([m * x, cy, z], [r * 1.9, r * 1.9, L], 'Trim', {}, { chamfer: 0.06 }), part);
    else claim(tube(k, [[m * x, cy, z - L / 2], [m * x, cy, z - L / 2 + 0.05], [m * x, cy, z + L / 2 - 0.05], [m * x, cy, z + L / 2]], [r * 0.8, r, r, r * 0.8], 'Chrome', fine ? (d.trailer && d.trailer !== 'none' ? 11 : 16) : 8), part);
    if (fine) { for (const t of [-0.28, 0.28]) claim(d.fuel === 'box' ? M.box([m * x, cy, z + t * L], [r * 1.9 + 0.02, r * 1.9 + 0.02, 0.05], 'Mechanical', {}, { chamfer: 0.06 }) : tube(k, [[m * x, cy, z + t * L - 0.025], [m * x, cy, z + t * L + 0.025]], r + 0.012, 'Trim', d.trailer && d.trailer !== 'none' ? 11 : 16), part); claim(tube(k, [[m * (x + r * 0.45), cy + r * 0.7, z + L * 0.4], [m * (x + r * 0.62), cy + r * 1.02, z + L * 0.4]], 0.05, 'Trim', 8), part); }
  }
  const boxes = { none: [], one: [-1], both: [1, -1] }[d.locker] ?? [];
  for (const m of boxes) if (!sides.includes(m)) { const part = node(m > 0 ? 'Locker_L' : 'Locker_R', 'Body', [m * (w / 2 - 0.05), cy + r, z], { hinge: { axis: [0, 0, 1], max: m * 1.4 }, part: 'locker' }), W = r * 1.8; claim(M.box([m * (w / 2 - 0.08 - W / 2), cy, z], [W, r * 1.8, L * 0.92], 'Paint', {}, { chamfer: 0.02 }), 'Body'); claim(M.box([m * (w / 2 - 0.07), cy, z], [0.025, r * 1.7, L * 0.88], 'Paint', {}), part); if (fine) claim(M.box([m * (w / 2 - 0.052), cy - r * 0.55, z], [0.02, 0.035, 0.18], 'Chrome', {}), part); }
}

/** Exhaust stacks, a spare wheel, jerrycans: whatever stands in the gap behind the cab. */
export function behindCab(k, { front, fine, y }) {
  if (!k.lod.detail) return; // too small to see from that far
  const { M, d, claim, node, wheel } = k, z = front + 0.17, x = d.width / 2 - 0.13;
  if (d.stack !== 'none') for (const m of d.stack === 'twin' ? [1, -1] : [-1]) {
    const part = node(m > 0 ? 'Stack_L' : 'Stack_R', 'Body', [m * x, y - 0.1, z], { part: 'exhaust' }), top = d.height + 0.42, g = Math.min(y + 0.35, top - 1.2);
    claim(tube(k, [[m * x, y - 0.25, z], [m * x, top - 0.12, z], [m * x, top - 0.03, z - 0.03], [m * x, top + 0.02, z - 0.13]], 0.055, 'Chrome', fine ? 10 : 6), part); claim(tube(k, [[m * x, g, z], [m * x, g + 0.95, z]], 0.095, 'Rim', fine ? 10 : 6), part);
    if (fine && !(d.trailer && d.trailer !== 'none')) for (let i = 0; i < 5; i++) claim(M.box([m * (x + 0.088), g + 0.16 + i * 0.155, z], [0.022, 0.09, 0.05], 'Trim', {}), part);
  }
  if (d.gear === 'spare' || d.gear === 'both') {
    const at = [d.stack === 'twin' ? 0 : 0.15, y + d.wheelRadius + 0.02, z], part = node('Spare', 'Body', at, { part: 'spare' }), n = M.f.length; wheel([0, 0, 0], 1, part); const s = Math.min(1, 0.27 / d.tyreWidth), turn = ([a, b, c]) => [c, b, -a], seen = new Set();
    for (const f of M.f.slice(n)) { if (f.n) f.n = f.n.map(turn); for (const v of f.v) if (!seen.has(v)) { seen.add(v); const p = turn(M.p[v]); M.p[v] = [p[0] + at[0], p[1] + at[1], p[2] * s + at[2]]; } }
    claim(M.box([at[0], y - 0.05, z], [0.5, 0.08, 0.3], 'Trim', {}), 'Body');
  }
  if (d.gear === 'cans' || d.gear === 'both') { const part = node('Jerrycans', 'Body', [x - 0.28, y, z], { part: 'cans' }), n = d.gear === 'both' ? 1 : 3; claim(M.box([x - 0.12 - n * 0.1, y - 0.03, z], [n * 0.2 + 0.05, 0.05, 0.3], 'Trim', {}), 'Body'); for (let i = 0; i < n; i++) { const cx = x - 0.22 - i * 0.2; claim(M.box([cx, y + 0.225, z], [0.165, 0.42, 0.3], 'Paint', {}, { chamfer: 0.03 }), part); if (fine) { claim(M.box([cx, y + 0.455, z - 0.03], [0.03, 0.04, 0.17], 'Trim', {}), part); claim(M.box([cx, y + 0.45, z + 0.11], [0.05, 0.05, 0.05], 'Trim', {}), part); } } }
}
