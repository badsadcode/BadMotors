/**
 * Construction that only some cars have: bolt-on wings, an open tub, a chassis with a cargo bed, scoops, louvres, spoilers.
 * car.js calls these at the right moment; each gets the same toolbox `k`:
 *   { M mesh, S skin, X column indices, Z key positions, d design, lod, node, claim, pick, wheel }
 * To add a feature: write a function here, give it an option in presets.js, call it from car.js.
 */
import { space } from './holds.js';
import * as prewar from './prewar.js'; import { home } from './campers.js';
import { add, sub, mul, dot, cross, norm, lerp, mix, clamp } from './mesh.js';
import { tube, cargo } from './parts.js';
import { bedWidth, bedY, between, fenders } from './vintage.js';
import { refuse, fireLadder, rockets } from './bodies.js'; import { slideBed, frameEnd } from './recovery.js'; import { fifthWheel, sleeperLength, dress } from './rigs.js'; import { dumpBody, mixerDrum, crane, behindCab, underBed } from './loads.js';

export { tube };
const flip = (p, m) => [p[0] * m, p[1], p[2]];

/** Trucks: everything behind the cab goes, and the cab gets a back wall. Must run before anything is cut. */
export function cabOnly({ M, S, X, claim }) {
  const gone = (f) => (['band', 'under'].includes(f.tag.patch) && f.tag.i >= X.C) || f.tag.patch === 'deck';
  M.f = M.f.filter((f) => !gone(f)); S.skin = S.skin.filter((f) => !gone(f));
  // a little behind the cut, so it never lies in one plane with the cabin's own bulkhead
  const shift = (p) => [p[0], p[1], p[2] - 0.025], edge = S.band[X.C], col = edge.map(shift), wall = (pts) => { const f = M.face(pts.map((p) => M.loose(p)), 'Paint', { chart: 'rear' }); if (f && M.areaNormal(f)[2] > 0) f.v.reverse(); return f; };
  const fs = []; for (let r = 0; r + 1 < col.length; r++) fs.push(wall([col[r], col[r + 1], flip(col[r + 1], -1), flip(col[r], -1)]));
  const rim = (a, b, m) => { const f = M.face([a, b, shift(b), shift(a)].map((p) => M.loose(flip(p, m))), 'Paint', { chart: 'rear' }); if (!f) return; const n = M.areaNormal(f); if (n[0] * m + n[1] * (a[0] < 0.9 * edge[2][0] || a[1] > edge[5][1] ? 1 : 0) < 0) f.v.reverse(); fs.push(f); };
  const foot0 = S.deck.map((q) => q[0]), foot = foot0.map(shift); // the rear screen's foot, centre -> side: slightly crowned
  fs.push(wall([...foot].reverse().concat(foot.slice(1).map((p) => flip(p, -1)))));
  for (const m of [1, -1]) { for (let r = 0; r + 1 < edge.length; r++) rim(edge[r], edge[r + 1], m); for (let i = 0; i + 1 < foot0.length; i++) rim(foot0[i], foot0[i + 1], m); }
  claim(fs.filter(Boolean), 'Body');
}

/** Chassis, axles, cargo bed and, if wanted, its canvas. */
export function cargoBed(k) {
  const { M, S, X, Z, d, lod, node, claim } = k;
  const cabBack = k.cabBack = Math.min(...S.band[X.C].map((p) => p[2]), S.deck[0][0][2]) - 0.07, front = cabBack - sleeperLength(d) - (d.stack !== 'none' || d.gear !== 'none' ? 0.34 : 0), back = Z.tail + 0.02, L = front - back, mid = (front + back) / 2;
  const old = d.wings === 'round', w = old ? bedWidth(S, X, d, lod) : d.loadW ?? d.width, y = old ? bedY(d) : d.loadY, h = d.loadH, T = 0.05, fine = lod.detail > 1;
  const box = (c, s, mat, part = 'Body', o) => claim(M.box(c, s, mat, {}, o), part);
  const railY = Math.max(d.clearance + 0.12, y - 0.2), slides = d.load === 'slide', end = slides ? frameEnd(back) : back;
  for (const m of [1, -1]) box([m * 0.4, railY, (front + 0.5 + end) / 2], [0.09, 0.18, front + 0.5 - end], 'Underbody');
  for (const z of d.axles > 1 ? [Z.R, middleAxle(d, Z)] : [Z.R]) { box([0, d.wheelRadius, z], [old ? w + 0.1 : w - 0.6, 0.12, 0.12], 'Underbody'); if (fine) box([0, d.wheelRadius, z], [0.32, 0.3, 0.34], 'Underbody', 'Body', { chamfer: 0.09 }); }
  const at = { w, y, h, L, mid, front, back, fine, railY }; k.middle = middleAxle(d, Z); if (lod.detail) { underBed(k, d.load === 'fifth' ? { ...at, front: cabBack } : at); behindCab(k, at); if (d.dress) dress(k, box); }
  const own = { dump: dumpBody, mixer: mixerDrum, crane, press: refuse, ladder: fireLadder, rockets, home, fifth: fifthWheel, slide: slideBed }[d.load], sided = /planks|canvas|express/.test(d.load);
  const tail = (own && own(k, box, at)) || {}, lampY = tail.y ?? y - 0.16, lampZ = (tail.z ?? back) - back; // where the lamps go, if the body has its own idea
  const bed = own ? null : node('Bed', 'Body', [0, y, mid], { part: 'bed' }), gate = !sided ? null : node('Trunk', 'Body', [0, y, back + T / 2], { hinge: { axis: [1, 0, 0], max: -2.6 }, part: 'trunk' });
  if (bed) { box([0, y - 0.03, mid], [w, 0.09, L], 'Wood', bed); for (const m of [1, -1]) box([m * (w / 2 - 0.02), y - 0.05, mid], [0.06, 0.13, L + 0.01], 'Trim', bed); }
  if (own) { /* built above */ } else if (d.load === 'box') boxBody(box, d, node, { w, y, L, mid, front, back, fine });
  else if (d.load === 'tank') tank({ M, d, lod, node, claim }, box, { w, y, L, mid, front, back, fine });
  else if (sided) sides();
  else if (old) { // a rack of steel bars, braced against the deck
    const top = Math.min(d.height - 0.12, y + 1.05), hw = Math.min(w / 2 - 0.1, 0.72), z = front - 0.04, bar = (a, b, r = 0.028) => claim(tube(k, [a, b], r, 'Trim', 4), bed);
    for (const m of [1, -1]) { bar([m * hw, y, z], [m * hw, top, z]); bar([m * hw, top - 0.06, z], [m * hw, y + 0.02, z - 0.95], 0.032); } bar([-hw - 0.03, top, z], [hw + 0.03, top, z], 0.034);
    if (lod.detail) for (const q of [0.35, 0.68]) bar([-hw, lerp(y, top, q), z], [hw, lerp(y, top, q), z], 0.02);
  } else { box([0, y + 0.45, front - 0.03], [w - 0.1, 0.9, 0.05], 'Paint', bed); if (fine) for (const m of [1, -1]) for (let i = 1; i < 5; i++) box([m * (w / 2 + 0.012), y - 0.04, lerp(front, back, i / 5)], [0.03, 0.1, 0.1], 'Mechanical', bed); } // a flat deck with a headboard
  if (sided || d.load === 'flat') cargo(k, d.cargo, { w: w - (sided ? T * 2 + 0.02 : 0.02), L: L - (sided ? T * 2 + 0.02 : 0.14), y: y + 0.016, mid: mid - (sided ? 0 : 0.05), h: sided ? h : 0 }, 'Body');
  // lamps, plate and mud flaps hang under the tail
  for (const [m, s] of [[1, 'L'], [-1, 'R']]) {
    const part = node(`Taillight_${s}`, tail.part ?? 'Body', [0, 0, 0], { light: 'tail' }), x = m * (w / 2 - 0.24);
    if (old && lod.detail) { // one small round lamp a side, on a stalk
      const c = (z) => [m * (w / 2 - 0.1), y - 0.17, z]; claim(tube(k, [c(back + 0.06), c(back + 0.01), c(back - 0.035)], [0.022, 0.05, 0.056], 'Paint', fine ? 9 : 6), part); claim(tube(k, [c(back - 0.03), c(back - 0.045), c(back - 0.055)], [0.046, 0.044, 0.026], 'LightTail', fine ? 9 : 6), part); continue;
    }
    box([x, lampY, back + lampZ + 0.03], [0.3, 0.13, 0.05], 'Trim', part); box([x + m * 0.05, lampY, back + lampZ], [0.15, 0.09, 0.03], 'LightTail', part); box([x - m * 0.08, lampY, back + lampZ], [0.08, 0.09, 0.03], 'LightIndicator', part);
    if (lod.detail && !old) box([m * (w / 2 - 0.1 - d.tyreWidth / 2), y - 0.32, Z.R - d.wheelRadius - 0.1], [d.tyreWidth + 0.06, 0.5, 0.015], 'Rubber');
  }
  const bump = node('Bumper_Rear', 'Body', [0, 0, 0]); box([0, railY - (slides ? 0.3 : 0.02), end + 0.02], [w * 0.55, 0.14, 0.07], 'Trim', bump);
  if (fine) box([0, y - (slides ? 0.32 : 0.13), end - 0.005], [0.44, 0.11, 0.012], 'Plate');

  function sides() { // plank walls that fold down at the back
    const steel = d.load === 'express', post = steel ? 'Paint' : 'Trim', boards = fine && !steel ? 3 : 1, step = h / boards, gap = fine ? 0.012 : 0;
    for (let i = 0; i < boards; i++) {
      const cy = y + 0.015 + step * (i + 0.5), bh = step - gap;
      for (const m of [1, -1]) box([m * (w / 2 - T / 2), cy, mid], [T, bh, L - 0.02], 'Paint', bed);
      box([0, cy, front - T / 2], [w - T * 2, bh, T], 'Paint', bed); box([0, cy, back + T / 2], [w - T * 2 - 0.02, bh, T], 'Paint', gate);
    }
    if (fine) {
      const n = Math.max(3, Math.round(L / (steel ? 0.5 : 0.95)));
      for (const m of [1, -1]) for (let i = 0; i <= n; i++) { const z = lerp(front - 0.05, back + 0.05, i / n); if (steel) box([m * (w / 2 + 0.028), y + h - 0.1, z], [0.06, 0.2, 0.09], post, bed); else box([m * (w / 2 + 0.012), y + h / 2 - 0.03, z], [0.035, h + 0.1, 0.06], post, bed); } // stake pockets, or posts
      if (steel) { for (const m of [1, -1]) claim(M.sweep([front, back].map((z) => ({ p: [m * w / 2, y + h, z], n: [m, 0, 0] })), [[-T, 0], [0.005, 0.004], [0.075, 0.03], [0.075, 0.046], [0.0, 0.024], [-T, 0.02]], 'Paint', {}, 0), bed); claim(tube(k, [[-w / 2 + 0.06, y + h + 0.005, back + T / 2], [w / 2 - 0.06, y + h + 0.005, back + T / 2]], 0.026, 'Paint', 6), gate); }
      if (steel) { // a stamped frame on the gate, steel strips along the planks of the floor
        const gw = w - T * 2 - 0.16, bar = (c, s) => box(c, s, 'Paint', gate, { chamfer: 0.006 }); for (const q of [0.12, 0.8]) bar([0, y + h * q, back - 0.004], [gw, 0.035, 0.022]); for (const x of [-1, 0, 1]) bar([x * (gw / 2 - 0.0175), y + h * 0.46, back - 0.004], [0.035, h * 0.68, 0.022]);
        if (d.cargo === 'none') for (let i = 1; i < 6; i++) box([lerp(-w / 2 + T, w / 2 - T, i / 6), y + 0.018, mid], [0.028, 0.008, L - T * 2], 'Mechanical', bed);
      } else for (const x of [-0.32, 0.32]) box([x * w, y + h / 2, back - 0.008], [0.05, h + 0.02, 0.025], 'Trim', gate);
    }
    if (d.load === 'canvas') { // a tent over hoops, inside and out
      const top = Math.max(d.height + 0.22, y + h + 1.0), y0 = y + h - 0.1, hw = w / 2 + 0.012, arch = [[hw, y0], [hw, lerp(y0, top, 0.62)], [hw * 0.9, lerp(y0, top, 0.86)], [hw * 0.55, top - 0.03], [0, top]], prof = [...arch, ...arch.slice(0, -1).reverse().map(([x, q]) => [-x, q])];
      const n = fine ? Math.max(2, Math.round(L / 1.1)) * 2 : 1, tent = node('Canvas', 'Body', [0, y, mid], { part: 'canvas' });
      const rings = (inset) => Array.from({ length: n + 1 }, (_, i) => { const sag = i % 2 ? 0.022 : 0; return prof.map(([x, q], j) => M.loose([x * (1 - ((j > 0 && j < prof.length - 1 ? sag : 0) + inset) / hw), q - (j > 0 && j < prof.length - 1 ? sag + inset : 0), lerp(front + 0.02, back, i / n)])); });
      const skin = (A, out) => { const fs = []; for (let i = 0; i < n; i++) for (let j = 0; j + 1 < prof.length; j++) { const q = [A[i][j], A[i + 1][j], A[i + 1][j + 1], A[i][j + 1]], f = M.face(q, 'Canvas', {}); if (!f) continue; const c = q.reduce((s, v) => add(s, M.p[v]), [0, 0, 0]).map((x) => x / 4), away = [c[0], c[1] - lerp(y0, top, 0.4), 0]; if (dot(M.areaNormal(f), away) * out < 0) f.v.reverse(); fs.push(f); } M.shade(fs, 42); claim(fs, tent); };
      const O = rings(0), I = rings(0.02); for (const v of I[0]) M.p[v][2] -= 0.02; skin(O, 1); if (lod.detail) skin(I, -1);
      const end = (A, i, dir) => { const f = M.face([...A[i]], 'Canvas', {}); if (M.areaNormal(f)[2] * dir < 0) f.v.reverse(); claim([f], tent); };
      end(O, 0, 1); if (lod.detail) { end(I, 0, -1); const hem = []; for (let j = 0; j + 1 < prof.length; j++) { const f = M.face([O[n][j], O[n][j + 1], I[n][j + 1], I[n][j]], 'Canvas', {}); if (f && M.areaNormal(f)[2] > 0) f.v.reverse(); hem.push(f); } for (let i = 0; i < n; i++) for (const j of [0, prof.length - 1]) { const f = M.face([O[i][j], O[i + 1][j], I[i + 1][j], I[i][j]], 'Canvas', {}); if (f && M.areaNormal(f)[1] > 0) f.v.reverse(); hem.push(f); } claim(hem, tent); } else end(O, n, -1);
    }
  }
}
export const middleAxle = (d, Z) => Z.R + d.wheelRadius * 2 + 0.14;

/** A closed box: ambulance, delivery truck. Hollow, with two doors at the back. */
function boxBody(box, d, node, { w, y, L, mid, front, back, fine }) {
  const top = d.loadTop ?? Math.max(d.height + 0.35, y + 1.7), T = 0.045, h = top - y, cy = y + h / 2, part = node('Box', 'Body', [0, y, mid], { part: 'box' }), r = 0.05;
  space({ node, nodes: { size: 'Box' } }, 'Box', { w: w - T * 2, y, h: h - 0.06, z0: back + T, z1: front - T });
  for (const m of [1, -1]) box([m * (w / 2 - T / 2), cy, mid], [T, h - r, L], 'Paint', part);
  box([0, cy, front - T / 2], [w - T * 2, h - r, T], 'Paint', part);
  box([0, top - 0.03, mid], [w, 0.06, L], 'Paint', part, { chamfer: 0.045 });
  if (fine) for (const m of [1, -1]) { box([m * (w / 2 + 0.004), y + 0.03, mid], [0.02, 0.1, L], 'Trim', part); for (const z of [front - 0.03, back + 0.03]) box([m * (w / 2), cy, z], [0.022, h - 0.08, 0.05], 'Trim', part); }
  for (const [m, s] of [[1, 'L'], [-1, 'R']]) {
    const dw = w / 2 - T - 0.006, door = node(`Door_B${s}`, 'Body', [m * (w / 2 - T), y, back + T / 2], { hinge: { axis: [0, 1, 0], max: -m * 1.9 }, part: 'door' });
    box([m * (dw / 2 + 0.003), cy - 0.02, back + T / 2], [dw, h - 0.1, T], 'Paint', door);
    if (fine) { box([m * dw / 2, top - 0.42, back - 0.004], [dw * 0.6, 0.34, 0.012], 'GlassDark', door); box([m * 0.07, cy - 0.1, back - 0.012], [0.03, h * 0.55, 0.025], 'Chrome', door); }
    if (d.purpose === 'rescue') { box([m * (w / 2 + 0.003), y + h * 0.42, mid], [0.008, 0.16, L - 0.1], 'Paint2', part); box([m * dw / 2, y + h * 0.42, back - 0.002], [dw - 0.02, 0.16, 0.008], 'Paint2', door); }
  }
}

/** Oval tank with filler caps and a walkway. */
function tank(k, box, { w, y, L, mid, front, back, fine }) {
  const { M, lod, node, claim } = k, part = node('Tank', 'Body', [0, y, mid], { part: 'tank' }), rx = w * 0.47, ry = 0.56, cy = y + ry + 0.06, n = lod.detail ? 16 : 8; space({ node, nodes: { size: 'Tank' } }, 'Body', { w: rx * 2, y: cy - ry, h: ry * 2, z0: back + 0.06, z1: front - 0.06 }, { kind: 'tank', exact: true, open: false, fill: 0.85 });
  const at = (z, s) => Array.from({ length: n }, (_, i) => { const a = ((i + 0.5) / n) * Math.PI * 2, c = Math.cos(a), q = Math.sin(a), e = (Math.abs(c) ** 2.6 + Math.abs(q) ** 2.6) ** (-1 / 2.6); return M.loose([c * e * rx * s, cy + q * e * ry * s, z]); });
  const R = [[front - 0.04, 0.5], [front - 0.09, 0.86], [front - 0.17, 1], [back + 0.17, 1], [back + 0.09, 0.86], [back + 0.04, 0.5]].map(([z, s]) => at(z, s)), fs = [];
  for (let i = 0; i + 1 < R.length; i++) for (let j = 0; j < n; j++) { const q = (j + 1) % n; fs.push(M.face([R[i][j], R[i + 1][j], R[i + 1][q], R[i][q]], 'Paint', {})); }
  fs.push(M.face([...R[0]], 'Paint', {}), M.face([...R.at(-1)].reverse(), 'Paint', {}));
  if (M.areaNormal(fs[2 * n + Math.floor(n / 4)])[1] < 0) fs.forEach((f) => f.v.reverse()); // the top of the middle ring faces up
  M.shade(fs, 40); claim(fs, part);
  if (!fine) return;
  for (const t of [0.25, 0.5, 0.75]) claim(tube(k, [[0, cy + ry - 0.02, lerp(front, back, t)], [0, cy + ry + 0.07, lerp(front, back, t)]], 0.17, 'Trim', 10), part);
  for (const m of [1, -1]) box([m * (w / 2 - 0.1), y + 0.05, mid], [0.24, 0.03, L * 0.96], 'Trim', part);
  for (const t of [0.12, 0.88]) box([0, y + 0.08, lerp(front, back, t)], [w * 0.7, 0.16, 0.08], 'Trim', part);
}

/** Bolt-on wings over wheels that stand outside the body. */
export function wings(k) {
  if (k.d.fender) { prewar.fenders(Object.assign(k, { bedBetween: k.d.load && between(k.d) ? bedWidth(k.S, k.X, k.d) / 2 - 0.02 : 0 })); return; }
  if (k.d.wings === 'round') { fenders(k); return; }
  const { M, S, X, Z, d, lod, node, claim } = k;
  const R = d.wheelRadius, g = d.archGap, T = 0.028, top = R * 2 + g + 0.03;
  for (const [ax, zc] of d.load ? [['F', Z.F]] : [['F', Z.F], ['R', Z.R]]) for (const [m, s] of [[1, 'L'], [-1, 'R']]) {
    const arch = ax === 'F' ? X.archF : X.archR, face = S.band[arch + Math.round(lod.arch / 2)][0][0], xo = face - d.wheelInset + 0.02;
    const run = ax === 'F' ? [[R + g + 0.13, R * 1.25], [R * 0.95, top - 0.04], [R * 0.62, top], [-R * 0.55, top], [-R * 0.95, top - 0.07], [-R - g - 0.11, R * 0.95]] : [[R + g + 0.09, R * 1.0], [R * 0.95, top - 0.07], [R * 0.55, top], [-R * 0.6, top], [-R * 0.98, top - 0.07], [-R - g - 0.06, R * 1.05]];
    const xi = (z) => { let x = Infinity; for (const c of S.band.slice(X.noseEnd, X.tailEnd + 1)) if (Math.abs(c[2][2] - z) < 0.35) x = Math.min(x, c[2][0]); return Math.min(x, face) - 0.05; };
    const P = run.map(([z, y]) => [zc + z, y]), part = node(`Fender_${ax}${s}`, 'Body', [0, 0, 0], { part: 'fender' });
    const nrm = P.map((_, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l].map((v) => v * (b[0] < a[0] ? -1 : 1)); });
    const ring = P.map(([z, y], i) => { const [nz, ny] = nrm[i], a = xi(z); return [[a, y, z], [xo - 0.02, y, z], [xo, y - ny * 0.02, z - nz * 0.02], [xo, y - ny * (T + 0.035), z - nz * (T + 0.035)], [xo - 0.02, y - ny * T, z - nz * T], [a, y - ny * T, z - nz * T]].map((p) => M.loose(flip(p, m))); });
    const up = [], low = [];
    for (let i = 0; i + 1 < ring.length; i++) for (let k = 0; k < 5; k++) {
      const f = M.face([ring[i][k], ring[i][k + 1], ring[i + 1][k + 1], ring[i + 1][k]], k < 3 ? 'Paint' : 'Underbody', { side: m }); if (!f) continue;
      const c = f.v.reduce((q, v) => add(q, mul(M.p[v], 1 / f.v.length)), [0, 0, 0]), hub = [face * m * 0.8, R, zc], out = k === 1 || k === 2 ? [m, 0.3, 0] : sub(c, hub); if (dot(M.areaNormal(f), k < 3 ? out : mul(out, k === 3 ? 1 : -1)) * (k === 3 ? -1 : 1) < 0) f.v.reverse();
      (k < 3 ? up : low).push(f);
    }
    for (const [r, dir] of [[ring[0], ax === 'F' ? 1 : 1], [ring.at(-1), -1]]) { const f = M.face([...r], 'Paint', {}); if (f) { if (M.areaNormal(f)[2] * dir < 0) f.v.reverse(); up.push(f); } }
    M.shade(up, 38); M.shade(low, 38); claim(up, part); claim(low, part);
  }
}

/** Open cars: the house goes except the windscreen (a targa keeps everything behind its doors), raw edges get a rail, and a hoop stands behind the seats. */
export function openTop(k, lining) {
  const { M, S, X, d } = k, house = new Set(['roof', 'side', 'rear']), upTo = d.top === 'targa' ? X.B - X.A : Infinity, gone = (f) => { const p = f.tag.patch ?? f.tag.tone; return house.has(p) && (upTo === Infinity || (p === 'roof' ? f.tag.j < upTo : p === 'side' && f.tag.i < upTo)); };
  const inner = new Set(lining.faces.filter(([, from]) => from && gone(from)).map(([f]) => f));
  M.f = M.f.filter((f) => !gone(f) && !inner.has(f)); S.skin = S.skin.filter((f) => !gone(f)); lining.faces = lining.faces.filter(([f]) => !inner.has(f));
}
export function openRails(k, doors, tailPart) {
  const { S, X, d, lod, claim, node } = k, targa = d.top === 'targa', r = 0.02, seg = lod.detail > 1 ? (targa ? 5 : 6) : lod.detail ? 4 : 3;
  const inn = (p) => [Math.max(0, p[0] - 0.011), p[1], p[2]], belt = (a, b, m) => { const q = []; for (let c = a; c <= b; c++) q.push(flip(inn(S.band[c][6]), m)); return q; };
  for (const [m, s] of [[1, 'L'], [-1, 'R']]) {
    const spans = [[X.A, X.doorF, 'Body']]; let end = X.doorF;
    for (const [id, a, b] of doors) if (!targa || b <= X.B) { spans.push([a, b, `Door_${id}${s}`]); end = b; }
    if (!targa) spans.push([end, X.C, 'Body']);
    if (lod.detail) for (const [a, b, part] of spans) if (b > a) claim(tube(k, belt(a, b, m), r, 'Trim', seg), part);
  }
  const foot = S.deck.map((q) => q[0]), across = (P, lift = 0) => [...P].reverse().concat(P.slice(1).map((p) => flip(p, -1))).map((p) => add(p, [0, lift, 0]));
  if (!targa) claim(tube(k, across(foot), r, 'Trim', seg), tailPart);
  const thin = (P) => (lod.detail > 1 ? P : P.filter((_, i) => i % 2 === 0 || i === P.length - 1)), frame = thin(S.house[0]); for (const m of [1, -1]) claim(tube(k, frame.map((p) => flip(p, m)), 0.024, 'Paint', seg), 'Body');
  claim(tube(k, thin(across(S.roof.map((q) => q[0]))), 0.024, 'Paint', seg), 'Body');
  if (targa || !d.rollbar || !lod.detail) return;
  const seat = Math.min(S.topZ(X.B) - 0.05, S.topZ(X.doorF) - 1.25), w = Math.min(S.wellX, d.width / 2 - 0.16), y0 = S.floorY, y1 = d.height - 0.06, cage = node('Rollbar', 'Body', [0, y0, seat], { part: 'cage' });
  const hoop = (z) => [[w, y0, z], [w, y1 - 0.16, z], [w - 0.05, y1 - 0.04, z], [w - 0.17, y1, z], [-w + 0.17, y1, z], [-w + 0.05, y1 - 0.04, z], [-w, y1 - 0.16, z], [-w, y0, z]];
  claim(tube(k, hoop(seat), 0.026, 'Trim', seg), cage);
  for (const m of [1, -1]) {
    const hdr = S.roof.at(-1)[0]; claim(tube(k, [[m * (w - 0.12), y1 - 0.01, seat], [m * Math.min(w - 0.1, hdr[0] - 0.06), hdr[1] - 0.03, hdr[2] - 0.02]], 0.022, 'Trim', seg), cage);
    claim(tube(k, [[m * (w - 0.02), y1 - 0.08, seat], [m * (w - 0.02), S.band[X.C][6][1] - 0.12, Math.max(foot[0][2] + 0.1, seat - 0.95)]], 0.022, 'Trim', seg), cage);
  }
}

/** Point on a lid grid (hood, deck) at u across (0 centre, in cells) and v along (0..1), with its slope. */
export const onLid = (P, u, v) => {
  const n = P[0].length - 1, j = Math.min(n - 1, Math.floor(v * n)), t = v * n - j, i = Math.min(P.length - 2, Math.floor(u)), s = u - i;
  const at = (q) => mix(P[i][q], P[i + 1][q], s), p = mix(at(j), at(j + 1), t), z = norm(sub(at(j), at(j + 1))); if (z[2] < 0) z.splice(0, 3, ...mul(z, -1));
  const zz = norm([0, z[1], z[2]]); return { p, frame: { x: [1, 0, 0], y: [0, zz[2], -zz[1]], z: zz } };
};
export function scoop({ M, S, d, claim }) {
  const big = d.scoop === 'big', q = onLid(S.hood, 0, big ? 0.56 : 0.66), w = big ? 0.29 : 0.2, l = big ? 0.34 : 0.2, h = big ? 0.085 : 0.05, F = q.frame, at = (x, y, z) => add(q.p, add(mul(F.x, x), add(mul(F.y, y), mul(F.z, z))));
  const a = [at(-w, -0.04, l), at(w, -0.04, l), at(w * 0.9, h, l - 0.03), at(-w * 0.9, h, l - 0.03)], b = [at(-w * 0.94, -0.04, -l), at(w * 0.94, -0.04, -l), at(w * 0.86, 0.004, -l), at(-w * 0.86, 0.004, -l)];
  const m = [at(-w * 0.95, -0.04, 0), at(w * 0.95, -0.04, 0), at(w * 0.87, h * 0.96, 0.05), at(-w * 0.87, h * 0.96, 0.05)], side = (P, Q) => [0, 1, 2, 3].map((i) => [P[i], P[(i + 1) % 4], Q[(i + 1) % 4], Q[i]]);
  const fs = M.solid([a, b, ...side(a, m), ...side(m, b)], 'Paint', {}, 30); claim(fs, 'Hood');
  claim(M.box(at(0, h * 0.48, l - 0.012), [w * 1.62, h * 0.62, 0.012], 'Trim', {}), 'Hood');
}
/** Slats over an engine in the back. */
export function louvres({ M, S, d, claim }, part) {
  const n = 6, a = 0.14, b = 0.74, dl = Math.abs(S.deck[0].at(-1)[2] - S.deck[0][0][2]);
  const across = [-1.8, -1, 0, 1, 1.8], half = dl * ((b - a) / n) * 0.3;
  for (let i = 0; i < n; i++) { const v = lerp(a, b, i / (n - 1)), path = across.map((u) => ({ p: flip(onLid(S.deck, Math.abs(u), v).p, Math.sign(u) || 1), n: [0, 0, 1] })); claim(M.sweep(path, [[-half, -0.012], [half, -0.012], [half, 0.012], [-half, 0.012]], 'Trim', {}, 0), part); }
}
export function spoiler(k, part) {
  const { M, S, X, d, claim } = k, row = []; for (let c = S.last; c >= X.tailCorner; c--) row.push(S.band[c][6]);
  if (d.wing === 'lip') { const pts = [...row].reverse().map((p) => flip(p, -1)).concat(row.slice(1)).map((p) => ({ p: add(p, [0, -0.004, 0.03]), n: [0, 0, -1] })); claim(M.sweep(pts, [[-0.09, 0], [0.012, 0], [0.024, 0.055], [0.008, 0.058]], 'Paint', {}, 25), part); return; }
  const w = d.width * 0.45, y = S.band[S.last][6][1] + 0.15, z = Z(S) + 0.13;
  for (const m of [1, -1]) claim(M.box([m * w * 0.72, y - 0.08, z + 0.02], [0.04, 0.2, 0.2], 'Paint', {}), part);
  claim(M.box([0, y + 0.012, z - 0.01], [w * 2, 0.04, 0.32], 'Paint', {}, { frame: { x: [1, 0, 0], y: norm([0, 1, 0.1]), z: norm([0, -0.1, 1]) } }), part);
  for (const m of [1, -1]) claim(M.box([m * w, y, z], [0.03, 0.1, 0.33], 'Paint', {}), part);
}
const Z = (S) => S.z.tail;

/** Air for an engine behind the seats: the flank between door and rear wheel opens up, with strakes across it. */
export function intakes({ M, S, X, d, lod, claim, pick }) {
  for (const m of [1, -1]) {
    const cells = pick((p, i, j, sd) => p === 'band' && sd === m && i > X.B && i < X.doorE && (j === 2 || j === 3)); if (!cells.length) continue;
    const ring = M.inset(cells, 0.012, 0.016, 'Trim', 'Trim'); claim(ring, 'Body'); ring.forEach((f) => S.skin.push(f)); for (const f of cells) f.mat = 'Trim';
    if (lod.detail > 1) for (let i = 0; i < 4; i++) { const r = lerp(2.15, 3.85, i / 3), path = [0.06, 0.5, 0.94].map((t) => { const q = S.bandAt(lerp(X.B + 1, X.doorE, t), r, m); return { p: q.p, n: norm([q.n[0], 0, q.n[2]]) }; }); claim(M.sweep(path, [[-0.012, -0.012], [0.006, -0.005], [0.006, 0.008], [-0.012, 0.012]], 'Paint', {}), 'Body'); }
  }
}

/** What sets one truck cab apart from the next: ribs or a black panel under the windscreen, a sun visor, wipers. */
export function truckFace(k, sink) {
  const { M, S, d, lod, claim, pick, node } = k; if (!lod.detail) return;
  const strip = (r, c1, profile, mat) => { const path = []; for (let c = -c1; c <= c1 + 1e-6; c += 1) { const q = S.bandAt(Math.abs(c), r, c < 0 ? -1 : 1); path.push({ p: q.p, n: norm([q.n[0], 0, q.n[2]]) }); } claim(M.sweep(path, profile, mat, {}, 0), 'Grille'); };
  if (d.front === 'ribs' && lod.detail > 1) for (let i = 0; i < 4; i++) strip(lerp(4.2, 4.95, i / 3), 3, [[-0.01, -0.022], [0.012, -0.014], [0.012, 0.014], [-0.01, 0.022]], 'Paint');
  if (d.front === 'panel') { sink(pick((p, i, j) => p === 'band' && i < 4 && j === 4), 0.03, 0.012, 'Trim', 'Trim', 'Grille'); if (lod.detail > 1) strip(4.5, 1, [[-0.02, -0.014], [0.012, -0.014], [0.012, 0.014], [-0.02, 0.014]], d.trim === 'Chrome' ? 'Chrome' : 'Rim'); }
  const edge = S.roof.map((c) => c[0]), foot = S.hood.map((c) => c.at(-1)), both = (line) => [...line.slice(1).reverse().map((p) => flip(p, -1)), ...line];
  if (d.visor === 'visor') { const w = edge.at(-1)[0]; claim(M.sweep(both(edge.slice(0, -1)).map((p) => ({ p, n: [0, 0, 1], s: 1 - 0.25 * Math.abs(p[0] / w) ** 3 })), [[-0.05, 0.012], [0.02, 0.036], [0.3, -0.05], [0.29, -0.068], [0.02, 0.014], [-0.05, -0.01]], 'Trim', {}, 30), node('Visor', 'Body', [0, 0, 0], { part: 'visor' })); }
  if (lod.detail > 1) { // wipers, parked
    const at = (line, x) => { let i = 0; while (i < line.length - 2 && line[i + 1][0] < Math.abs(x)) i++; const t = clamp((Math.abs(x) - line[i][0]) / (line[i + 1][0] - line[i][0]), 0, 1), p = mix(line[i], line[i + 1], t); return [x, p[1], p[2]]; };
    const old = d.wings === 'round', on = (x, u) => { const v = old ? 0.84 - u * 1.3 : u, p = mix(at(foot, x), at(edge, x), v); return add(p, [0, 0, 0.03 + d.screenCurve * 4 * v * (1 - v)]); }, w = foot.at(-1)[0], part = node('Wipers', 'Body', [0, 0, 0], { part: 'wiper' });
    for (const x of [0.52, -0.16]) { claim(tube(k, [on(x * w, 0.03), on((x - 0.2) * w, 0.17)], 0.009, 'Trim', 4), part); claim(tube(k, [on((x + 0.02) * w, 0.1), on((x - 0.42) * w, 0.23)], 0.008, 'Rubber', 4), part); }
  }
}

/** A scoop on the cab roof that lifts the wind over a tall load. */
export function deflector({ M, S, d, claim, node }) {
  const part = node('Kit_Deflector', 'Body', [0, 0, 0], { part: 'kit' }), z0 = S.z.RF - 0.25, z1 = S.z.RR + 0.08, w = S.roofX((z0 + z1) / 2) * 0.86, h = clamp((z0 - z1) * 0.5, 0.25, 0.7), n = 4, ring = (x, t) => Array.from({ length: n + 1 }, (_, i) => { const u = i / n, z = lerp(z0, z1, u); return [x * lerp(0.82, 1, u), S.roofY(z) + 0.015 + h * Math.sin((u * Math.PI) / 2) ** 1.4 * t, z]; });
  const L = ring(w, 1), R = ring(-w, 1), l = ring(w, 0).map(([x, y, z]) => [x, y - 0.03, z]), r = ring(-w, 0).map(([x, y, z]) => [x, y - 0.03, z]), polys = [[l[n], L[n], R[n], r[n]], [l[0], L[0], R[0], r[0]]];
  for (let i = 0; i < n; i++) polys.push([L[i], L[i + 1], R[i + 1], R[i]], [l[i], l[i + 1], L[i + 1], L[i]], [r[i], r[i + 1], R[i + 1], R[i]], [l[i], l[i + 1], r[i + 1], r[i]]);
  claim(M.solid(polys, 'Paint', {}, 35), part);
}

/** Two amber lamps for anything slow, wide or digging. */
export function beacons(k, y, z, rw) {
  const part = k.node('Kit_Beacons', 'Body', [0, 0, 0], { part: 'kit' });
  for (const m of [1, -1]) { k.claim(tube(k, [[m * rw * 0.68, y - 0.03, z], [m * rw * 0.68, y + 0.05, z]], 0.075, 'Trim', 8), part); k.claim(tube(k, [[m * rw * 0.68, y + 0.05, z], [m * rw * 0.68, y + 0.16, z], [m * rw * 0.68, y + 0.185, z]], [0.06, 0.058, 0.03], 'LightIndicator', 8), part); }
}

/** A loudspeaker you can hear in the next county. */
export function speaker(k, y, z) {
  const part = k.node('Kit_Speaker', 'Body', [0, 0, 0], { part: 'kit' }), c = y + 0.33;
  k.claim(k.M.box([0, y + 0.03, z], [0.5, 0.05, 0.4], 'Trim', {}), part); for (const m of [1, -1]) k.claim(k.M.box([m * 0.17, y + 0.17, z], [0.04, 0.26, 0.05], 'Trim', {}), part);
  k.claim(tube(k, [[0, c, z - 0.42], [0, c, z - 0.2], [0, c, z + 0.05], [0, c, z + 0.26], [0, c, z + 0.4]], [0.1, 0.1, 0.13, 0.22, 0.36], 'Rim', k.lod.detail > 1 ? 14 : 8, true), part);
  k.claim(k.M.box([0, c, z + 0.4], [0.4, 0.4, 0.01], 'Trim', {}, { chamfer: 0.12 }), part);
}

/** Spare wheel on the tail: an ordinary wheel, turned to face backwards. */
export function spare({ M, S, X, d, wheel, node, claim, lod }, part) {
  const y = Math.min(d.tailY - 0.05, Math.max(d.wheelRadius + d.clearance, d.tailY - d.wheelRadius * 0.55)), at = [d.spareX ?? 0, y, S.z.tail - d.tyreWidth / 2 - 0.05];
  node('Spare', part, at, { part: 'spare' }); const n = M.f.length; wheel([0, 0, 0], 1, 'Spare');
  const turn = ([x, q, z]) => [z, q, -x], seen = new Set();
  for (const f of M.f.slice(n)) { if (f.n) f.n = f.n.map(turn); for (const v of f.v) if (!seen.has(v)) { seen.add(v); M.p[v] = add(turn(M.p[v]), at); } }
  if (lod.detail) claim(M.box(add(at, [0, 0, 0.1]), [0.26, 0.2, d.tyreWidth + 0.02], 'Trim', {}), part);
}

/** Small army habits: a post down the middle of a flat windscreen, a ring on the roof. */
export function bodyDetails(k) {
  const { S, d, lod, claim } = k; if (!lod.detail) return;
  if (d.splitScreen) claim(tube(k, [S.hood[0].at(-1), d.softGlass ? mix(S.hood[0].at(-1), S.roof[0][0], 0.73) : S.roof[0][0]].map((p, i) => add(p, [0, i ? 0.0 : 0.01, 0.012])), d.softGlass ? 0.015 : 0.024, (d.top === 'canvas' && !d.field) || d.softGlass ? 'Trim' : 'Paint', 4), 'Body');
  if (d.roofRing) { const z = lerp(S.z.RF, S.z.RR, 0.5), n = lod.detail > 1 ? 16 : 8, y = S.roofY(z); claim(tube(k, Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * Math.PI * 2; return [Math.sin(a) * 0.4, y + 0.012, z + Math.cos(a) * 0.4]; }), 0.022, 'Trim', 4, false), 'Body'); }
}
