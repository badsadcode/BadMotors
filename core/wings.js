/** What aircraft share: panels with flaps in them, propellers, jet pods, legs that fold away, rotors. Used by air.js, jets.js, props.js and gunship.js. */
import { add, mul, lerp } from './mesh.js';
import { SIDES, tyre } from './rig.js';
import { foil, flap, along } from './hull.js';

export const TOP = { tag: { chart: 'top' } };
/** One flight in eight beats: flaps, wheels up, roll, climb and dive, wheels down. */
export const FLAP = [0, -0.6, -0.6, 0, 0, 0, 0, 0], ROLL = [0, 0, 0, 0, 1, -1, 0, 0], PITCH = [0, 0, 0, 0, 0, 0, 1, -1], GEAR = [0, 0, 1, 1, 1, 1, 1, 0];
export const times = (list, f) => list.map((v) => +(v * f).toFixed(3) + 0);

/** Red to the left, green to the right. */
export const nav = (k, m, p, part) => k.tube([[p[0] - m * 0.03, p[1], p[2]], [p[0] + m * 0.03, p[1], p[2]], [p[0] + m * 0.05, p[1], p[2]]], [0.035, 0.03, 0.012], m > 0 ? 'LightTail' : 'LightGreen', k.node(`Light_Nav_${m > 0 ? 'L' : 'R'}`, part, p, { light: 'nav' }), 8);
export function chair(k, x, y, z, name) { const s = k.node(name, 'Body', [x, y, z], { part: 'seat' }); k.box([x, y + 0.12, z], [0.32, 0.24, 0.34], 'Plastic', s); k.box([x, y + 0.29, z], [0.44, 0.11, 0.46], 'Seat', s, { chamfer: 0.04 }); k.box([x, y + 0.62, z - 0.23], [0.42, 0.6, 0.09], 'Seat', s, { chamfer: 0.04 }); }

/** Sections of a wing on side m, from [x, y, leading edge z, chord, thickness, camber] each. */
export const span = (m, secs, twist = 0) => { const a = secs[0][0], b = secs.at(-1)[0]; return secs.map(([x, y, z, c, t, camber = 0.015]) => ({ s: (x - a) / (b - a), o: [m * x, y, z], c: [0, -twist * c, -c], n: [0, 1, 0], t, b: camber })); };
/** Sections of a fin from [y, leading edge z, chord, thickness] each. */
export const upright = (secs, x = 0) => { const a = secs[0][0], b = secs.at(-1)[0]; return secs.map(([y, z, c, t = 0.09]) => ({ s: (y - a) / (b - a), o: [x, y, z], c: [0, 0, -c], n: [1, 0, 0], t, b: 0 })); };
/** A wing or fin with moving pieces along its trailing edge: moving [{ name, s: [from, to], mat, flip, joint, cycle }…], in order from the root. */
export function panel(k, list, u, moving, mat, part, o) {
  const strip = (a, b) => [along(list, a), ...list.filter((q) => q.s > a + 0.004 && q.s < b - 0.004), along(list, b)]; if (!moving.length) return foil(k, list, [0, 1], mat, part, o);
  foil(k, list, [0, u], mat, part, o); let at = 0; for (const { name, s, mat: own = mat, ...more } of moving) { if (s[0] - at > 0.012) foil(k, strip(at, s[0] - 0.003), [u, 1], mat, part, o); flap(k, list, s, u, name, part, own, more, o); at = s[1] + 0.003; } if (1 - at > 0.012) foil(k, strip(at, 1), [u, 1], mat, part, o);
}
/** Both wings: secs as in span(), `parts` (side, id) => moving pieces. */
export function pair(k, name, secs, { u = 0.74, parts = () => [], mat = 'Paint2', parent = 'Body', twist = 0 } = {}) { return SIDES.map(([m, id]) => { const W = k.node(`${name}_${id}`, parent, [m * secs[0][0], secs[0][1], secs[0][2] - secs[0][3] * 0.3], { part: 'wing' }), list = span(m, secs, twist); panel(k, list, u, parts(m, id), mat, W, TOP); return [W, list]; }); }
export const flaps = (id, m, s, mat) => ({ name: `Flap_${id}`, s, mat, flip: m < 0, joint: { min: -0.7, max: 0 }, cycle: FLAP });
export const aileron = (id, m, s, mat) => ({ name: `Aileron_${id}`, s, mat, flip: m < 0, joint: { min: -0.35, max: 0.35 }, cycle: times(ROLL, m * 0.32) });
export const elevator = (id, m, s, mat) => ({ name: `Elevator_${id}`, s, mat, flip: m < 0, joint: { min: -0.4, max: 0.4 }, cycle: times(PITCH, 0.3) });
export const rudder = (s, mat) => ({ name: 'Rudder', s, mat, joint: { min: -0.4, max: 0.4 }, cycle: times(ROLL, -0.3) });

/** A propeller with its spinner, turning about z. */
export function airscrew(k, name, [x, y, z], r, { n = 2, hub = 0.17, long = 0.3, mat = 'Paint2', parent = 'Body', wide = 0.16, run = 14, start = 0, tips, lean = false } = {}) { // lean: fewer sections, for aircraft with four of them
  const P = k.node(name, parent, [x, y, z], { part: 'propeller', spin: { axis: [0, 0, 1] }, run }); k.tube([[x, y, z - 0.09], [x, y, z - 0.02], [x, y, z + long * 0.3], [x, y, z + long * 0.65], [x, y, z + long * 0.9]], [hub, hub, hub * 0.85, hub * 0.5, hub * 0.06], mat, P, lean ? 12 : 16);
  for (let i = 0; i < n; i++) { const a = start + (i / n) * Math.PI * 2, u = [Math.sin(a), Math.cos(a), 0], v = [Math.cos(a), -Math.sin(a), 0], at = (q, c, w, t) => { const ch = add(mul(v, -Math.cos(w) * c), [0, 0, -Math.sin(w) * c]); return { o: add(add([x, y, z], mul(u, q * r)), mul(ch, -0.5)), c: ch, n: add(mul(v, -Math.sin(w)), [0, 0, Math.cos(w)]), t }; }; foil(k, [at(hub / r * 0.6, wide * 0.6, 1.1, 0.3), at(0.35, wide, 0.72, 0.13), ...(lean ? [] : [at(0.7, wide, 0.42, 0.1)]), ...(lean && !k.lod.detail ? [] : [at(0.94, wide * 0.75, 0.3, 0.08)]), at(1, wide * 0.35, 0.28, 0.06)], [0, 1], 'Trim', P, { deg: 50 }); if (tips && k.fine) foil(k, [at(0.9, wide * 0.86, 0.32, 0.12), at(0.95, wide * 0.76, 0.3, 0.11)], [0, 1], tips, P, { deg: 50 }); } return P;
}
/** A jet engine in its pod: front at z, r = its fattest radius, L long. The fan turns. */
export function turbofan(k, id, [x, y, z], r, L, mat, parent) {
  const E = k.node(`Engine_${id}`, parent, [x, y, z - L / 2], { part: 'engine' }), at = (t, q = 0) => [x, y + q, z - L * t], { fine, lod } = k; k.tube([at(0), at(0.02), at(0.1), at(0.35), at(0.68), at(0.72)], [r * 0.88, r * 0.94, r, r, r * 0.8, r * 0.74], mat, E, 20, false); k.tube([at(0), at(0.01), at(0.045)], [r * 0.87, r * 0.95, r * 0.985], 'Chrome', E, 20, false);
  const inner = k.tube([at(0), at(0.02), at(0.2)], [r * 0.875, r * 0.83, r * 0.79], 'Underbody', E, 20, false); for (const f of inner) if (f) { f.v.reverse(); f.n?.reverse(); } k.tube([at(0.6), at(0.72), at(0.95)], [r * 0.6, r * 0.58, r * 0.4], 'Mechanical', E, 16); k.tube([at(0.9), at(1.04)], [r * 0.24, r * 0.04], 'Underbody', E, 10); k.tube([at(0.7), at(0.715)], r * 0.75, 'Underbody', E, 20);
  const F = k.node(`Fan_${id}`, E, at(0.14), { part: 'fan', spin: { axis: [0, 0, 1] }, run: 9 }); k.tube([at(0.2), at(0.19)], r * 0.79, 'Underbody', F, 20); k.tube([at(0.17), at(0.12), at(0.06)], [r * 0.26, r * 0.2, r * 0.02], 'Rim', F, 12); const n = fine ? 16 : 8; if (lod.detail) for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); k.claim(k.M.box([x + s * r * 0.5, y + c * r * 0.5, z - L * 0.15], [r * (fine ? 0.13 : 0.24), r * 0.54, 0.02], 'Mechanical', {}, { frame: { x: [c * 0.8, -s * 0.8, 0.6], y: [s, c, 0], z: [-c * 0.6, s * 0.6, 0.8] } }), F); } return E;
}
/**
 * A leg that folds: `fold` back, front or in. It hangs from height y; when up, its cover lies `gap` below that.
 * wheels: how many side by side; the leg is a joint, and one that steers sits on it with its own.
 */
export function leg(k, id, { x = 0, y, z, r, w = 0.18, wheels = 1, fold = 'back', cover = 'Paint', gap = 0.12, thick = 0.05, steer = 0, parent = 'Body', wide = 0.34, trail = 0 }) {
  const m = Math.sign(x), ax = fold === 'in' ? [0, 0, 1] : [1, 0, 0], up = { back: 1.5, front: -1.5, in: -m * 1.5 }[fold], G = k.node(`Gear_${id}`, parent, [x, y, z], { part: 'gear', joint: { axis: ax, min: Math.min(0, up), max: Math.max(0, up) }, cycle: times(GEAR, up) }), L = y - r, gapW = w * 0.5 + 0.06, zw = z - trail;
  k.tube([[x, y, z], [x, r + L * 0.45, z]], thick, 'Mechanical', G, 10); k.tube([[x, r + L * 0.5, z], [x, r, zw]], thick * 0.66, 'Chrome', G, 9); if (k.lod.detail) k.tube([[x, y - L * 0.08, z + (fold === 'in' ? 0.0 : -0.26) * Math.sign(up || 1)], [x, r + L * 0.5, z]], thick * 0.5, 'Mechanical', G, 6);
  if (cover) { const h = L * 0.72, yc = y - h / 2; if (fold === 'in') k.box([x + m * gap, yc, z], [0.025, h, wide], cover, G); else k.box([x, yc, z + gap * Math.sign(up)], [wide, h, 0.025], cover, G); }
  const xs = wheels === 1 ? [x + (x ? m * (w / 2 + thick + 0.01) : 1e-4)] : [x + gapW, x - gapW]; k.tube([[Math.min(x, ...xs), r, zw], [Math.max(x + 1e-3, ...xs), r, zw]], thick * 0.6, 'Mechanical', G, 7); xs.forEach((q, i) => tyre(k, `Wheel_${id}${wheels > 1 ? i + 1 : ''}`, G, [q || 1e-4, r, zw], r, w, { axle: steer ? 0 : 1, steer })); return G;
}

/** The main rotor: hub at height H over [0, z], drooping blades, painted tips. */
export function mainRotor(k, { H, base, z = 0, r, n = 4, c = 0.06 * r, name = 'Rotor', run = 7, phase = 0 }) {
  const yb = H - 0.14, { fine, lod } = k, Q = k.node(name, 'Body', [0, H, z], { part: 'rotor', spin: { axis: [0, 1, 0] }, run }); k.tube([[0, base, z], [0, H, z]], 0.075, 'Mechanical', Q, 10); k.tube([[0, yb - 0.09, z], [0, yb + 0.07, z], [0, H, z]], [0.2, 0.2, 0.08], 'Mechanical', Q, 12); const ys = lerp(base, yb, 0.33); if (lod.detail) k.tube([[0, ys - 0.04, z], [0, ys, z]], 0.24, 'Trim', Q, 14);
  const at = (a, q, w, t, droop) => { const ca = Math.cos(a), sa = Math.sin(a), back = [-sa, 0, -ca]; return { o: add([ca * q, yb - droop, z - sa * q], mul(back, -w * 0.3)), c: add(mul(back, w), [0, -0.05 * w, 0]), n: [0, 1, 0], t, b: 0.01 }; };
  for (let i = 0; i < n; i++) { const a = Math.PI / 4 + phase + (i * Math.PI * 2) / n, p = (q, y = yb) => [Math.cos(a) * q, y, z - Math.sin(a) * q]; k.tube([p(0.1), p(r * 0.13)], [0.075, 0.055], 'Mechanical', Q, 8); foil(k, [at(a, r * 0.1, c * 0.45, 0.22, 0), at(a, r * 0.17, c, 0.12, 0.01), at(a, r * 0.6, c, 0.12, r * 0.022), at(a, r * 0.985, c, 0.12, r * 0.06), at(a, r, c * 0.6, 0.06, r * 0.062)], [0, 1], 'Trim', Q, { deg: 45 }); if (fine) { foil(k, [at(a, r * 0.925, c * 1.012, 0.128, r * 0.0535), at(a, r * 0.965, c * 1.012, 0.128, r * 0.058)], [0, 1], 'Paint2', Q, { deg: 45, ...TOP }); k.tube([[Math.cos(a + 0.5) * 0.2, ys, z - Math.sin(a + 0.5) * 0.2], [Math.cos(a + 0.35) * 0.32, yb - 0.02, z - Math.sin(a + 0.35) * 0.32]], 0.016, 'Chrome', Q, 6); } }
}
export function tailRotor(k, h, r, parent, n = 3) {
  const q = k.node('Rotor_Tail', parent, h, { part: 'rotor', spin: { axis: [1, 0, 0] }, run: 16 }); k.tube([[h[0] + 0.3, h[1], h[2]], [h[0] - 0.06, h[1], h[2]]], [0.09, 0.06], 'Mechanical', q, 10); for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, u = [0, Math.cos(a), Math.sin(a)], v = [0, -Math.sin(a), Math.cos(a)], b = (e, l, t) => ({ o: add(h, add(mul(u, e * r), mul(v, -l * 0.4))), c: add(mul(v, l), [0.1 * l, 0, 0]), n: [1, 0, 0], t, b: 0 }); foil(k, [b(0.08, 0.08, 0.3), b(0.24, 0.17, 0.12), b(1, 0.17, 0.1)], [0, 1], 'Trim', q, { deg: 45 }); }
}

/** Small round-cornered windows on the skin of a hull, both sides. */
export function ports(k, B, zs, t, w, h) { for (const z of zs) { const y = B.y(z, t)[1], x = (v) => { let lo = 0, hi = 0.9; for (let i = 0; i < 14; i++) { const q = (lo + hi) / 2; if (B.y(z, q)[1] < v) lo = q; else hi = q; } return B.y(z, lo)[0] + 0.007; }; const c = 0.32, out = k.fine ? [[-1, -1 + c * 2], [-1, 1 - c * 2], [-1 + c * 2, 1], [1 - c * 2, 1], [1, 1 - c * 2], [1, -1 + c * 2], [1 - c * 2, -1], [-1 + c * 2, -1]] : [[-1, -1], [-1, 1], [1, 1], [1, -1]]; for (const [m] of SIDES) { const f = k.M.face(out.map(([a, b]) => k.M.loose([m * x(y + b * h / 2), y + b * h / 2, z + a * w / 2])), 'GlassDark', {}); if (k.M.areaNormal(f)[0] * m < 0) f.v.reverse(); k.claim([f], 'Body'); } } }

/** Sets a tail-dragger down on its main wheels (z, y, r) and its tail wheel: everything built level is turned nose up and lowered. */
export function sitDown(k, [z1, y1, r1], [z2, y2, r2]) {
  const low = (a, z, y, r) => y * Math.cos(a) - z * Math.sin(a) - r; let lo = -0.5, hi = 0.1; for (let i = 0; i < 40; i++) { const a = (lo + hi) / 2; if (low(a, z1, y1, r1) > low(a, z2, y2, r2)) lo = a; else hi = a; } // nose up is a negative turn about x
  const a = lo, c = Math.cos(a), s = Math.sin(a), dy = -low(a, z1, y1, r1), rot = ([x, y, z]) => [x, y * c - z * s, y * s + z * c], put = (p) => { const q = rot(p); return [q[0], q[1] + dy, q[2]]; };
  k.M.p = k.M.p.map(put); const seen = new Set(); for (const f of k.M.f) if (f.n && !seen.has(f)) { seen.add(f); f.n = f.n.map(rot); } for (const n of k.nodes.values()) { if (n.name !== 'Body') n.pivot = put(n.pivot); for (const q of ['joint', 'hinge', 'slide', 'spin']) if (n[q]) n[q] = { ...n[q], axis: rot(n[q].axis).map((v) => +v.toFixed(5) + 0) }; } k.d.tilt = -a; return -a;
}
