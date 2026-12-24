/**
 * The body skin.
 *
 * Think of a car as three things that share edges:
 *   band   the lower body: one strip that wraps from the middle of the nose, round the corner, along the side
 *          and round to the middle of the tail. Its 7 rows ARE the design lines (sill, bumper top, lamp line,
 *          character line, shoulder), so a line that starts at a headlamp really does end at a tail lamp.
 *   lids   hood and deck: patches filling the top of the band.
 *   house  windscreen, side glass, rear screen and roof: patches standing on the band's shoulder.
 * Neighbouring patches use the same edge points, so the skin is watertight whatever the sliders say.
 * Doors, glass and lamps are cut out of this skin afterwards (car.js); they never have to be fitted to it.
 *
 * Space: metres, +Y up, nose towards +Z, +X is the car's left. Only x >= 0 is computed; the rest is mirrored.
 */
import { Mesh, add, sub, mul, dot, cross, norm, lerp, mix, clamp, smooth } from './mesh.js';

/** Piecewise curve through [x,y] knots with monotone tangents (no overshoot, no wobble). */
export function curve(knots) {
  const k = [...knots].sort((a, b) => a[0] - b[0]).filter((q, i, a) => !i || q[0] - a[i - 1][0] > 1e-4), n = k.length;
  const d = k.slice(1).map((q, i) => (q[1] - k[i][1]) / (q[0] - k[i][0]));
  const m = k.map((_, i) => (i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i])));
  return (x) => {
    if (x <= k[0][0]) return k[0][1];
    if (x >= k[n - 1][0]) return k[n - 1][1];
    let i = 0; while (x > k[i + 1][0]) i++;
    const h = k[i + 1][0] - k[i][0], t = (x - k[i][0]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * k[i][1] + (t3 - 2 * t2 + t) * h * m[i] + (3 * t2 - 2 * t3) * k[i + 1][1] + (t3 - t2) * h * m[i + 1];
  };
}
/** The same knots joined by straight lines, for bodies folded from flat sheet. */
const folded = (knots) => { const k = [...knots].sort((a, b) => a[0] - b[0]); return (x) => lin(k.map((q) => q[0]), k.map((q) => q[1]), x); };
const lin = (xs, ys, x) => {
  if (x <= xs[0]) return ys[0];
  for (let i = 1; i < xs.length; i++) if (x <= xs[i]) return lerp(ys[i - 1], ys[i], (x - xs[i - 1]) / Math.max(1e-6, xs[i] - xs[i - 1]));
  return ys.at(-1);
};

export const ROWS = 7; // 0 bottom, 1 sill top / arch lip, 2 bumper top, 3 lamp bottom, 4 character line = lamp top, 5 shoulder, 6 edge

const LEAN_FROM = 0.95, LEAN_POW = 2.5; // lines stay upright until almost the top of the arch, then lean. Lower either and the skin folds above the wheels (test/folds)
export function buildSkin(d, lod) {
  const mesh = new Mesh();
  const NA = lod.arch, CS = lod.corner;
  const hl = d.length / 2, zF = hl - d.frontOverhang, zR = zF - d.wheelbase;
  /**
   * `facet`: a body of flat plates that meet in hard edges, like a stealth aircraft. Every curve below has a straight twin: lines run straight between
   * their knots, the section is a diamond with its widest point on the character line, corners are chamfers, crowns are bevels and the wheel openings are cut with a saw.
   */
  const flat = !!d.facet, design = flat ? folded : curve, leans = d.round || flat, crown = flat ? (u) => Math.min(1, (1 - u) / 0.5) : (u) => 1 - u ** 2;
  const R = d.wheelRadius, Ra = d.bodyArch ?? R + d.archGap, RaR = d.archR ?? Ra, lip = d.archLip, y0 = d.clearance;

  // ---- plan view -------------------------------------------------------------------------------------------
  const wide = (z) => (d.width / 2) * (1 - (z > 0 ? d.frontTaper : d.rearTaper) * (flat ? Math.max(0, Math.abs(z) / hl - 0.3) / 0.7 : Math.pow(Math.abs(z) / hl, 2.4))), z1 = zF - d.screenBase, z2 = zR + 0.1;
  const halfW = !d.fender ? wide : (z) => wide(z) * (z > z1 ? lerp(1, d.prow, ((z - z1) / (hl - z1)) ** 1.12) : z < z2 ? lerp(1, d.stern, Math.min(1, (z2 - z) / (z2 + hl)) ** 1.8) : 1); // before the war the hood ran straight in from the cabin to a narrow radiator
  const end = (front) => {
    const s = front ? 1 : -1, over = front ? d.frontOverhang : d.length - d.wheelbase - d.frontOverhang;
    const bow = front ? d.noseBow : d.tailBow, size = front ? d.noseCorner : d.tailCorner;
    const dz = clamp(size, 0.04, Math.max(0.05, over - bow - (front ? Ra : RaR) - lip - 0.08));
    const zs = s * (hl - bow - dz), xs = halfW(zs), xc = xs - clamp(size * (front && d.bodyArch ? 0.55 : 1.15), 0.05, xs * 0.5); // an old radiator shell is flat almost to its edges
    return { s, bow, zs, xs, xc };
  };
  const nose = end(true), tail = end(false);
  const mix2 = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  /** point on the outline for an end column: t<=1 along the face, 1..2 round the corner */
  const endPt = (e, t) => {
    if (t <= 1) return [e.xc * t, e.s * (hl - e.bow * (flat ? t : t * t))];
    const q = t - 1, a = [e.xc, e.s * (hl - e.bow)], b = [e.xs, e.zs], c = flat ? mix2(a, b) : [e.xs, e.s * (hl - e.bow * 1.25)];
    const w = [(1 - q) ** 2, 2 * q * (1 - q) , q * q];
    return [0, 1].map((k) => a[k] * w[0] + c[k] * w[1] + b[k] * w[2]);
  };
  const outline = (e, t) => {
    const p = endPt(e, t);
    if (t < 1e-6) return { p, n: [0, e.s] };
    const a = endPt(e, Math.max(0, t - 0.02)), b = endPt(e, Math.min(2, t + 0.02));
    const tx = b[0] - a[0], tz = b[1] - a[1], l = Math.hypot(tx, tz);
    return { p, n: [Math.abs(tz) / l, (e.s * Math.abs(tx)) / l] };
  };

  // ---- side view: the design lines ---------------------------------------------------------------------------
  // the rear pillar can never run past the start of the tail corner, and there is always room for people
  const pull = (all) => (leans ? Math.min(0.85 * all, flat ? 0.03 : 0.07) : 0), pullR = pull(d.tailLean + d.tailRound); // on round and folded cars the lean goes on round the corner, or the hood's edge would run forward again there
  const behind = Math.max(zR - d.rearBase, tail.zs + pullR + (d.shortDeck ? 0.03 : 0.12), -hl + d.tailLean + d.tailRound + d.tailBow + (d.shortDeck ? 0.06 : 0.2));
  const zA = Math.min(leans || d.snub ? Math.min(nose.zs - Math.max(0.09, 0.7 * (d.noseLean + d.noseRound)), hl - d.noseLean - d.noseRound - d.screenBow - 0.12) : Infinity, d.cab ? zF - d.screenBase : Math.max(zF - (d.fender ? d.screenBase : Math.min(d.screenBase, Ra + lip + 0.37)), behind + 1.35)), zC = d.cab ? zA - d.cab : behind;
  const zCc = zC;
  const pullF = Math.min(pull(d.noseLean + d.noseRound), Math.max(0, nose.zs - zA) * 0.4), rest = (front) => { const [got, all] = front ? [pullF, d.noseLean + d.noseRound] : [pullR, d.tailLean + d.tailRound]; return Math.abs(all) < 0.001 ? 0 : got / all; };
  const F = hl - 0.12, Bk = -hl + 0.12;
  const over = flat ? Math.max(d.charY, R + Math.max(Ra, RaR) + lip + 0.02) : d.charY; // a folded car's crease runs clear over the wheels, or it would have to climb round them
  const line = {
    6: design([[hl, d.noseY], [lerp(F, zA, 0.45), lerp(d.noseY, d.cowlY, 0.45 + d.hoodArc)], [zA, d.cowlY], [lerp(zA, zCc, 0.5), lerp(d.cowlY, d.beltRearY, 0.5) - d.beltDip], [zCc, d.beltRearY], [-hl, d.tailY]]),
    4: design([[F, d.lampTop], ...(flat ? [[Math.min(zF + Ra * 0.55, F - 0.1), over]] : []), [zF, over], [zR, over + d.charRise], [Bk, d.tailLampTop]]),
    3: design([[F, d.lampBottom], [zF, lerp(y0, d.charY, 0.68)], [zR, lerp(y0, d.charY + d.charRise, 0.68)], [Bk, d.tailLampBottom]]),
    2: design([[F, d.bumperTop], [zF, lerp(y0, d.charY, 0.36)], [zR, lerp(y0, d.charY, 0.38)], [Bk, d.rearBumperTop]]),
    1: design([[F, lerp(y0, d.bumperTop, 0.42)], [zF, y0 + d.sill], [zR, y0 + d.sill], [Bk, lerp(y0, d.rearBumperTop, 0.42)]]),
  };
  const lines = (z) => {
    const y = [y0 + d.endLift * smooth(hl * 0.82, hl, Math.abs(z)), 0, 0, 0, 0, 0, line[6](z)];
    for (const r of [1, 2, 3, 4]) y[r] = line[r](z);
    y[4] = Math.min(y[4], y[6] - 0.035); y[5] = Math.max(y[6] - d.shoulderH, lerp(y[4], y[6], 0.35));
    for (let r = 3; r > 0; r--) y[r] = Math.min(y[r], y[r + 1] - 0.03);
    return y;
  };

  // ---- cross section: how far each line sits inside the outline ----------------------------------------------
  const soft7 = [d.sillTuck, d.sillTuck * 0.35, 0.004, d.scallop, 0, d.shoulderIn * 0.32, d.shoulderIn];
  const sides = !flat ? () => soft7 : (y) => y.map((v, r) => (r < 4 ? d.sillTuck * (y[4] - v) / (y[4] - y[0]) : d.shoulderIn * (v - y[4]) / (y[6] - y[4])));
  const faceIn = (front, y) => {
    const lean = front ? d.noseLean : d.tailLean, round = front ? d.noseRound : d.tailRound;
    return y.map((v, r) => {
      if (flat && r < 2) return (!front && d.shortDeck ? 0.07 : 0.16) * (y[2] - v) / (y[2] - y[0]); if (r === 0) return 0.07; if (r === 1) return 0.012; if (r === 2) return 0;
      const t = (v - y[2]) / (y[6] - y[2]);
      return lean * t + round * t ** 3;
    });
  };
  const flare = (z, y) => {
    let f = 0;
    for (const [zc, amt] of [[zF, d.flareFront], [zR, d.flareRear]]) {
      const rho = Math.hypot(z - zc, y - R);
      const r = zc === zF ? Ra : RaR; f = Math.max(f, amt * (1 - smooth(r + lip * 0.8, r + lip + 0.3, rho)));
    }
    return f;
  };

  // ---- columns -----------------------------------------------------------------------------------------------
  // {end,t} on the nose and tail, {z,top} on the sides, {arch} over the wheels
  const cols = [], idx = {};
  const faceTs = (inner) => [0, inner * 0.5, inner, (inner + 1) / 2, 1];
  faceTs(d.lampInner).forEach((t) => cols.push({ e: nose, t }));
  for (let i = 1; i <= CS; i++) cols.push({ e: nose, t: 1 + i / CS });
  idx.noseCorner = 4 + CS / 2; idx.noseEnd = cols.length - 1;
  const arch = (zc) => { const a = cols.length; for (let i = 0; i <= NA; i++) cols.push({ arch: zc, i }); return a; };
  idx.archF = arch(zF); idx.A = cols.length - 1;
  const doorF = Math.min(zF - Ra - lip - 0.07, zA + 0.1), doorE = zR + RaR + lip + (d.cab ? 0 : 0.06);
  const lastDoor = d.cab ? zC + 0.13 : doorE;
  const zB = d.doors === 0 ? lerp(doorF, lastDoor, 0.5) : d.cab ? (d.doors === 4 ? lerp(doorF, lastDoor, 0.53) : lastDoor + 0.07) : clamp(d.pillarB, lastDoor + 0.25, doorF - (d.forward ? 0.24 : 0.72));
  const side = (z, top = z) => cols.push({ z, top }) - 1;
  idx.doorF = side(doorF, Math.min(doorF + 0.02, zA - 0.05));
  side(lerp(doorF, zB, 0.5));
  idx.B = side(zB);
  const doorTop = Math.max(lastDoor - d.doorLean, zC + 0.09);
  side(lerp(zB, lastDoor, 0.5), lerp(zB, doorTop, 0.5));
  idx.doorE = side(lastDoor, doorTop);
  if (d.cab) { idx.C = side(zC); side(lerp(zC, zR + RaR + lip, 0.6)); }
  idx.archR = arch(zR); const archEnd = cols.length - 1;
  if (idx.C === undefined) idx.C = d.shortDeck ? archEnd : idx.archR + Math.ceil(NA / 2);
  idx.tailEnd = cols.length;
  for (let i = CS; i >= 1; i--) cols.push({ e: tail, t: 1 + i / CS });
  idx.tailCorner = idx.tailEnd + CS / 2;
  [...faceTs(d.tailLampInner)].reverse().forEach((t) => cols.push({ e: tail, t }));
  const last = cols.length - 1;

  // where each side column meets the shoulder: fixed at the pillars, evenly shared in between
  const pins = [[idx.noseEnd, nose.zs - pullF], [idx.A, zA]];
  for (let c = idx.doorF; c <= idx.doorE; c++) pins.push([c, cols[c].top]);
  pins.push([idx.C, Math.min(zC, cols[idx.doorE].top - 0.03)], [idx.tailEnd, tail.zs + pullR]);
  if (d.cab) pins.splice(-1, 0, [idx.C + 1, cols[idx.C + 1].z]);
  pins.sort((a, b) => a[0] - b[0]);
  const topZ = (c) => lin(pins.map((q) => q[0]), pins.map((q) => q[1]), c);

  const sidePt = (z, y) => {
    const ys = lines(z);
    return [halfW(z) - lin(ys, sides(ys), y) + flare(z, y), y, z];
  };
  const superR = (a) => { if (flat) return 1 / Math.max(...[0, 1, 2, 3, 4].map((q) => Math.cos(a - (q * Math.PI) / 4))); const p = d.archSquare; return (Math.abs(Math.cos(a)) ** p + Math.abs(Math.sin(a)) ** p) ** (-1 / p); };
  const angleAt = (rad, yEnd) => Math.asin(clamp((yEnd - R) / rad, -0.95, 0.5));
  const corners = { 10: [0, 22.5, 37.5, 52.5, 67.5, 90], 6: [0, 22.5, 67.5, 90], 4: [0, 45, 90] }[NA]?.map((a) => (a * Math.PI) / 180) ?? Array.from({ length: NA / 2 + 1 }, (_, i) => (i * Math.PI) / NA); // a column on every corner of the opening
  /** Both rings of the arch share the inner ring's angles (`in0`), so the strip between them is never skewed. */
  const onArch = (zc, rad, yEnd, i, in0) => {
    const a0 = angleAt(rad, yEnd), low = Math.min(i, NA - i), even = flat ? corners[low] : lerp(in0, Math.PI / 2, (2 * low) / NA), h = low === 0 ? a0 : Math.max(even, a0 + 0.04 * low), a = i <= NA / 2 ? h : Math.PI - h;
    const below = a < 0 || a > Math.PI, k = below ? 1 : superR(a);
    if (below) return [zc + rad * Math.sign(Math.cos(a)), R + rad * Math.sin(a)]; // straight down under the hub
    return [zc + rad * k * Math.cos(a), R + Math.min(rad * k * Math.sin(a), rad * 1.0)];
  };

  /** Keep a point at height y clear of the arch opening: nothing above a wheel may lean in before it has passed the lip. */
  const clearOf = (zc, dir, z, y, gap) => {
    const rad = (zc === zF ? Ra : RaR) + lip, q = (y - R) / rad; if (q >= 1) return z;
    const edge = zc + dir * (rad * (q <= 0 ? 1 : (1 - q ** d.archSquare) ** (1 / d.archSquare)) + gap);
    return dir > 0 ? Math.max(z, edge) : Math.min(z, edge);
  };
  const doorGap = 0.06;
  /** How far a line has moved from its foot to its place at the shoulder, by height alone. Every column shares it, so no two can cross. */
  const lean = (y, top, from = 0) => { const at = (v) => { const t = clamp((v - R - LEAN_FROM * (RaR + lip)) / Math.max(0.05, top - R - LEAN_FROM * (RaR + lip)), 0, 1); return t ** (flat ? 4 : LEAN_POW); }; const a = at(from); return clamp((at(y) - a) / Math.max(0.02, 1 - a), 0, 1); };

  const band0 = cols.map((c, ci) => {
    if (c.e) {
      const { p, n } = outline(c.e, c.t), y = lines(p[1]);
      const dip = Math.min(c.e === nose ? d.noseDip : d.tailDip, Math.max(0, y[5] - y[4] - 0.012)) * (1 - smooth(0.6, 1.25, c.t)); y[5] -= dip; y[6] -= dip; // lower in the middle: the fenders stand up as brows in front, as fins at the back
      const ws = n[0] ** 2, fi = faceIn(c.e.s > 0, y), sideIn = sides(y), nz = d.fender && c.e === tail ? Math.sign(n[1]) * Math.abs(n[1]) ** 0.45 : n[1]; // a tail that leans a lot takes its corners with it
      return y.map((v, r) => {
        if (flat) return [Math.max(p[0] * 0.3, p[0] - (sideIn[r] - flare(p[1], v)) * Math.min(1, c.t)), v, p[1] - c.e.s * fi[r] * lerp(1, r < 2 ? 1 : rest(c.e === nose), clamp(c.t - 1, 0, 1))]; // the corner leans in as far as the side behind it, or it stands out like a horn
        if (leans) return [Math.max(p[0] * 0.3, p[0] - n[0] * (ws * (sideIn[r] - flare(p[1], v)) + (1 - ws) * fi[r])), v, p[1] - c.e.s * fi[r] * lerp(1, r < 2 ? 0 : rest(c.e === nose), clamp(c.t - 1, 0, 1))];
        const din = ws * (sideIn[r] - flare(p[1], v)) + (1 - ws) * fi[r];
        return [Math.max(0, p[0] - n[0] * din), v, p[1] - nz * din];
      }).map((q) => (c.t === 0 ? [0, q[1], q[2]] : q));
    }
    const zt = topZ(ci), yTop = lines(zt);
    if (c.arch === undefined) return Array.from({ length: ROWS }, (_, r) => {
      const z0 = lerp(c.z, zt, r === 6 ? 1 : lean(lines(c.z)[r], yTop[6]));
      const z = r === 6 ? z0 : clearOf(zF, -1, clearOf(zR, 1, z0, lines(z0)[r], doorGap), lines(z0)[r], doorGap);
      return sidePt(z, r === 6 ? yTop[6] : lines(z)[r]);
    });
    const endCol = c.i === 0 || c.i === NA, dir = c.i === 0 ? 1 : -1;
    const y1l = lines(c.arch)[1], Rb = c.arch === zF ? Ra : RaR;
    const in0 = angleAt(Rb, y0), [z0, yy0] = onArch(c.arch, Rb, y0, c.i, in0), [z1, yy1] = onArch(c.arch, Rb + lip, Math.max(y1l, y0 + 0.02), c.i, in0);
    const zb = endCol ? c.arch + dir * (Rb + lip + 0.025) : z1;
    return Array.from({ length: ROWS }, (_, r) => {
      if (r === 0) return sidePt(z0, yy0);
      if (r === 1) return sidePt(z1, yy1);
      let z = zb, y = 0;
      for (let k = 0; k < 3; k++) {
        const L = lines(r === 6 ? zt : z), c4 = Math.max(L[4], Math.min(yy1 + (flat ? 0.012 : 0.05), L[6] - 0.05));
        y = r === 6 ? yTop[6] : r === 5 ? Math.max(L[5], lerp(c4, L[6], 0.4)) : r === 4 ? c4 : yy1 + (c4 - yy1) * clamp((L[r] - L[1]) / (L[4] - L[1]), 0, 1);
        z = lerp(zb, zt, lean(y, yTop[6], yy1));
        if (r < 6) { const near = c.i < NA / 2 ? 1 : -1, k = Math.abs(1 - (2 * c.i) / NA); z = clearOf(c.arch, near, z, y, 0.025 * k); }
      }
      return sidePt(r === 6 ? zt : z, y);
    });
  });

  // a corner that leans back may only go as far as the flank behind it leaves room, or the skin would fold over itself
  if (leans) for (const [E, step, s] of [[idx.noseEnd, 1, 1], [idx.tailEnd, -1, -1]]) for (let r = flat ? 0 : 1; r < 6; r++) {
    const more = s * (band0[E + step][r][2] - band0[E][r][2]) + 0.02; if (more > 0) for (let i = 0; i < CS; i++) band0[E - step * i][r][2] += s * more * (1 - i / CS);
  }

  // near the top a corner never stands wider than the side behind it, or it sticks out like a horn
  if (!d.fender) for (const [E, step] of [[idx.noseEnd, 1], [idx.tailEnd, -1]]) for (const r of [5, 6]) for (let i = 0; i <= CS; i++) { const p = band0[E - step * i][r]; p[0] = Math.min(p[0], band0[E + step][r][0]); }

  // ---- house -------------------------------------------------------------------------------------------------
  const nF = idx.noseCorner, nR = last - idx.tailCorner; // equal by construction
  // the two screens may lean as they like, but they must leave a roof between them
  const fit = Math.min(1, Math.max(0.1, zA - zC - 0.55) / Math.max(0.01, d.screenRun + d.rearRun));
  const zRF = zA - d.screenRun * fit, zRR = Math.max(zC + d.rearRun * fit, -hl + 0.02);
  const zP = lerp(zRF, zRR, d.roofPeak);
  const pitch = (t) => (flat ? Math.abs(t) : t ** 2); // a roof falls away in an arc, or in two planes
  const roofY = (z) => (z > zP ? d.height - d.roofDropF * pitch((z - zP) / (zRF - zP)) : d.height - d.roofDropR * pitch((z - zP) / (zRR - zP)));
  const roofX = (z) => (d.width / 2 - d.tumblehome) * (1 - d.roofTaper * pitch((z - lerp(zRF, zRR, 0.4)) / (zRF - zRR)));
  const bT = clamp(cols[idx.B].z - d.pillarLean, Math.min(zRR + 0.13, lerp(zRR, zRF, 0.4)), Math.max(zRF - 0.14, lerp(zRR, zRF, 0.6))); // the door's top corner stays under the roof
  const roofZ = (c) => { const t = topZ(c), B = topZ(idx.B); return t > B ? lerp(zRF, bT, (zA - t) / (zA - B)) : lerp(bT, zRR, clamp((B - t) / (B - topZ(idx.C)), 0, 1)); };
  const G = 5; // 0 shoulder, 1 bottom of glass, 2 middle, 3 top of glass, 4 roof edge
  const house0 = [];
  for (let c = idx.A; c <= idx.C; c++) {
    const b = band0[c][6], z = roofZ(c), x = roofX(z), y = roofY(z) - d.roofCrown;
    const top = [x - d.railRound * 0.9, y, z], low = [x, y - d.railRound, lerp(z, b[2], 0.05)];
    const bot = [b[0] - d.beltLedge, b[1] + 0.02, b[2]];
    const m = mix(bot, low, 0.52); m[0] += d.glassBow;
    house0.push([b, bot, m, low, top]);
  }

  /** Fill four shared edges. i runs centre -> side, j along the car. Edge points are returned untouched. */
  const patch = (nu, nv, at0, at1, centre, sideE, u0, u1, bulge = () => 0) => {
    const P = [];
    const vs = [0]; for (let j = 1; j <= nv; j++) vs.push(vs[j - 1] + Math.hypot(...sub(sideE(j), sideE(j - 1))));
    for (let i = 0; i <= nu; i++) {
      P.push([]);
      for (let j = 0; j <= nv; j++) {
        if (j === 0) { P[i].push(at0(i)); continue; } if (j === nv) { P[i].push(at1(i)); continue; }
        if (i === nu) { P[i].push(sideE(j)); continue; }
        const v = vs[j] / vs[nv], u = lerp(u0[i], u1[i], v);
        const c = centre(v), s = sideE(j);
        const bil = add(mul(add(mul(at0(0), 1 - u), mul(at0(nu), u)), 1 - v), mul(add(mul(at1(0), 1 - u), mul(at1(nu), u)), v));
        const q = sub(add(add(mul(at0(i), 1 - v), mul(at1(i), v)), add(mul(c, 1 - u), mul(s, u))), bil);
        q[1] += bulge(u, v); if (i === 0) q[0] = 0;
        P[i].push(q);
      }
    }
    return P;
  };
  const memo = (f, n) => { const a = Array.from({ length: n + 1 }, (_, i) => f(i)); return (i) => a[i]; };
  const noseE = memo((i) => band0[i][6], nF), tailE = memo((i) => band0[last - i][6], nR);
  const uN = Array.from({ length: nF + 1 }, (_, i) => noseE(i)[0] / noseE(nF)[0]), uT = Array.from({ length: nR + 1 }, (_, i) => tailE(i)[0] / tailE(nR)[0]);
  const across = (corner, us, bow, high) => memo((i) => (i === nF ? corner : [corner[0] * us[i], corner[1] + high * crown(us[i]), corner[2] + bow * (flat ? 1 - us[i] : crown(us[i]))]), nF);
  const hA = house0[0], hC = house0.at(-1);
  const cowl = across(hA[0], uN, d.screenBow, d.hoodCrown), header = across(hA[4], uN, d.screenBow * 0.45, d.roofCrown);
  // on hatches the rear screen's foot follows the tail, leaving only a slim ledge
  const deckE = across(hC[0], uT, d.shortDeck ? Math.min(-0.01, tailE(0)[2] + 0.05 - hC[0][2]) : d.cab ? 0 : -d.rearBow * 0.8, d.deckCrown), rearH = across(hC[4], uT, -d.rearBow * 0.6, d.roofCrown);

  const arc = (a, b, lift) => (v) => { const p = mix(a, b, v); p[1] += lift * 4 * v * (1 - v); return p; };
  /** The middle of a lid on a round car: it follows the car's own side line, so the lid can't sink behind its own front edge. */
  const follow = (a, b, lift) => (v) => { const p = mix(a, b, v), off = (q) => q[1] - line[6](q[2]); p[1] = line[6](p[2]) + lerp(off(a), off(b), v) + lift * 4 * v * (1 - v); return p; };
  const nH = idx.A - nF, nD = idx.tailCorner - idx.C, nT = idx.C - idx.A;
  const hoodSide = (j) => band0[nF + j][6];
  const midSag = (f, a, b) => f(lerp(a, b, 0.5)) - lerp(f(a), f(b), 0.5);
  const ridge = (u, v) => Math.sin(Math.PI * clamp(v, 0, 1)) * (d.hoodPeak * smooth(0.5, 0.78, u) * (1 - smooth(0.86, 1, u)) + d.hoodDome * (1 - smooth(0.2, 0.55, u)));
  const hood0 = patch(nF, nH, noseE, cowl, leans ? follow(noseE(0), cowl(0), d.hoodCrown * 0.6) : arc(noseE(0), cowl(0), midSag(line[6], hl, zA) + d.hoodCrown * 0.6), hoodSide, uN, uN, ridge);
  const deck0 = patch(nR, nD, deckE, tailE, leans ? follow(deckE(0), tailE(0), d.deckCrown * 0.5) : arc(deckE(0), tailE(0), d.deckCrown * 0.5), (j) => band0[idx.C + j][6], uT, uT);
  const roofC = (v) => { const z = lerp(header(0)[2], rearH(0)[2], v), zz = clamp(lerp(zRF, zRR, v), Math.min(zRF, zRR), Math.max(zRF, zRR)); return [0, roofY(zz), z]; };
  const roof0 = patch(nF, nT, header, rearH, roofC, (j) => house0[j][4], uN, uT);
  const screenC = (a, b, out, s) => (v) => { const p = mix(a, b, v); p[2] += s * out * 4 * v * (1 - v); p[1] += out * 1.5 * v * (1 - v); return p; };
  const screen0 = patch(nF, G - 1, cowl, header, screenC(cowl(0), header(0), d.screenCurve, 1), (j) => hA[j], uN, uN);
  const rear0 = patch(nR, G - 1, deckE, rearH, screenC(deckE(0), rearH(0), d.screenCurve * 0.7, -1), (j) => hC[j], uT, uT);

  // ---- rounding ------------------------------------------------------------------------------------------------
  /**
   * `round` turns the finished skin into something blown up rather than folded: barrel flanks, a plan that closes in towards the ends
   * and higher up, a nose and a tail that curve away from their middle. A point moves by where it is and nothing else, so patches keep
   * sharing their edges, and everything cut out of the skin or fixed to it later comes along. The wheel openings stay round.
   */
  const warp = !d.round ? (p) => p : ([x, y, z]) => {
    const q = d.round, W = d.width / 2, belt = lerp(d.cowlY, d.beltRearY, 0.5), fat = lerp(y0, belt, 0.45), u = y > fat ? (y - fat) / (d.height - fat) : (fat - y) / (fat - y0), s = z > 0 ? 1 : -1, a = Math.abs(z), zc = s > 0 ? zF : -zR, r = (s > 0 ? Ra : RaR) + lip;
    const high = smooth(R + r * 0.55, R + r * 1.25, y), rise = (y - R) / r, from = d.fender ? zc : rise <= 0 ? zc + r : rise < 1 ? zc + r * Math.sqrt(1 - rise * rise) : zc - r * 0.9 * smooth(1, 2, rise), e = clamp((a - from) / Math.max(0.05, hl - from), 0, 1), near = clamp((a - hl * 0.25) / (hl * 0.75), 0, 1);
    const waist = y > fat ? 1 - q * 0.05 * u * u : 1 - q * 0.075 * u * u, plan = 1 - q * near ** 2.4 * lerp(0.05, 0.2, high), nx = x * waist * plan;
    return [nx, y, z - s * q * Math.min(0.3, (hl - from) * 0.36) * (x / W) ** 2 * e ** 2];
  };
  const [band, house, hood, deck, roof, screen, rear] = [band0, house0, hood0, deck0, roof0, screen0, rear0].map((P) => P.map((c) => c.map(warp)));

  // if a round or folded flank still doubles back somewhere, its columns are pulled straight there, a little at a time, for as long as that helps
  if (leans) {
    const crossed = () => { let area = 0; const at = new Set(); for (let c = idx.noseEnd; c < idx.tailEnd; c++) for (let r = 0; r < 6; r++) { const q = [band[c][r], band[c + 1][r], band[c + 1][r + 1], band[c][r + 1]]; for (const t of [[0, 1, 2], [0, 2, 3]]) { const [a, b, e] = t.map((i) => q[i]), n = (b[2] - a[2]) * (e[1] - a[1]) - (e[2] - a[2]) * (b[1] - a[1]); if (n > -1e-7) { area += n + 1e-7; for (const i of [c, c + 1]) for (const j of [r, r + 1]) if (j > 1 && j < 6) at.add(i * 7 + j); } } } return { area, at }; };
    let now = crossed(), best = now.area, keep = band.map((c) => c.map((p) => p[2]));
    for (let k = 0; k < 40 && now.at.size; k++) {
      for (const id of now.at) { const c = band[Math.floor(id / 7)], j = id % 7, [a, p, b] = [c[j - 1], c[j], c[j + 1]]; p[2] = lerp(p[2], lerp(a[2], b[2], clamp((p[1] - a[1]) / Math.max(1e-4, b[1] - a[1]), 0, 1)), 0.25); }
      now = crossed(); if (now.area < best) { best = now.area; keep = band.map((c) => c.map((p) => p[2])); }
    }
    if (now.at.size && now.area > best) band.forEach((c, i) => c.forEach((p, j) => { p[2] = keep[i][j]; }));
  }

  // ---- skin faces, both sides ----------------------------------------------------------------------------------
  const skin = [];
  const grid = (name, P, chart, ref) => {
    const quads = [];
    for (let i = 0; i + 1 < P.length; i++) for (let j = 0; j + 1 < P[i].length; j++) quads.push([i, j, [P[i][j], P[i + 1][j], P[i + 1][j + 1], P[i][j + 1]]]);
    // one test decides the winding of the whole patch
    let s = 0;
    for (const [, , q] of quads) { const n = cross(sub(q[2], q[0]), sub(q[3], q[1])); s += dot(n, ref(q[0])); }
    for (const [i, j, q] of quads) for (const m of [1, -1]) {
      const v = q.map((p) => mesh.vert([p[0] * m, p[1], p[2]]));
      if ((s < 0) === (m > 0)) v.reverse();
      const f = mesh.face(v, 'Paint', { patch: name, i, j, side: m, chart: typeof chart === 'function' ? chart(i) : chart });
      if (f) skin.push(f);
    }
  };
  const out = (p) => [p[0], 0, p[2] > nose.zs ? 1 : p[2] < tail.zs ? -1 : 0];
  grid('band', band, (i) => (i < 4 + CS / 2 ? 'front' : i >= idx.tailCorner ? 'rear' : 'side'), out);
  grid('hood', hood, 'top', () => [0, 1, 0]); grid('deck', deck, 'top', () => [0, 1, 0]); grid('roof', roof, 'top', () => [0, 1, 0]);
  grid('screen', screen, 'top', () => [0, 0.5, 1]); grid('rear', rear, 'rear', () => [0, 0.5, -1]); grid('side', house, 'side', () => [1, 0, 0]);

  // crisp character line along the flanks, crisp shoulder where asked
  const hard = new Set(), key = (a, b) => (a < b ? a + '_' + b : b + '_' + a);
  const markRow = (r, a, b) => { for (let c = a; c < b; c++) for (const m of [1, -1]) hard.add(key(...[c, c + 1].map((q) => mesh.vert([band[q][r][0] * m, band[q][r][1], band[q][r][2]])))); };
  if (d.charSharp || flat) markRow(4, idx.noseEnd, idx.tailEnd);
  // round corners stay round: edges between columns of the band never crease
  const soft = new Set(); band.forEach((c, i) => { for (let r = 0; r + 1 < ROWS; r++) for (const m of [1, -1]) soft.add(key(...[r, r + 1].map((q) => mesh.vert([c[q][0] * m, c[q][1], c[q][2]])))); });
  mesh.shade(skin, d.crease, (a, b) => hard.has(key(a, b)), (a, b) => !flat && soft.has(key(a, b)));
  const skinRim = mesh.rim(skin).length; // only the bottom edge may be open

  // ---- underbody: wheel wells and floor hang off the bottom edge ------------------------------------------------
  const wellX = Math.min(d.width / 2 - d.tyreWidth - 0.12, d.width * 0.36), floorY = y0 + 0.03;
  const strips = [];
  for (let c = idx.noseEnd; c <= idx.tailEnd; c++) { const p = band[c][0]; strips.push([p, [wellX, Math.max(p[1], floorY), p[2]], [wellX, floorY, p[2]], [0, floorY, p[2]]]); }
  /** Black faces turned towards whoever can see them: `towards` is a direction. */
  const under = (q, m, towards, i) => {
    const f = mesh.face(q.map((p) => mesh.vert([p[0] * m, p[1], p[2]])), 'Underbody', { patch: 'under', chart: 'under', i, side: m });
    if (f && dot(mesh.areaNormal(f), [towards[0] * m, towards[1], towards[2]]) < 0) f.v.reverse();
  };
  for (const m of [1, -1]) {
    for (let k = 0; k + 1 < strips.length; k++) for (let r = 0; r < 3; r++) {
      const a = strips[k][r], b = strips[k + 1][r], over = Math.abs(a[2] - zF) < Math.abs(a[2] - zR) ? zF : zR;
      const inArch = cols[idx.noseEnd + k].arch !== undefined && cols[idx.noseEnd + k + 1].arch !== undefined;
      under([a, b, strips[k + 1][r + 1], strips[k][r + 1]], m, r === 0 && inArch ? [0, R - (a[1] + b[1]) / 2, over - (a[2] + b[2]) / 2] : r === 1 ? [1, 0, 0] : [0, -1, 0], idx.noseEnd + k);
    }
    for (const [from, to, base] of [[0, idx.noseEnd, idx.noseEnd], [idx.tailEnd, last, idx.tailEnd]]) for (let c = from; c < to; c++) {
      const b0 = band[base][0], g = (p) => [p[0] * (wellX / b0[0]), floorY, b0[2]];
      under([band[c][0], band[c + 1][0], g(band[c + 1][0]), g(band[c][0])], m, [0, -1, 0], c);
    }
  }

  /** Point and outward normal on the band at fractional column/row. side = +1 left, -1 right. */
  const bandAt = (c, r, m = 1) => {
    const i = clamp(Math.floor(c), 0, last - 1), j = clamp(Math.floor(r), 0, ROWS - 2), u = c - i, v = r - j;
    const p = mix(mix(band[i][j], band[i + 1][j], u), mix(band[i][j + 1], band[i + 1][j + 1], u), v);
    const du = sub(mix(band[i + 1][j], band[i + 1][j + 1], v), mix(band[i][j], band[i][j + 1], v)), dv = sub(mix(band[i][j + 1], band[i + 1][j + 1], u), mix(band[i][j], band[i + 1][j], u));
    let n = norm(cross(du, dv)); if (dot(n, out(p)) < 0) n = mul(n, -1);
    if (c < 1e-6 || c > last - 1e-6) n = norm([0, n[1], n[2]]);
    return { p: [p[0] * m, p[1], p[2]], n: [n[0] * m, n[1], n[2]] };
  };
  return { mesh, skin, skinRim, idx, last, band, house, bandAt, nF, wellX, floorY, G,
    z: { nose: hl, tail: -hl, F: zF, R: zR, A: zA, C: zC, B: zB, RF: zRF, RR: zRR, doorF, doorE: lastDoor }, roofY, roofX, topZ, lines, hood, deck, roof };
}
