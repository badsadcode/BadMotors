/**
 * Truck tractors: what stands on the frame behind the cab instead of a load. Sleeper, coupling plate, fenders, air lines, and, if asked for, a whole trailer.
 * Part of the truck bodies of extras.js (`load: 'fifth'`), so stacks, tanks and the rest of a truck's options work here too.
 */
import { lerp } from './mesh.js';
import { SIDES, Y, beam, plate } from './rig.js';
import { tools } from './bodies.js'; import { onto } from './bus.js';
import { semi, coupleHeight } from './trailers.js';

export const sleeperLength = (d) => (d.load === 'fifth' && d.sleeper > 0.3 ? d.sleeper : 0);
/** The box behind the cab where the driver sleeps, as wide as the cab and a little higher. */
function sleeper(k, front) {
  const { d, lod, fine } = k, L = sleeperLength(d); if (!L) return; const hw = d.width / 2 - 0.02, y0 = d.clearance + 0.42, H = d.height + (d.tallSleeper ?? 0.12), z1 = front + 0.04, z0 = z1 - L, zm = (z0 + z1) / 2, part = k.node('Sleeper', 'Body', [0, y0, zm], { part: 'sleeper' });
  const slope = Math.min(L * 0.5, (d.tallSleeper ?? 0) * 0.55), top = Math.min(H, d.height - 0.02), out = [[z1, y0], [z1, top], [z1 - slope - 0.06, H], [z0 + 0.06, H], [z0, H - 0.08], [z0, y0]], in1 = out.map(([z, y]) => [lerp(z, zm, 0.02), Math.min(y, H - 0.05)]);
  plate(k, out, [-hw + 0.07, hw - 0.07], 'Paint', part); for (const m of [1, -1]) plate(k, in1.map(([z, y]) => [z, Math.min(y, H - 0.06)]), [m * (hw - 0.08), m * hw], 'Paint', part);
  if (!lod.detail) return; for (const m of [1, -1]) { const x = m * (hw + 0.004); k.box([x, lerp(d.cowlY, d.height, 0.42), zm - 0.05], [0.02, 0.36, Math.min(0.62, L * 0.5)], d.trim, part); k.box([x + m * 0.004, lerp(d.cowlY, d.height, 0.42), zm - 0.05], [0.02, 0.3, Math.min(0.62, L * 0.5) - 0.06], 'GlassDark', part); if (fine) { k.box([x, y0 + 0.3, zm], [0.02, 0.44, L * 0.74], 'Paint', part); k.box([x + m * 0.01, y0 + 0.44, zm + L * 0.28], [0.02, 0.03, 0.1], 'Chrome', part); k.box([x, y0 + 0.02, zm], [0.03, 0.07, L * 0.98], d.trim, part); } }
}
/** Chrome and lamps for a tractor with a face to show: air cleaners beside the cowl, horns and five amber lamps on the roof. */
export function dress(k0, box) {
  const k = tools(k0, box, k0.lod.detail > 1), { d, S, X, Z, lod, fine } = k; if (!lod.detail || !d.dress) return; const y = d.height;
  if (d.dress === 'chrome') for (const [m, s] of SIDES) { const p = S.bandAt(X.doorF - 0.9, 5, m).p, x = p[0] + m * 0.13, q = k.node(`AirCleaner_${s}`, 'Body', [x, p[1], p[2]], { part: 'air cleaner' }); const can = fine ? [[-0.5, 0.1], [-0.44, 0.17], [0.2, 0.17], [0.3, 0.07], [0.34, 0.07], [0.44, 0.12], [0.47, 0.09]] : [[-0.46, 0.15], [0.22, 0.16], [0.32, 0.07], [0.46, 0.11]]; k.tube(can.map(([o]) => [x, p[1] + o, p[2]]), can.map(([, r]) => r), 'Chrome', q, 10); k.box([x - m * 0.12, p[1] - 0.1, p[2]], [0.12, 0.05, 0.05], 'Trim', q); }
  const zr = Z.RF - 0.16, lamps = k.node('RoofLamps', 'Body', [0, y, zr], { part: 'light' }); for (const u of [-0.8, -0.3, 0, 0.3, 0.8]) { const x = u * S.roofX(zr); k.box([x, S.roofY(zr) + 0.005 - Math.abs(u) ** 3 * 0.03, zr], [0.09, 0.06, 0.12], 'LightIndicator', lamps); }
  if (d.dress === 'chrome' && fine) for (const m of [1, -1]) { const x = m * 0.42 * S.roofX(zr), h = S.roofY(zr) + 0.07; k.tube([[x, h, zr - 0.62], [x, h, zr - 0.15], [x, h, zr + 0.03]], [0.03, 0.035, 0.08], 'Chrome', lamps, 8); k.box([x, h - 0.05, zr - 0.35], [0.04, 0.07, 0.06], 'Trim', lamps); }
}

export function fifthWheel(k0, box, { w, front, back, railY, fine: f }) {
  const k = tools(k0, box, f), { d, Z, lod, fine } = k, R = d.wheelRadius, two = d.axles > 1, first = two ? k0.middle : Z.R, y = coupleHeight(R), zk = two ? lerp(first, Z.R, 0.42) : Z.R + 0.28, x = w / 2 - 0.08 - d.tyreWidth / 2, wide = d.twin ? 2 * d.tyreWidth + 0.03 : d.tyreWidth, xm = d.twin ? x - (d.tyreWidth + 0.03) / 2 : x;
  sleeper(k, k0.cabBack);
  // deck plate, coupling with its slot towards the back
  const deck = railY + 0.11, z1 = front + 0.1, z0 = first + R + 0.12; if (z1 - z0 > 0.25 && lod.detail) k.slab([-0.55, 0.55], [deck, deck + 0.02], [z0, z1], 'Rim');
  const part = k.node('FifthWheel', 'Body', [0, y, zk], { part: 'coupling', couple: 'fifth wheel' }); for (const m of [1, -1]) { k.box([m * 0.4, (railY + y) / 2, zk], [0.1, y - railY - 0.04, 0.34], 'Mechanical', part); }
  const alone = !d.trailer || d.trailer === 'none'; k.slab([-0.44, 0.44], [y - 0.07, y - 0.006], [zk - 0.12, zk + 0.42], 'Mechanical', part, alone && lod.detail ? { chamfer: 0.02 } : {}); if (alone) for (const m of [1, -1]) plate(k, [[m * 0.05, zk - 0.1], [m * 0.44, zk - 0.1], [m * 0.42, zk - 0.34], [m * 0.2, zk - 0.5], [m * 0.13, zk - 0.46]], [y - 0.07, y - 0.008], 'Mechanical', part, true);
  // quarter fenders or full ones
  if (lod.detail) for (const [m, s] of SIDES) for (const [i, z] of (two ? [first, Z.R] : [Z.R]).entries()) { const Q = Math.min(R + 0.05, y - 0.05 - R), a = d.quarter ? (i ? [0.5, 0.95, 1.4, 1.75] : two ? [1.4, 1.8, 2.25, 2.7] : [0.35, 0.95, 1.57, 2.2, 2.8]).map((q) => Math.PI - q) : [0.3, 0.8, 1.3, 1.84, 2.34, 2.84]; beam(k, a.map((q) => ({ t: [z + Math.cos(q) * (Q + 0.02), R + Math.sin(q) * (Q + 0.02)], b: [z + Math.cos(q) * Q, R + Math.sin(q) * Q], w: wide / 2 + 0.03 })), d.quarter ? 'Chrome' : 'Plastic', k.node(`Mudguard_${s}`, 'Body', [0, 0, 0], { part: 'fender' }), m * xm); }
  // air lines, coiled on a stand while nothing is hitched up
  if (fine) { const zs = front - 0.02, top = deck + 0.95, slack = d.trailer && d.trailer !== 'none' ? zk + 1.06 : null; k.box([0, (deck + top) / 2, zs], [0.06, top - deck, 0.06], 'Trim'); k.box([0, top, zs], [0.4, 0.05, 0.06], 'Trim'); for (const [q, mat] of [[-0.12, 'LightTail'], [0, 'Trim'], [0.12, 'LightIndicator']]) k.tube(slack ? [[q, top, zs], [q, top - 0.22, lerp(zs, slack, 0.3)], [q, top - 0.22, lerp(zs, slack, 0.7)], [q, top - 0.05, slack]] : [[q, top, zs - 0.02], [q, top - 0.35, zs - 0.13], [q, top - 0.62, zs - 0.08], [q, top - 0.35, zs - 0.03], [q, top - 0.1, zs - 0.06]], 0.013, mat, 'Body', 4); }
  if (d.trailer && d.trailer !== 'none') hitchUp(k0, k, y, zk);
  k.box([0, railY + 0.03, back + 0.05], [w - 0.1, 0.07, 0.05], 'Trim'); // carries the lamps
  return { y: railY + 0.03 };
}

const MAX = 1.1;
/** A trailer on the coupling, all of it on the node `Trailer`, which turns about the kingpin. The tractor's second colour is the trailer's first. */
function hitchUp(k0, k, y, zk) {
  const { d } = k, swap = { Paint: 'Paint2', Paint2: 'Paint' }, us = !!d.us, kind = d.trailer, had = new Set(k0.M.f); k.node('Trailer', 'Body', [0, y, zk], { part: 'trailer', bend: { axis: Y, share: 1, max: MAX } });
  const t = { ...onto(k, 'Trailer'), lod: k0.lod }; semi(t, { kind, L: d.trailerL, W: 2.55, H: us ? 4.05 : 3.98, R: Math.min(d.wheelRadius, 0.51), y, zk, us, cargo: kind === 'flat' ? 'container' : kind === 'dump' ? 'gravel' : 'none', rig: true });
  for (const f of k0.M.f) if (!had.has(f)) f.mat = swap[f.mat] ?? f.mat;
}
