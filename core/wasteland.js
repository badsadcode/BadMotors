/**
 * After the end of the world: what people weld, bolt and tie to a car when nobody sells parts any more.
 * Every piece is an option (presets.js) that works on any car or truck; the Wasteland job and the characters in models.js switch them on.
 * Car.js calls rig() for the wheels, kit() for the bolt-ons and strip() for what has gone missing. Same toolbox `k` as extras.js.
 */
import { add, sub, mul, dot, cross, norm, lerp, mix, clamp } from './mesh.js';
import { tube } from './parts.js';
import { onLid } from './extras.js';

const SIDES = [[1, 'L'], [-1, 'R']], flip = (p, m) => [p[0] * m, p[1], p[2]];

/** Where the wheels go when they no longer fit under the car. `lift` raises everything but the wheels (pack.js does it, by moving pivots). */
export function rig(d, S, zc, own) {
  if (d.load || (!d.lift && d.oversize === 1)) return own;
  const R = d.wheelRadius * d.oversize, W = d.tyreWidth * d.oversize ** 1.15, y = R - d.lift, near = S.band.slice(S.idx.noseEnd, S.idx.tailEnd + 1).filter((c) => Math.abs(c[1][2] - zc) < R + 0.1), Ra = d.wheelRadius + d.archGap;
  const reach = Math.sqrt(Math.max(0, R * R - (d.clearance + d.sill - y) ** 2)), clear = y + R < d.wheelRadius + Ra - 0.01 && (y + R < d.clearance || reach < Ra - 0.02); // still under its arch?
  const inner = clear ? Math.max(own.x - own.W / 2 - (W - own.W), S.wellX + 0.02) : Math.max(...near.flatMap((c) => c.filter((p) => p[1] < y + R + 0.05).map((p) => p[0])), 0.4) + 0.02;
  return { x: inner + W / 2, y, R, W };
}

/** A live axle with links and coils, so a lifted car stands on something. */
export function axles(k, hubs) {
  const { M, S, d, lod, claim, node } = k; if (d.load || (!d.lift && d.oversize === 1)) return; const seg = lod.detail > 1 ? 7 : 4;
  for (const [ax, h] of Object.entries(hubs)) {
    const { x, y, z, W } = h, part = node(`Axle_${ax}`, 'Body', [0, y, z], { part: 'axle' }), w = x - W / 2, inn = Math.min(S.wellX - 0.06, w - 0.12), top = S.floorY + 0.02;
    claim(tube(k, [[-w, y, z], [w, y, z]], 0.05, 'Mechanical', seg), part); if (!lod.detail) continue; claim(M.box([d.oversize > 1 ? 0.12 : 0, y, z], [0.26, 0.27, 0.3], 'Mechanical', {}, { chamfer: 0.08 }), part);
    if (top - y < 0.12) continue; const run = Math.sign(ax === 'F' ? -1 : 1);
    for (const m of [1, -1]) {
      claim(tube(k, [[m * inn, y - 0.04, z], [m * inn * 0.72, top, z + run * 0.62]], 0.026, 'Mechanical', seg), part);
      if (lod.detail > 1) { const n = 7; claim(tube(k, Array.from({ length: n * 2 + 1 }, (_, i) => [m * inn * 0.86, lerp(y + 0.05, top, i / (n * 2)), z]), Array.from({ length: n * 2 + 1 }, (_, i) => (i % 2 ? 0.062 : 0.04)), 'Scrap', 8), part); claim(tube(k, [[m * inn * 1.02, y, z - run * 0.1], [m * inn * 0.86, top, z - run * 0.2]], 0.022, 'Chrome', 5), part); }
    }
  }
}

/** Tractor bars: two rows of slanted lugs that meet in the middle, like an open V. */
export function lugs({ M, lod, claim }, hub, m, part, R, W) {
  if (!lod.detail) return; const n = lod.detail > 1 ? 13 : 8, h = R * 0.085, w = W / 2, r0 = R - h - 0.006, at = (x, a, r) => add(hub, [x, Math.cos(a) * r, Math.sin(a) * r]);
  for (const s of [1, -1]) for (let i = 0; i < n; i++) {
    const a = ((i + (s > 0 ? 0 : 0.5)) / n) * Math.PI * 2, skew = 0.26, t = 0.105, ring = (x, c, tw, top, base = r0) => [at(x, c - tw, base), at(x, c + tw, base), at(x, c + tw * 0.72, top), at(x, c - tw * 0.72, top)];
    const A = ring(-s * w * 0.1, a, t, R), B = ring(s * w * 1.035, a + skew, t * 1.15, R - 0.012, R * 0.8); claim(M.solid([A, B, ...A.map((_, j) => { const q = (j + 1) % 4; return j ? [A[j], A[q], B[q], B[j]] : null; }).filter(Boolean)], 'Rubber', {}), part);
  }
}

/** Mud tyres: thick blocks from the middle out over the shoulder, left and right in turn. */
export function blocks({ M, d, lod, claim }, hub, m, part, R, W) {
  if (!lod.detail) return; const n = lod.detail > 1 ? (d.field ? 8 : 12) : 6, w = W / 2, r0 = R * 0.915, t = Math.PI / n * 0.56, at = (x, a, r) => add(hub, [x, Math.cos(a) * r, Math.sin(a) * r]);
  for (const s of [1, -1]) for (let i = 0; i < n; i++) {
    const a = ((i + (s > 0 ? 0 : 0.5)) / n) * Math.PI * 2, ring = (x, q, top, c = 0) => [at(x, a + c - t * q, r0), at(x, a + c + t * q, r0), at(x, a + c + t * q * 0.84, top), at(x, a + c - t * q * 0.84, top)];
    const A = ring(-s * w * 0.14, 0.8, R), B = ring(s * w * 0.84, 1.05, R - 0.004, 0.05), e = [-1, 1].map((q) => at(s * w * 1.035, a + 0.06 + q * t * 0.95, R * 0.8));
    claim(M.solid([A, [A[2], A[3], B[3], B[2]], [A[0], A[3], B[3], B[0]], [A[1], A[2], B[2], B[1]], [B[2], B[3], e[0], e[1]], [B[0], B[3], e[0]], [B[1], B[2], e[1]]], 'Rubber', {}), part);
  }
}

/** What's gone: glass, hood, lamps, mirrors, back bumper. Far away the holes are just dark. */
export function strip({ M, d, lod }) {
  const moulded = d.bumper === 'body' || d.bumper === 'plastic', gone = new Set(lod.open ? ['Hood', 'Mirror_L', 'Mirror_R'] : ['Mirror_L', 'Mirror_R']); if (!moulded) { gone.add('Bumper_Rear'); if (d.ram !== 'none') gone.add('Bumper_Front'); }
  M.f = M.f.filter((f) => !gone.has(f.part) && !(lod.open && f.mat === 'Glass') && f.mat !== 'Plate');
  for (const f of M.f) { if (/^Light(Head|Tail|Ind|Rev)/.test(f.mat)) f.mat = 'LensDead'; if (!lod.open && (f.mat === 'Glass' || f.part === 'Hood')) f.mat = 'Trim'; }
}

export function kit(k, nodes) {
  const { M, S, X, Z, d, lod, claim, node } = k; if (!lod.detail && d.ram === 'none' && d.armour === 'none') return;
  const fine = lod.detail > 1, seg = fine ? 7 : 4, kitNode = (n) => node('Kit_' + n, 'Body', [0, 0, 0], { part: 'kit' }), door = (s) => (nodes.has(`Door_F${s}`) ? `Door_F${s}` : 'Body'), loaded = !!d.load, isPickup = !!d.cab;
  const spike = (p, dir, len, part, r = 0.026, mat = 'Scrap') => claim(tube(k, [p, add(p, mul(norm(dir), len))], [r, 0.003], mat, fine ? 6 : 4), part);
  const colZ = (c) => S.topZ(c), hoodLen = S.hood[0][0][2] - S.hood[0].at(-1)[2];

  // ---- ram: a welded plough on two stout arms ---------------------------------------------------------------------------
  if (d.ram !== 'none') {
    const part = kitNode('Ram'), w = d.width * 0.47, y0 = d.clearance + 0.02, y1 = Math.max(y0 + 0.24, d.lampBottom - 0.03), z = Z.nose + 0.1, tip = 0.2, T = 0.03, lean = 0.07;
    for (const m of [1, -1]) { // two plates that meet in a prow
      const P = (o) => [[0, y0, z + tip + lean + o], [m * w, y0, z - 0.06 + lean + o], [m * w * 0.96, y1, z - 0.06 + o], [0, y1, z + tip + o]], A = P(0), B = P(-T); claim(M.solid([A, B, ...A.map((_, i) => { const j = (i + 1) % 4; return [A[i], A[j], B[j], B[i]]; })], 'Scrap', {}), part);
      if (lod.detail) { claim(tube(k, [[m * w * 0.52, (y0 + y1) / 2, z + 0.03], [m * w * 0.46, (y0 + y1) / 2, z - 0.55]], 0.045, 'Mechanical', seg), part); claim(tube(k, [[0, y1, z + tip - 0.01], [m * w * 0.97, y1, z - 0.07]], 0.032, 'Mechanical', seg), part); }
      if (fine) for (const t of [0.3, 0.62, 0.92]) claim(M.box(mix([0, (y0 + y1) / 2, z + tip + lean / 2 + 0.012], [m * w * 0.98, (y0 + y1) / 2, z - 0.06 + lean / 2 + 0.012], t), [0.035, (y1 - y0) * 0.92, 0.025], 'Mechanical', {}), part);
      if (d.ram === 'spiked' && lod.detail) for (const t of fine ? [0.08, 0.36, 0.64, 0.92] : [0.2, 0.8]) spike(mix([0, y1 - 0.09, z + tip + 0.01], [m * w * 0.97, y1 - 0.09, z - 0.05], t), [m * 0.28, 0.05, 1], 0.24, part, 0.032);
    }
  }
  if (!lod.detail) { if (d.armour !== 'none') flank(true); return; }

  // ---- armour: grilles over the windows, plates on the flanks ------------------------------------------------------------
  function sheet(m, c0, c1, r0, r1, part, mat = 'Scrap', out = 0.016, cut = [0, 0, 0, 0]) { // follows the flank; `cut` nibbles the corners
    const nc = 3, nr = 2, pt = (i, j, o) => { const u = i / nc, v = j / nr, c = lerp(c0, c1, u), slip = lerp(lerp(cut[0], cut[1], u), lerp(cut[2], cut[3], u), v), q = S.bandAt(c, clamp(lerp(r0, r1, v) + slip, 0.1, 5.9), m); return add(q.p, mul(q.n, o)); };
    const A = Array.from({ length: nc + 1 }, (_, i) => Array.from({ length: nr + 1 }, (_, j) => pt(i, j, out + 0.012))), B = Array.from({ length: nc + 1 }, (_, i) => Array.from({ length: nr + 1 }, (_, j) => pt(i, j, out - 0.02))), polys = [];
    for (let i = 0; i < nc; i++) { for (let j = 0; j < nr; j++) polys.push([A[i][j], A[i + 1][j], A[i + 1][j + 1], A[i][j + 1]]); for (const j of [0, nr]) polys.push([A[i][j], A[i + 1][j], B[i + 1][j], B[i][j]]); } for (const i of [0, nc]) for (let j = 0; j < nr; j++) polys.push([A[i][j], A[i][j + 1], B[i][j + 1], B[i][j]]);
    claim(M.solid(polys, mat, {}, 25), part);
    if (fine) for (const [i, j] of [[0, 0], [nc, 0], [0, nr], [nc, nr]]) { const u = lerp(0.07, 0.93, i / nc), v = lerp(0.12, 0.88, j / nr), slip = lerp(lerp(cut[0], cut[1], u), lerp(cut[2], cut[3], u), v), q = S.bandAt(lerp(c0, c1, u), clamp(lerp(r0, r1, v) + slip, 0.1, 5.9), m); claim(M.box(add(q.p, mul(q.n, out + 0.015)), [0.026, 0.026, 0.014], 'Mechanical', {}, { frame: { z: q.n, x: norm(cross([0, 1, 0], q.n)), y: cross(q.n, norm(cross([0, 1, 0], q.n))) } }), part); }
  }
  function flank(far = false) {
    for (const [m, s] of SIDES) {
      sheet(m, X.doorF + 0.12, X.B - 0.12, 1.5, 4.5, far ? 'Body' : door(s), 'Scrap', 0.016, m > 0 ? [0, 0.35, 0, -0.5] : [0.3, 0, -0.35, 0.1]);
      if (far || loaded || isPickup) continue; const a = X.B + 0.15, b = X.doorE - 0.1; if (b - a > 0.8) sheet(m, a, b, 1.7, 4.7, d.doors === 4 && !d.panelVan && nodes.has(`Door_R${s}`) ? `Door_R${s}` : 'Body', m > 0 ? 'Mechanical' : 'Scrap', 0.02, m > 0 ? [0.2, 0, 0, -0.3] : [0, 0.4, -0.2, 0]);
    }
  }
  if (d.armour === 'plates' || d.armour === 'full') {
    flank();
    const bars = (line, n, part, r) => { for (let i = 0; i < n; i++) claim(tube(k, line((i + 0.5) / n), r, 'Mechanical', fine ? 4 : 3), part); };
    if (!/open|targa/.test(d.top)) for (const [m, s] of SIDES) { const cs = []; for (let c = X.doorF; c <= X.B; c++) cs.push(S.house[c - X.A]); bars((v) => cs.map((h, i) => { const q = mix(h[1], h[3], v), e = i === 0 ? 0.03 : i === cs.length - 1 ? -0.03 : 0; return [m * (q[0] + 0.028), q[1], q[2] - e]; }), fine ? 5 : 3, door(s), 0.011); }
    const foot = S.hood.map((c) => c.at(-1)), edge = S.roof.map((c) => c[0]), whole = (v, o) => { const L = foot.map((p, i) => { const q = mix(p, edge[i], v); return [q[0] * 0.96, q[1], q[2] + o + d.screenCurve * 4 * v * (1 - v)]; }); return [...L.slice(1).reverse().map((p) => flip(p, -1)), ...L]; };
    const cage = kitNode('ScreenGuard'); bars((v) => whole(lerp(0.12, 0.92, v), 0.05), 3, cage, 0.013); for (const x of fine ? [-0.8, -0.4, 0, 0.4, 0.8] : [0]) { const at = (v) => { const L = whole(v, 0.055), t = ((x + 1) / 2) * (L.length - 1), i = Math.min(L.length - 2, Math.floor(t)); return mix(L[i], L[i + 1], t - i); }; claim(tube(k, [at(0.03), at(0.5), at(0.97)], 0.011, 'Mechanical', fine ? 4 : 3), cage); }
  }
  // ---- cage: tubes on the outside, nose to tail ---------------------------------------------------------------------------
  if ((d.armour === 'cage' || d.armour === 'full') && !/open|targa/.test(d.top)) {
    const part = kitNode('Cage'), r = 0.027, side = (m) => { const F = S.house[0], hood = S.band[Math.round(lerp(S.nF, X.A, 0.25))][6], last = S.house.at(-1), o = 0.05; return [[hood[0] + 0.01, hood[1] + 0.02, hood[2]], [F[0][0] + 0.015, F[0][1] + 0.09, F[0][2] + 0.03], [F[4][0] + o, F[4][1] + o, F[4][2] + 0.02], [last[4][0] + o, last[4][1] + o, last[4][2]], [last[0][0] + 0.015, last[0][1] + 0.03, last[0][2] - 0.04]].map((p) => flip(p, m)); };
    const L = side(1), R = side(-1); for (const line of [L, R]) claim(tube(k, line, r, 'Scrap', seg), part);
    const over = (a, b, lift = 0) => claim(tube(k, [a, [0, Math.max(a[1], S.roofY(a[2]) + 0.045) + lift, a[2]], b], r * 0.9, 'Scrap', seg), part); over(L[2], R[2]); over(L[3], R[3]); const M1 = mix(L[2], L[3], 0.5), M2 = mix(R[2], R[3], 0.5); M1[1] = M2[1] = Math.max(M1[1], S.roofY(M1[2]) + 0.01); over(M1, M2);
    if (fine) for (const [a, b] of [[L[2], M2], [R[2], M1]]) claim(tube(k, [add(a, [0, 0.01, 0]), [(a[0] + b[0]) / 2, S.roofY((a[2] + b[2]) / 2) + 0.05, (a[2] + b[2]) / 2], b], 0.018, 'Scrap', 5), part);
  }

  // ---- spikes ------------------------------------------------------------------------------------------------------------
  if (d.spikes !== 'none') {
    const part = kitNode('Spikes'); if (!/open|targa/.test(d.top)) { const edge = S.roof.map((c) => c[0]), n = fine ? 7 : 3; for (let i = 0; i < n; i++) { const x = lerp(-0.86, 0.86, i / (n - 1)) * edge.at(-1)[0]; let j = 0; while (j < edge.length - 2 && edge[j + 1][0] < Math.abs(x)) j++; const p = mix(edge[j], edge[j + 1], clamp((Math.abs(x) - edge[j][0]) / (edge[j + 1][0] - edge[j][0]), 0, 1)); spike([x, p[1] - 0.012, p[2] - 0.05], [x * 0.35, 0.75, 0.55], 0.17, part, 0.022); } }
    for (const m of [1, -1]) for (const t of fine ? [0.1, 0.32, 0.54, 0.76] : [0.3]) { const c = lerp(X.B + 0.2, X.C, t), p = S.band[Math.round(c)][6]; if (!loaded && !isPickup && !d.panelVan) spike([m * (p[0] - 0.02), p[1] - 0.03, colZ(Math.round(c))], [m, 0.55, 0], 0.15, part, 0.02); }
  }

  // ---- a blower that never fitted under the hood ---------------------------------------------------------------------------
  if (d.blower !== 'none' && d.engineAt !== 'rear' && hoodLen > 0.55) {
    const on = d.shell === 'stripped' ? 'Body' : 'Hood', q = onLid(S.hood, 0, 0.52), c = q.p, part = node('Kit_Blower', on, nodes.get(on).pivot, { part: 'kit' }), y = c[1], z = c[2], b = (p, s, mat, o) => claim(M.box(p, s, mat, {}, o), part);
    b([0, y + 0.03, z], [0.34, 0.12, 0.5], 'Mechanical', { chamfer: 0.02 }); b([0, y + 0.15, z], [0.29, 0.15, 0.46], 'Chrome', { chamfer: 0.05 }); if (fine) for (const t of [-0.32, -0.11, 0.11, 0.32]) b([0, y + 0.155, z + t * 0.46], [0.315, 0.165, 0.022], 'Chrome', { chamfer: 0.05 });
    b([0, y + 0.25, z - 0.02], [0.24, 0.06, 0.36], 'Trim'); // the scoop flares towards the front
    const ring = (w, h0, h1, zz) => [[-w, y + h0, zz], [w, y + h0, zz], [w * 0.92, y + h1, zz], [-w * 0.92, y + h1, zz]], A = ring(0.2, 0.28, 0.45, z + 0.2), B = ring(0.15, 0.28, 0.38, z - 0.2); claim(M.solid([A, B, ...A.map((_, i) => { const j = (i + 1) % 4; return [A[i], A[j], B[j], B[i]]; })], 'Paint', {}), part);
    for (const x of fine ? [-0.115, 0, 0.115] : [0]) claim(tube(k, [[x, y + 0.365, z + 0.195], [x, y + 0.365, z + 0.212]], fine ? 0.05 : 0.09, 'LightTail', fine ? 10 : 6), part);
    for (const [yy, r] of [[0.16, 0.085], [0.0, 0.06]]) claim(tube(k, [[0, y + yy, z + 0.24], [0, y + yy, z + 0.31]], r, 'Mechanical', fine ? 10 : 6), part); b([0, y + 0.08, z + 0.275], [0.15, 0.17, 0.045], 'Rubber');
  }

  // ---- pipes out of the front wings, along the sills ------------------------------------------------------------------------
  if (d.pipes !== 'none' && !loaded) for (const [m, s] of SIDES) {
    const part = kitNode(`Pipes_${s}`), a = X.archF + lod.arch + 0.15, z0 = S.bandAt(a, 2, m).p[2], zEnd = Z.R + d.wheelRadius + d.archGap + 0.1, out = Math.max(...[a, X.doorF, X.B].map((c) => Math.max(S.bandAt(c, 1).p[0], S.bandAt(c, 2).p[0]))) + 0.055, y = d.clearance + 0.07, n = fine ? 4 : 2, stop = Math.max(zEnd, z0 - 2.4);
    if (z0 - stop < 0.5) continue; claim(tube(k, [[m * out, y, z0 - 0.02], [m * out, y, stop + 0.28], [m * (out + 0.03), y + 0.05, stop + 0.12], [m * (out + 0.09), y + 0.13, stop]], [0.045, 0.05, 0.05, 0.056], 'Chrome', fine ? 9 : 5), part);
    for (let i = 0; i < n; i++) { const q = S.bandAt(a, 2.9, m).p, z = z0 - 0.04 - i * 0.085, p = [m * (q[0] - 0.03), Math.max(y + 0.14, q[1]), z]; claim(tube(k, [p, [m * (out + 0.02), p[1] - 0.01, z - 0.03], [m * (out + 0.015), lerp(p[1], y, 0.6), z - 0.07], [m * out, y, z - 0.12]], 0.024, 'Mechanical', fine ? 6 : 4), part); }
  }

  // ---- up top ---------------------------------------------------------------------------------------------------------------
  const zr = lerp(Z.RF, Z.RR, 0.42), roof = S.roofY(zr);
  if (d.topper === 'harpoon' && (d.top === 'hard' || isPickup)) {
    const bed = isPickup && !loaded, z = bed ? lerp(S.z.RR, Z.tail, 0.42) : zr, y0 = bed ? d.tailY - 0.45 : roof - 0.02, y = Math.max(roof, y0) + (bed ? 0.16 : 0.34), part = node('Kit_Harpoon', 'Body', [0, y, z], { part: 'kit', spin: { axis: [0, 1, 0] } }), stand = kitNode('HarpoonStand');
    claim(tube(k, [[0, y0, z], [0, y - 0.08, z]], 0.055, 'Mechanical', seg), stand); claim(tube(k, [[0, y0, z], [0, y0 + 0.035, z]], bed ? 0.26 : 0.2, 'Scrap', fine ? 12 : 6), stand);
    claim(M.box([0, y, z], [0.14, 0.17, 0.42], 'Scrap', {}, { chamfer: 0.03 }), part); claim(tube(k, [[0, y + 0.03, z + 0.2], [0, y + 0.03, z + 0.85]], 0.05, 'Mechanical', fine ? 9 : 5), part);
    claim(tube(k, [[0, y + 0.03, z + 0.8], [0, y + 0.03, z + 1.22]], 0.02, 'Chrome', 5), part); spike([0, y + 0.03, z + 1.2], [0, 0, 1], 0.24, part, 0.052, 'Chrome'); if (fine) for (const a of [0, 2.09, 4.19]) spike([Math.sin(a) * 0.03, y + 0.03 + Math.cos(a) * 0.03, z + 1.24], [Math.sin(a) * 0.8, Math.cos(a) * 0.8, -1], 0.15, part, 0.014, 'Chrome');
    for (const m of [1, -1]) { claim(M.box([m * 0.27, y + 0.05, z + 0.24], [0.36, 0.42, 0.022], 'Scrap', {}, { frame: { x: norm([1, 0, -m * 0.45]), y: [0, 1, 0], z: norm([m * 0.45, 0, 1]) } }), part); if (fine) claim(tube(k, [[m * 0.05, y - 0.02, z - 0.2], [m * 0.12, y - 0.06, z - 0.42]], 0.017, 'Rubber', 5), part); }
    if (fine) claim(tube(k, [[-0.13, y - 0.02, z], [0.13, y - 0.02, z]], 0.12, 'Rubber', 10), part); // the line on its drum
  }
  if (d.topper === 'loot' && d.top === 'hard') { // everything they own
    const part = kitNode('Loot'), hw = S.roofX(zr) * 0.8, L = Math.min(1.5, (Z.RF - Z.RR) * 0.8), y = roof + 0.035, b = (p, s, mat, o) => claim(M.box(p, s, mat, {}, o), part);
    for (const t of [-0.4, 0, 0.4]) b([0, y, zr + t * L], [hw * 2, 0.03, 0.05], 'Scrap'); for (const m of [1, -1]) { b([m * hw, y + 0.02, zr], [0.035, 0.05, L], 'Scrap'); for (const t of [-0.42, 0.42]) b([m * hw, y - 0.05, zr + t * L], [0.035, 0.16, 0.05], 'Mechanical'); }
    const tyre = [-hw * 0.42, y + 0.02, zr + L * 0.2], r = Math.min(0.33, hw * 0.55), n = fine ? 14 : 7; claim(M.lathe([0, 0, 0], [[0.09, r * 0.6], [0.1, r * 0.8], [0.07, r], [-0.07, r], [-0.1, r * 0.8], [-0.09, r * 0.6], [0.09, r * 0.6]], n, 'Rubber', {}, 30).map((f) => f), part).forEach((f) => { f.turn = tyre; });
    const seen = new Set(); for (const f of M.f) if (f.turn) { const at = f.turn, t = ([x, q, z]) => [q, x, -z]; if (f.n) f.n = f.n.map(t); for (const v of f.v) if (!seen.has(v)) { seen.add(v); M.p[v] = add(t(M.p[v]), [at[0], at[1] + 0.1, at[2]]); } delete f.turn; }
    for (const i of [0, 1, 2]) b([hw * 0.5, y + 0.17, zr + L * 0.34 - i * 0.2], [0.34, 0.34, 0.16], i % 2 ? 'Scrap' : 'Mechanical', { chamfer: 0.03 }); claim(tube(k, [[-hw * 0.9, y + 0.13, zr - L * 0.34], [hw * 0.9, y + 0.13, zr - L * 0.34]], 0.12, 'Canvas', fine ? 9 : 5), part); if (fine) for (const x of [-0.5, 0.5]) claim(tube(k, [[x * hw - 0.02, y + 0.13, zr - L * 0.34], [x * hw + 0.02, y + 0.13, zr - L * 0.34]], 0.127, 'Trim', 9), part);
  }
  if (d.aerials !== 'none') { // whips with rags, bent by the wind
    const part = kitNode('Aerials'), c = loaded ? X.C - 1 : X.tailCorner; for (const m of [1, -1]) {
      const b = flip(S.band[c][6], m), H = m > 0 ? 1.55 : 1.2, at = (t) => [b[0] - m * 0.05, b[1] - 0.02 + H * t, b[2] + 0.06 - 0.32 * t * t]; claim(tube(k, [0, 0.35, 0.7, 1].map(at), [0.012, 0.009, 0.007, 0.004], 'Trim', 4), part); claim(M.box(at(0.02), [0.05, 0.07, 0.05], 'Mechanical', {}), part);
      const p = at(0.98), q = at(0.78), w = (o) => [add(p, [o, 0, 0]), add(q, [o, 0, 0]), add(q, [o + m * 0.04, 0.06, -0.24]), add(p, [o - m * 0.03, -0.04, -0.38])], A = w(0.004), B = w(-0.004); claim(M.solid([A, B, ...A.map((_, i) => { const j = (i + 1) % 4; return [A[i], A[j], B[j], B[i]]; })], m > 0 ? 'Cargo' : 'Canvas', {}), part);
    }
  }
}
/** Spikes on the hubs belong to the wheels: they turn with them. */
export function hubSpike(k, hub, m, part, W) { if (k.lod.detail && k.d.spikes !== 'none') { const at = add(hub, [m * (W / 2 - 0.04), 0, 0]); k.claim(tube(k, [at, add(at, [m * 0.07, 0, 0]), add(at, [m * 0.26, 0, 0])], [0.05, 0.04, 0.003], 'Scrap', k.lod.detail > 1 ? 7 : 4), part); } }
