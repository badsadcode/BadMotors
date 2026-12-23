/**
 * What machines are bolted together from: beams, plates, rams, tracks, tyres, cabs, buckets. Used by machines.js.
 * Side views are drawn as [z, y]. The toolbox `k` comes from buildMachine.
 */
import { lerp } from './mesh.js';
import { shell } from './shell.js';
import { lamp, spread } from './rail.js';
import { onto } from './bus.js';
import { turn } from './joints.js';

export const SIDES = [[1, 'L'], [-1, 'R']];
export const X = [1, 0, 0], Y = [0, 1, 0];

/** A beam that changes height along the way: stations { t: [z, y], b: [z, y], w: half width }, top and bottom edge. */
export function beam({ M, claim }, st, mat, part, x = 0) {
  const fs = [], put = (pts, out) => { const f = M.face(pts.map((p) => M.loose(p)), mat, {}); if (!f) return; const n = M.areaNormal(f); if (n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0) f.v.reverse(); fs.push(f); }, P = (q, m, e) => [x + m * q.w, q[e][1], q[e][0]];
  for (let i = 0; i + 1 < st.length; i++) { const [a, b] = [st[i], st[i + 1]], up = [0, a.t[1] - a.b[1], a.t[0] - a.b[0]]; for (const m of [1, -1]) put([P(a, m, 't'), P(b, m, 't'), P(b, m, 'b'), P(a, m, 'b')], [m, 0, 0]); put([P(a, 1, 't'), P(b, 1, 't'), P(b, -1, 't'), P(a, -1, 't')], up); put([P(a, 1, 'b'), P(b, 1, 'b'), P(b, -1, 'b'), P(a, -1, 'b')], up.map((q) => -q)); }
  for (const [a, b] of [[st[0], st[1]], [st.at(-1), st.at(-2)]]) put([P(a, 1, 't'), P(a, -1, 't'), P(a, -1, 'b'), P(a, 1, 'b')], [0, a.t[1] + a.b[1] - b.t[1] - b.b[1], a.t[0] + a.b[0] - b.t[0] - b.b[0]]);
  return claim(fs, part);
}
/** A plate cut to a convex outline, seen from the side ([z, y]) from above ([x, z]) or from the front ([x, y]). */
export const plate = ({ M, claim }, out, [a, b], mat, part, above) => { const at = (p, q) => (above === 'front' ? [p[0], p[1], q] : above ? [p[0], q, p[1]] : [q, p[1], p[0]]), A = out.map((p) => at(p, a)), B = out.map((p) => at(p, b)); return claim(M.solid([A, B, ...A.map((_, i) => { const j = (i + 1) % A.length; return [A[i], A[j], B[j], B[i]]; })], mat, {}), part); };
export const pin = (k, [z, y], w, r, part, mat = 'Mechanical', x = 0) => k.tube([[x - w, y, z], [x + w, y, z]], r, mat, part, 10);

/** A ram from `a` on one part to `b` on the next, which turns about `hub`. Barrel and rod are as long as the shortest stroke allows. */
export function ram(k, id, [pa, a], [pb, b], hub, [min, max], x, r, { names = [`Cylinder_${id}`, `Rod_${id}`], mats = ['Paint2', 'Chrome'], thin = 0.55, kind = 'ram' } = {}) {
  const to = (t) => { const [z, y] = turn([b[0] - hub[0], b[1] - hub[1]], t); return Math.hypot(hub[0] + z - a[0], hub[1] + y - a[1]); }, L = 0.95 * Math.min(...Array.from({ length: 33 }, (_, i) => to(lerp(min, max, i / 32)))), D = to(0), u = [(b[0] - a[0]) / D, (b[1] - a[1]) / D], at = (p, s) => [x, p[1] + u[1] * s, p[0] + u[0] * s];
  const barrel = k.node(names[0], pa, [x, a[1], a[0]], { part: kind, aim: names[1], length: +L.toFixed(3) }), rod = k.node(names[1], pb, [x, b[1], b[0]], { part: kind, aim: names[0], length: +L.toFixed(3) });
  k.tube(k.lod.detail && kind === 'ram' ? [at(a, 0), at(a, L - 0.09), at(a, L - 0.088), at(a, L)] : [at(a, 0), at(a, L)], k.lod.detail && kind === 'ram' ? [r, r, r * 1.15, r * 1.15] : r, mats[0], barrel, kind === 'ram' ? 10 : 5); k.tube([at(b, 0), at(b, -L)], r * thin, mats[1], rod, kind === 'ram' ? 8 : 5, kind !== 'ram');
  if (k.fine && kind === 'ram') { pin(k, a, r * 1.05, r * 0.95, barrel, 'Paint2', x); pin(k, b, r * 1.05, r * 0.85, rod, 'Mechanical', x); }
}

/** Two crawler tracks and the frame between them. Sprockets, idlers and rollers turn; the chain is one part a side. */
export function crawler(k, { R, wb, half, shoe, clear }) {
  const { M, lod, fine } = k, T = 0.045, Rp = R - T, xc = half - shoe / 2, per = 2 * wb + 2 * Math.PI * Rp, n = lod.detail ? Math.round(per / 0.2) : 0, along = (s) => { // the chain's own line: position and outward direction
    s = ((s % per) + per) % per; const arc = Math.PI * Rp; if (s < wb) return [[wb / 2 - s, 0 + T], [0, -1]]; s -= wb; if (s < arc) { const a = s / Rp; return [[-wb / 2 - Math.sin(a) * Rp, R - Math.cos(a) * Rp], [-Math.sin(a), -Math.cos(a)]]; } s -= arc; if (s < wb) return [[-wb / 2 + s, R + Rp], [0, 1]]; s -= wb; const a = s / Rp; return [[wb / 2 + Math.sin(a) * Rp, R + Math.cos(a) * Rp], [Math.sin(a), Math.cos(a)]]; };
  k.gauge = +(xc * 2).toFixed(3);
  if (k.road) for (const [m, id] of SIDES) for (let i = 0; i < k.road; i++) { // a tank: big road wheels instead of a frame with little rollers
    const x = m * xc, z = lerp(wb / 2 - R * 0.3, -wb / 2 + R * 0.3, i / (k.road - 1)), r = Math.min(R - T - 0.05, (wb - R * 0.6) / (k.road - 1) / 2 - 0.02), y = T + 0.06 + r, q = k.node(`Roller_${id}${i + 1}`, 'Body', [x, y, z], { part: 'roller', spin: { axis: X } });
    k.tube([[x - shoe * 0.36, y, z], [x + shoe * 0.36, y, z]], r, 'Rubber', q, 16); if (lod.detail) { k.tube([[x + m * shoe * 0.35, y, z], [x + m * shoe * 0.38, y, z]], r * 0.8, 'Frame', q, 14); k.tube([[x + m * shoe * 0.37, y, z], [x + m * shoe * 0.42, y, z]], r * 0.3, 'Mechanical', q, 8); }
  }
  for (const [m, id] of SIDES) {
    const x = m * xc, part = k.node(`Track_${id}`, 'Body', [x, R, 0], { part: 'track', track: { length: +per.toFixed(3), links: n, radius: +R.toFixed(3), width: +shoe.toFixed(3) } });
    for (let i = 0; i < n; i++) { const [p, o] = along((i / n) * per), a = (per / n) * 0.48, t = [o[1], -o[0]], at = (s, h) => [p[0] + t[0] * s + o[0] * h, p[1] + t[1] * s + o[1] * h]; plate(k, [at(-a, -0.025), at(a, -0.025), at(a, fine ? 0.004 : T), at(-a, fine ? 0.004 : T)], [x - shoe / 2, x + shoe / 2], 'Mechanical', part); if (fine) plate(k, [at(-a, 0.002), at(-a * 0.45, 0.002), at(-a * 0.62, T), at(-a * 0.85, T)], [x - shoe / 2 + 0.01, x + shoe / 2 - 0.01], 'Trim', part); }
    // the chain under the shoes, or the whole track from afar: two hoops of the same line
    const N = lod.detail ? 7 : 4, line = [...spread(0, wb, 1).map((s) => s), ...Array.from({ length: N + 1 }, (_, i) => wb + (Math.PI * Rp * i) / N), ...Array.from({ length: N + 1 }, (_, i) => 2 * wb + Math.PI * Rp * (1 + i / N))].map(along), w = lod.detail ? shoe * 0.2 : shoe / 2, h0 = lod.detail ? -0.022 : T, h1 = lod.detail ? -0.1 : -0.07, fs = [];
    for (let i = 0; i < line.length; i++) { const [a, b] = [line[i], line[(i + 1) % line.length]], at = ([p, o], h, s) => M.loose([x + s * w, p[1] + o[1] * h, p[0] + o[0] * h]), o = [0, a[1][1] + b[1][1], a[1][0] + b[1][0]], put = (v, dir) => { const f = M.face(v, lod.detail ? 'Trim' : 'Mechanical', {}); if (!f) return; const q = M.areaNormal(f); if (q[0] * dir[0] + q[1] * dir[1] + q[2] * dir[2] < 0) f.v.reverse(); fs.push(f); }; put([at(a, h0, -1), at(b, h0, -1), at(b, h0, 1), at(a, h0, 1)], o); put([at(a, h1, -1), at(b, h1, -1), at(b, h1, 1), at(a, h1, 1)], o.map((q) => -q)); for (const s of [1, -1]) put([at(a, h0, s), at(b, h0, s), at(b, h1, s), at(a, h1, s)], [s, 0, 0]); }
    k.claim(fs, part);
    const r = Rp - 0.1, wheel = (name, z, mat, sp) => { const q = k.node(`${name}_${id}`, 'Body', [x, R, z], { part: 'roller', spin: { axis: X } }); k.tube([[x - shoe * 0.13, R, z], [x + shoe * 0.13, R, z]], r, mat, q, sp ? 12 : 16); if (lod.detail) k.tube([[x - shoe * 0.3, R, z], [x + shoe * 0.3, R, z]], r * (sp ? 0.62 : 0.4), sp ? 'Paint2' : 'Mechanical', q, 12); if (fine && sp) for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; k.box([x + m * shoe * 0.31, R + Math.cos(a) * r * 0.45, z + Math.sin(a) * r * 0.45], [0.03, 0.04, 0.04], 'Mechanical', q); } };
    if (k.road) { k.box([m * (xc / 2 + 0.1), lerp(clear, 2 * R, 0.5), 0], [xc, 0.2, wb * 0.8], 'Underbody'); } wheel('Idler', wb / 2, 'Mechanical'); wheel('Sprocket', -wb / 2, 'Mechanical', true);
    if (k.road) continue;
    const f0 = Math.max(0.2, R * 0.55), z0 = -wb / 2 + R * 0.95, z1 = wb / 2 - R * 0.75; beam(k, [{ t: [z0, R + 0.1], b: [z0, f0], w: shoe * 0.26 }, { t: [0, R + 0.2], b: [0, f0], w: shoe * 0.26 }, { t: [z1, R + 0.1], b: [z1, f0], w: shoe * 0.26 }], 'Trim', 'Body', x); // not paint: a sign would land on it
    if (lod.detail) { for (const z of spread(z0 + 0.02, z1 + 0.1, Math.max(4, Math.round((z1 - z0) / 0.36)))) k.tube([[x - shoe * 0.22, 0.17, z], [x + shoe * 0.22, 0.17, z]], 0.075, 'Mechanical', 'Body', 8); for (const z of [-wb * 0.17, wb * 0.2]) k.tube([[x - shoe * 0.16, 2 * Rp - 0.1, z], [x + shoe * 0.16, 2 * Rp - 0.1, z]], 0.06, 'Mechanical', 'Body', 8); }
    for (const s of [1, -1]) beam(k, [{ t: [s * 0.35, 2 * R + 0.02], b: [s * 0.35, clear + 0.1], w: 0.01 }, { t: [s * 0.36, 2 * R + 0.02], b: [s * 0.36, clear + 0.1], w: 0.01 }], 'Paint2', 'Body', 0);
    k.box([m * (xc / 2 + 0.1), lerp(clear, 2 * R, 0.5), wb * 0.17], [xc, 0.26, 0.42], 'Paint2'); k.box([m * (xc / 2 + 0.1), lerp(clear, 2 * R, 0.5), -wb * 0.17], [xc, 0.26, 0.42], 'Paint2');
  }
  const mid = Math.max(0.5, xc - shoe * 0.4); k.box([0, lerp(clear, 2 * R, 0.5), 0], [mid * 1.3, 2 * R - clear, wb * 0.42], 'Paint2', 'Body', { chamfer: 0.1 });
}

/** The driver's cab: a small body of bays, moved to its side of the house. */
export function cab(k, { x, hw, y0, H, z0, L, part, wheel }) {
  const old = k.M.p.length, faces = new Set(k.M.f), had = new Set(k.nodes.keys()), belt = lerp(y0, H, 0.42), top = H - 0.17, prof = [[hw, y0], [hw, y0 + 0.2], [hw, belt], [hw - 0.03, top], [hw - 0.06, H - 0.07], [hw * 0.6, H - 0.01], [0, H]], rake = (r) => [0, 0, 0, 0.07, 0.1, 0.16, 0.18][r];
  const S = shell(onto(k, part), { z0, prof, win: [2, 3], doorWin: [1, 3], bays: [{ L: 0.13 }, { L: L * 0.5, kind: { l: 'door', r: 'win' } }, { L: 0.08 }, { L: L * 0.5 - 0.31, kind: 'win' }, { L: 0.1 }], front: { cuts: [-1, -0.88, 0.88, 1], win: [1], rows: [1, 3], rake }, rear: { cuts: [-1, -0.8, 0.8, 1], win: [1] }, mat: () => 'Paint', lined: true, frame: 0.045, hinged: true, inside: 'Interior' });
  for (let i = old; i < k.M.p.length; i++) k.M.p[i] = [k.M.p[i][0] + x, k.M.p[i][1], k.M.p[i][2]];
  for (const f of k.M.f) if (!faces.has(f) && (!f.part || f.part === 'Body')) f.part = part;
  for (const [name, n] of k.nodes) if (!had.has(name) && n.pivot.some((q) => q)) n.pivot = [n.pivot[0] + x, n.pivot[1], n.pivot[2]];
  if (k.lod.open) { // a seat, two consoles with a lever each, pedals
    const zs = z0 - L * 0.56, y = y0 + 0.05, st = k.node('Seat_Driver', part, [x, y, zs], { part: 'seat' }); k.box([x, y + 0.2, zs], [0.34, 0.3, 0.34], 'Plastic', st); k.box([x, y + 0.42, zs], [0.48, 0.12, 0.46], 'Seat', st, { chamfer: 0.04 }); k.box([x, y + 0.8, zs - 0.24], [0.46, 0.66, 0.1], 'Seat', st, { chamfer: 0.04 });
    for (const m of [1, -1]) { const q = x + m * Math.min(0.33, hw - 0.12); k.box([q, y + 0.36, zs + 0.06], [0.12, 0.5, 0.5], 'Plastic', part, { chamfer: 0.03 }); if (k.fine) { k.tube([[q, y + 0.6, zs + 0.24], [q, y + 0.8, zs + 0.27]], [0.012, 0.024], 'Trim', part, 6); k.tube([[x + m * 0.09, y, z0 - 0.3], [x + m * 0.09, y + 0.34, z0 - 0.38]], 0.012, 'Mechanical', part, 5); k.box([x + m * 0.09, y + 0.05, z0 - 0.26], [0.12, 0.03, 0.24], 'Mechanical', part); } }
    if (wheel) { k.tube([[x, y, z0 - 0.3], [x, y + 0.72, z0 - 0.46]], 0.04, 'Plastic', part, 6); helm(k, [x, y + 0.74, z0 - 0.47], 0.19, 0.5, part); }
    k.box([x + hw - 0.13, y + 0.75, z0 - 0.22], [0.1, 0.26, 0.05], 'Plastic', part);
  }
  if (k.fine) { k.tube([[x - 0.2, y0 + 0.3, z0 + 0.012], [x + 0.12, belt + 0.45, z0 - 0.018]], 0.011, 'Trim', part, 4); for (const m of [1, -1]) lamp(onto(k, part), [x + m * (hw - 0.14), H + 0.05, z0 - 0.24], 0.06, 1, `Headlight_C${m > 0 ? 'L' : 'R'}`, 'LightHead', 'Trim'); }
  return S.open;
}
/** Narrows a joint's range until barrel and rod can follow it all the way. */
export function fit(a, b, hub, lim) {
  for (let i = 0; i < 60; i++) { const D = Array.from({ length: 25 }, (_, q) => { const [z, y] = turn([b[0] - hub[0], b[1] - hub[1]], lerp(lim[0], lim[1], q / 24)); return Math.hypot(hub[0] + z - a[0], hub[1] + y - a[1]); }); if (Math.max(...D) < 1.9 * Math.min(...D) - 0.08) break; lim = lim.map((v) => +(v * 0.95).toFixed(3)); } return lim;
}
/** A bucket: a curled sheet between two cheeks, open where the outline is, with teeth on its last point. `mid` is a point inside, `a` the way the teeth look. */
export function scoop(k, prof, mid, w, part, a, teeth) {
  const inner = prof.map((p, i) => (i === 0 || i === prof.length - 1 ? [p[0], p[1] + (i ? 0.03 : -0.03)] : [lerp(p[0], mid[0], 0.06), lerp(p[1], mid[1], 0.06)])), lip = prof.at(-1), s = Math.sign(a[0]);
  beam(k, prof.map((p, i) => ({ t: p, b: inner[i], w: w - 0.03 })), 'Paint2', part); for (const m of [1, -1]) plate(k, prof, [m * (w - 0.035), m * w], 'Paint2', part);
  if (k.lod.detail) for (const x of spread(-w + 0.04, w - 0.04, teeth)) beam(k, [{ t: [lip[0] - s * 0.1, lip[1] + 0.06], b: [lip[0] - s * 0.1, lip[1] - 0.018], w: 0.055 }, { t: [lip[0] + a[0] * 0.12, lip[1] + 0.05], b: [lip[0] + a[0] * 0.12, lip[1] - 0.018], w: 0.05 }, { t: [lip[0] + a[0] * 0.27, lip[1] + 0.012], b: [lip[0] + a[0] * 0.27, lip[1] - 0.008], w: 0.03 }], 'Mechanical', part, x);
  if (k.fine) for (const q of [2, prof.length - 3]) beam(k, [prof[q - 1], prof[q], prof[q + 1]].map((p) => ({ t: [lerp(p[0], mid[0], -0.045), lerp(p[1], mid[1], -0.045)], b: p, w: w + 0.012 })), 'Mechanical', part);
}
/** A flat ring round the X axis, half as wide as `w` says on each side of x. */
export function hoop({ M, claim }, c, R, r, w, mat, part, seg) { const fs = M.lathe(c, [[w, r], [w, R], [-w, R], [-w, r], [w, r]], seg, mat, {}, 40); for (const f of fs) { f.v.reverse(); f.n?.reverse(); } return claim(fs, part); }
/** Rim, spokes and hub, for flywheels and the wheels of a steamroller. */
export function spoked(k, [x, y, z], { R, r, w, n, mats, seg = 24, hub = 0.1 }, part) {
  const s = [10, 16, seg][k.lod.detail]; hoop(k, [x, y, z], R, r, w, mats[0], part, s); k.tube([[x - w * 1.15, y, z], [x + w * 1.15, y, z]], hub, mats[1], part, 10);
  for (let i = 0; i < (k.lod.detail ? n : 5); i++) { const a = (i / (k.lod.detail ? n : 5)) * Math.PI * 2, c = Math.cos(a), q = Math.sin(a); k.claim(k.M.box([x, y + c * (r + hub * 0.6) * 0.5, z + q * (r + hub * 0.6) * 0.5], [w * 0.5, r - hub * 0.6 + 0.02, 0.07], mats[1], {}, { frame: { x: [1, 0, 0], y: [0, c, q], z: [0, -q, c] } }), part); }
}
/** Steering wheel: `tilt` radians off flat. */
export function helm(k, [x, y, z], r, tilt, part) {
  const n = k.fine ? 12 : 7, at = (a, q = r) => [x + Math.cos(a) * q, y + Math.sin(a) * q * Math.sin(tilt), z - Math.sin(a) * q * Math.cos(tilt)]; k.tube(Array.from({ length: n + 1 }, (_, i) => at((i / n) * Math.PI * 2)), 0.014, 'Trim', part, 5); for (const a of [0.5, 2.6, 4.7]) k.tube([[x, y, z], at(a)], 0.01, 'Trim', part, 4);
}
/** A pneumatic tyre on a dished rim in the machine's own colour. `lugs`: how many ribs a side it digs in with. */
export function tyre(k, name, parent, [x, y, z], R, W, { axle = 0, steer = 0, lugs = 0, rim = 0.56, plain = false, ...more } = {}) { // plain: no bolts and fewer corners, for vehicles with many wheels
  const { M, lod, claim } = k, m = Math.sign(x), w = W / 2, r = R * rim, R1 = lugs && k.fine ? R * 0.955 : R, seg = [plain ? 8 : 10, 14, plain ? 18 : 22][lod.detail], part = k.node(name, parent, [x, y, z], { part: 'wheel', wheel: { radius: +R.toFixed(3), width: +W.toFixed(3), side: m > 0 ? 'left' : 'right', axle, steer }, ...more });
  const turned = (prof, mat, deg) => { const fs = M.lathe([x, y, z], prof.map(([q, rr]) => [q * m, rr]), seg, mat, {}, deg); return [fs, (on) => { if (on) fs.forEach((f) => { f.v.reverse(); f.n?.reverse(); }); claim(fs, part); }]; };
  turned(lod.detail ? [[w * 0.86, r], [w, R1 * 0.82], [w * 0.84, R1], [-w * 0.84, R1], [-w, R1 * 0.82], [-w * 0.86, r]] : [[w, r], [w * 0.9, R], [-w * 0.9, R], [-w, r]], 'Rubber', 40)[1](m > 0);
  turned(lod.detail ? [[w * 0.86, r], [w * 0.8, r * 0.92], [w * 0.45, r * 0.8], [w * 0.45, r * 0.42], [w * 0.7, r * 0.36], [w * 0.72, 0]] : [[w, r], [w * 0.7, 0]], 'Frame', 32)[1](m < 0);
  k.tube([[x - m * w * 0.84, y, z], [x - m * w * 0.8, y, z]], r * 1.02, 'Underbody', part, seg);
  if (k.fine) { for (let i = 0; i < (plain ? 0 : 8); i++) { const a = (i / 8) * Math.PI * 2; k.box([x + m * w * 0.48, y + Math.cos(a) * r * 0.62, z + Math.sin(a) * r * 0.62], [0.03, r * 0.09, r * 0.09], 'Mechanical', part); } for (let i = 0; i < lugs * 2; i++) { const s = i % 2 ? 1 : -1, a = ((i + 0.5) / (lugs * 2)) * Math.PI * 2, up = [0, -Math.cos(a), Math.sin(a)], t = [0, Math.sin(a), Math.cos(a)], c = Math.cos(0.42), q = Math.sin(0.42) * s, X = [c, t[1] * q, t[2] * q], Z = [q, -t[1] * c, -t[2] * c]; claim(M.box([x + s * w * 0.48, y + up[1] * R * 0.965, z + up[2] * R * 0.965], [w * 0.96, R * 0.07, R * 0.12], 'Rubber', {}, { frame: { x: X, y: up, z: Z } }), part); } }
}
