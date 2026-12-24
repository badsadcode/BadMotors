/**
 * Turns the body skin into a car: cuts out glass, lamps, grille, bumpers, doors and lids, then adds the bolt-ons.
 * Every face gets a `part` (the node it ends up in). Part names follow Baltic Drive's docs/VEHICLE_ASSETS.md.
 */
import { trunks } from './holds.js';
import { hood } from './hood.js'; import { add, sub, mul, dot, cross, norm, lerp, mix, clamp, len } from './mesh.js';
import { buildSkin } from './body.js';
import { design, TYPES } from './presets.js';
import * as more from './extras.js'; import * as waste from './wasteland.js'; import * as vintage from './vintage.js'; import * as field from './field.js'; import * as prewar from './prewar.js'; import * as fifties from './fifties.js'; import * as faces from './faces.js'; import { lorryWheel } from './trailers.js'; import { hitch } from './towing.js';
import { finish, fitSheet } from './pack.js'; import * as open from './open.js'; import { aboardPaint } from './recovery.js';
import { damage, batter } from './wear.js'; import { buildRail } from './rail.js'; import { buildCart } from './carts.js'; import { buildBus } from './bus.js'; import * as suv from './suv.js'; import * as campers from './campers.js'; import { buildMachine } from './machines.js';

export const LODS = {
  0: { arch: 10, corner: 2, wheel: 18, open: true, detail: 2 },
  1: { arch: 6, corner: 2, wheel: 12, open: false, detail: 1 },
  2: { arch: 4, corner: 2, wheel: 8, open: false, detail: 0 },
};
/** The detail a design gets: before the war fenders hid the wheel arches, so those need few columns. */
export const lodOf = (d, n) => (d.fender ? { ...LODS[n], arch: [4, 2, 2][n] } : LODS[n]);
const RIM = { '20s': 0.76, '30s': 0.68, '40s': 0.58, '50s': 0.58, '60s': 0.6, '70s': 0.61, '80s': 0.63, '90s': 0.65, '2000s': 0.7, modern: 0.75 };
const SIDES = [[1, 'L'], [-1, 'R']], HIDE = { tan: '#8a5230', red: '#7a1c1c', cream: '#cdbf9f', blue: '#27405f' }, FREE = /civilian|wasteland/; // jobs that leave the roof free

export function buildCar(recipe) {
  const other = { rail: buildRail, cart: buildCart, bus: buildBus, machine: buildMachine, air: buildMachine, water: buildMachine }[TYPES[recipe.type].build]; if (other) return other(recipe, LODS[recipe.lod ?? 0]); // no car's skin on these
  const d = design(recipe), lod = lodOf(d, recipe.lod ?? 0), opt = { interior: true, engine: true, ...recipe.include };
  const S = buildSkin(d, lod), M = S.mesh, X = S.idx, last = S.last, nF = S.nF, Z = S.z;
  const nodes = new Map([['Body', { name: 'Body', parent: null, pivot: [0, 0, 0] }]]);
  const node = (name, parent, pivot, more = {}) => { if (!nodes.has(name)) nodes.set(name, { name, parent, pivot, ...more }); return name; };
  const claim = (faces, part) => { for (const f of faces) if (f) f.part = part; return faces; };
  const pick = (test) => S.skin.filter((f) => test(f.tag.patch, f.tag.i, f.tag.j, f.tag.side));
  const isVan = !!d.panelVan, isPickup = !!d.cab, hatch = d.shortDeck, coupe = d.doors === 2, crew = isPickup && d.doors === 4;
  const frameAt = (q, up = [0, 1, 0]) => { const z = q.n, x = norm(cross(up, z)), y = cross(z, x); return { x, y, z }; };
  const col = (c) => c - X.A; // band column -> side-glass column
  const k = { M, S, X, Z, d, lod, nodes, node, claim, pick, wheel, build: buildCar }, loaded = !!d.load, rearEngine = d.engineAt === 'rear', hit = damage(d, recipe.seed);
  if (loaded) more.cabOnly(k);

  // ---- glass -------------------------------------------------------------------------------------------------
  const window = (cells, frame, part, frameMat = 'Paint', solid = false) => {
    if (!cells.length || solid) return;
    if (lod.detail) M.inset(cells, frame, 0, frameMat).forEach((f) => S.skin.push(f));
    if (lod.detail) M.inset(cells, d.softGlass ? 0.021 : 0.012, lod.detail > 1 ? 0.007 : 0, d.trim === 'Chrome' && !d.softGlass ? 'Chrome' : 'Trim', 'Trim').forEach((f) => S.skin.push(f));
    for (const f of cells) { f.mat = 'Glass'; f.part = part; }
    if (d.softGlass && lod.detail) softCorners(cells, part);
  };
  /** Rounds a pane off: a small piece of paint with a curved edge over each corner, and the rubber following it. */
  const softCorners = (cells, part) => {
    const next = new Map(M.rim(cells).map((e) => [e.a, e.b])), loop = [], first = next.keys().next().value; let v = first; do { loop.push(M.p[v]); v = next.get(v); } while (v !== undefined && v !== first); if (v !== first) return;
    const n = loop.length, N = norm(cells.reduce((s, f) => add(s, M.areaNormal(f)), [0, 0, 0])), seg = lod.detail > 1 ? 4 : 2, lift = lod.detail > 1 ? 0.0095 : 0.003, r = d.softGlass;
    const walk = (i, dir) => { let left = r, p = loop[i]; for (let q = 1; q < n; q++) { const b = loop[(i + dir * q + n * q) % n], l = len(sub(b, p)); if (l >= left) return mix(p, b, left / l); left -= l; p = b; } return p; };
    for (let i = 0; i < n; i++) {
      const c = loop[i], a = norm(sub(loop[(i + n - 1) % n], c)), b = norm(sub(loop[(i + 1) % n], c)); if (dot(a, b) < -0.72) continue;
      const p0 = walk(i, -1), p1 = walk(i, 1), u = norm(sub(p0, c)), w = norm(sub(p1, c)), out = 0.0225, up = mul(N, lift), C = add(add(c, up), mul(add(u, w), -out)), A = add(add(p0, up), mul(w, -out)), B = add(add(p1, up), mul(u, -out)), inn = mul(norm(add(u, w)), 0.022);
      const arc = Array.from({ length: seg + 1 }, (_, q) => { const t = q / seg; return add(add(mul(A, (1 - t) ** 2), mul(C, 2 * t * (1 - t))), mul(B, t * t)); }), hub = M.loose(C), e = arc.map((p) => M.loose(p)), g = arc.map((p) => M.loose(add(p, inn)));
      const put = (vs, mat) => { const f = M.face(vs, mat, { tone: cells[0].tag.patch, chart: 'side' }); if (f) { if (dot(M.areaNormal(f), N) < 0) f.v.reverse(); f.part = glassHost(part); } }; for (let q = 0; q < seg; q++) { put([hub, e[q], e[q + 1]], 'Paint'); put([e[q], g[q], g[q + 1], e[q + 1]], 'Trim'); }
    }
  };
  const glassHost = (part) => (/^Window_F/.test(part) ? 'Door_' + part.slice(7) : 'Body');
  for (const f of pick((p, i, j) => p === 'side' && j === 0)) f.mat = isVan ? 'Paint' : d.trim;
  for (const f of pick((p, i, j) => p === 'screen' && j === 0)) f.mat = 'Trim';
  const gapTop = S.topZ(X.doorE) - S.topZ(X.C), quarter = S.topZ(X.A) - S.topZ(X.doorF) > 0.27;
  const front = d.forward ? X.A : X.doorF; // where you sit on the front axle, the door reaches forward over the wheel
  const doorSpans = [['F', front, X.B]]; if (!coupe && !isVan) doorSpans.push(['R', X.B, X.doorE]); if (d.sideDoor) doorSpans.push(['R', X.B, X.doorE, -1]); // a van's slides, on the right only
  for (const [m, s] of SIDES) {
    const glassCells = (a, b) => pick((p, i, j, sd) => p === 'side' && sd === m && i >= col(a) && i < col(b) && (j === 1 || j === 2));
    window(glassCells(front, X.B), d.pillarW * 0.62, `Window_F${s}`);
    if (isVan && d.glazed) { window(glassCells(X.B, X.doorE), d.pillarW * 1.5, `Window_R${s}`); window(glassCells(X.doorE, X.C), d.pillarW * 1.5, `Window_C${s}`); node(`Window_R${s}`, 'Body', [0, 0, 0]); }
    if (!isVan && (!isPickup || crew)) window(glassCells(X.B, coupe && (hatch || d.longQuarter) ? X.C : X.doorE), d.pillarW * 0.62, coupe ? `Window_Q${s}` : `Window_R${s}`, 'Paint', !!d.intakes);
    if (quarter && !d.forward) window(glassCells(X.A, X.doorF), d.pillarW * 0.6, `Window_Q${s}`);
    if (d.sixLight ? gapTop > 0.3 : hatch && !isVan && !coupe && gapTop > 0.42) window(glassCells(X.doorE, X.C), d.quarterPane ?? d.pillarW * 0.95, `Window_C${s}`, 'Paint', d.blind);
    for (const w of [`Window_C${s}`]) node(w, 'Body', [0, 0, 0]);
    node(`Window_Q${s}`, 'Body', [0, 0, 0]);
  }
  window(pick((p, i, j) => p === 'screen' && (j === 1 || j === 2)), d.pillarW * 0.45, 'Windshield');
  node('Windshield', 'Body', [0, 0, 0]);
  if (isVan) for (const [m, s] of SIDES) window(pick((p, i, j, sd) => p === 'rear' && sd === m && (j === 1 || j === 2)), 0.07, `RearWindow_${s}`);
  else if (!(d.load === 'fifth' && d.sleeper > 0.3)) window(pick((p, i, j) => p === 'rear' && (j === 1 || j === 2)), d.load === 'fifth' ? Math.min(0.16, (d.height - d.beltRearY) * 0.27) : d.rearPane ?? d.pillarW * (hatch ? 0.9 : 0.6), 'RearWindow', 'Paint', d.blind);

  // ---- the cabin's lining: the skin's own inside, floor and wheel wells too, made while it's still in one piece ---------
  // It runs from the foot of the windscreen to the foot of the rear one, or to the tail when the back is open.
  const WALL = d.fender && hatch ? 0.012 : 0.022, bay = d.fender ? Z.A : Math.max(...S.band[X.A].map((p) => p[2])), openBack = hatch || isVan, cabinEnd = openBack ? last : X.C;
  const inCabin = ({ patch, i }) => ['side', 'roof', 'screen', 'rear'].includes(patch) || (patch === 'deck' && openBack) || (['band', 'under'].includes(patch) && i >= X.A && i < cabinEnd);
  const cabinSkin = lod.open ? M.f.filter((f) => f.mat !== 'Glass' && inCabin(f.tag)) : [], sunk = (f) => !f.n && f.tag.patch !== 'under';
  const lining = M.lining(cabinSkin.filter((f) => !sunk(f)), cabinSkin.filter(sunk), WALL, 'Interior', { chart: 'other' }, d.fender ? Z.A + 0.05 : Math.min(...S.band[X.A].slice(0, 5).map((p) => p[2])));

  const airy = d.top === 'open' || d.top === 'targa'; if (airy) more.openTop(k, lining);

  if (d.radiator) for (const f of pick((p, i, j) => p === 'band' && i < X.noseCorner && j >= 1)) f.mat = 'Chrome'; // a plated shell round the radiator
  // ---- lamps and grille: cells of the nose and tail, sunk in place ---------------------------------------------
  const rimMat = d.trim, band = d.grille === 'band', wrapF = d.lampWrap && !band ? nF : 4, wrapR = d.lampWrap ? X.tailCorner : last - 4;
  const sink = (cells, w, depth, ring, fill, part) => {
    claim(cells, part);
    if (lod.detail) { claim(M.inset(cells, w, depth, ring, 'Trim'), part).forEach((f) => S.skin.push(f)); }
    if (fill) for (const f of cells) f.mat = fill;
    return cells;
  };
  const roundish = lod.detail > 0 && (d.lamps === 'round' || d.lamps === 'twin'); // far away a flat lamp will do
  const disc = (at, r, mat, part, out = 0.012, ring = 'Chrome', bowl = false) => {
    // a shallow lens facing along the surface normal, flattened towards straight ahead
    const n = norm([at.n[0] * 0.35, at.n[1] * 0.3, at.n[2]]), x = norm(cross([0, 1, 0], n)), y = cross(n, x), seg = lod.detail > 1 ? 14 : lod.detail ? 8 : 6;
    const ringAt = (rr, o) => Array.from({ length: seg }, (_, i) => { const a = (i / seg) * Math.PI * 2; return M.loose(add(at.p, add(mul(n, o), add(mul(x, Math.cos(a) * rr), mul(y, Math.sin(a) * rr))))); });
    const rs = [ringAt(r, -0.03), ringAt(r, out), ringAt(r * 0.86, out)], c = M.loose(add(at.p, mul(n, out + r * 0.12))), fs = [];
    for (let i = 0; i < seg; i++) { const j = (i + 1) % seg;
      fs.push(M.face([rs[0][i], rs[0][j], rs[1][j], rs[1][i]], ring, {}), M.face([rs[1][i], rs[1][j], rs[2][j], rs[2][i]], ring, {})); if (!bowl) fs.push(M.face([rs[2][i], rs[2][j], c], mat, {})); }
    if (!bowl) M.shade(fs.filter((_, i) => i % 3 === 2), 60);
    else { // a mirror sinking in from the rim, the lit bulb's glow in the middle of it
      const deep = ringAt(r * 0.5, out - r * 0.2), heart = M.loose(add(at.p, mul(n, out - r * 0.08))), dish = [], glow = [];
      for (let i = 0; i < seg; i++) { const j = (i + 1) % seg; dish.push(M.face([rs[2][i], rs[2][j], deep[j], deep[i]], 'Chrome', {})); glow.push(M.face([deep[i], deep[j], heart], mat, {})); }
      M.shade(dish, 60); M.shade(glow, 60); fs.push(...dish, ...glow);
    }
    claim(fs, part);
  };
  for (const [m, s] of SIDES) {
    const part = node(`Headlight_${s}`, 'Body', [0, 0, 0], { light: 'head' });
    const cells = pick((p, i, j, sd) => p === 'band' && sd === m && i >= 2 && i < wrapF && j === 3);
    const pods = d.lamps === 'pods' || d.lamps === 'hooded', shaped = d.lamps === 'quads' || d.lamps === 'claws', hidden = pods || (d.lamps === 'popup' && lod.detail > 0); // lids in the paint, small lamps in the bumper
    const base = hidden ? 'Paint' : roundish ? (d.lamps === 'round' ? (d.kind === 'offroader' && d.grille !== 'slots' ? 'Trim' : 'Paint') : 'Trim') : d.lamps === 'slim' ? 'Trim' : 'LightHead';
    if (shaped) { claim(cells, 'Body'); faces.lamp(k, m, part); } else if (band && !/rect|swept|popup|pods|hooded/.test(d.lamps)) claim(cells, part); else if (pods) { claim(cells, 'Body'); const q = (d.lamps === 'hooded' ? vintage.hooded : d.fender ? prewar.lamp : vintage.pod)(k, m, part); disc(q, q.r, 'LightHead', part, 0.006, 'Chrome', lod.detail > 1); } else if (d.lampRing && roundish) claim(cells, 'Body'); else sink(cells, hidden || (roundish && d.lamps === 'round') ? 0.004 : 0.009, hidden ? 0.002 : 0.014, hidden ? 'Trim' : d.lamps === 'round' ? base : rimMat, base, part);
    if (hidden && !pods) for (const [c, mat, w] of [[2.75, 'LightHead', 0.17], [3.75, 'LightIndicator', 0.12]]) { const q = S.bandAt(c, 2.35, m); claim(M.box(add(q.p, mul(q.n, 0.002)), [w, 0.042, 0.02], mat, {}, { chamfer: 0.008, frame: frameAt(q) }), part); }
    const h = d.lampTop - d.lampBottom, w = len(sub(S.bandAt(4, 3.5).p, S.bandAt(2, 3.5).p));
    if (roundish && d.lamps === 'round') disc(S.bandAt(3, 3.5, m), Math.min(h * 0.56, w * 0.48, 0.1), 'LightHead', part, 0.02, d.lampRing ?? 'Chrome');
    if (roundish && d.lamps === 'twin') for (const c of [2.5, 3.5]) disc(S.bandAt(c, 3.5, m), Math.min(h * 0.44, w * 0.235), 'LightHead', part, 0.004);
    if (d.lamps === 'swept' && lod.detail) for (const c of [2.7, 3.55]) disc(S.bandAt(c, 3.5, m), Math.min(h * 0.33, w * 0.17), 'LightHead', part, 0.001, 'Trim');
    if (d.lamps === 'slim') {
      const path = Array.from({ length: 2 * (wrapF - 2) + 1 }, (_, k) => { const q = S.bandAt(clamp(2.12 + k * 0.5 * ((wrapF - 2.24) / (wrapF - 2)), 2, wrapF), 3.72, m); return { p: add(q.p, mul(q.n, -0.012)), n: norm([q.n[0], 0, q.n[2]]) }; });
      claim(M.sweep(path, [[-0.004, -0.013], [0.007, -0.011], [0.007, 0.011], [-0.004, 0.013]], 'LightHead', {}), part);
      for (const c of [2.6, 3.3]) disc(S.bandAt(c, 3.3, m), Math.min(h * 0.2, 0.026), 'LightHead', part, -0.004, 'Trim');
    }
    if (!d.lampWrap && d.bumper === 'plastic') sink(pick((p, i, j, sd) => p === 'band' && sd === m && i >= 4 && i <= X.noseEnd - 1 && j === 3), 0.007, 0.008, 'Trim', 'LightIndicator', part);

    if (loaded) continue;
    const tp = node(`Taillight_${s}`, 'Body', [0, 0, 0], { light: 'tail' });
    if (d.tails === 'stalk') { prewar.tailLamp(k, m, tp); continue; } if (d.tails === 'button') { const q = S.bandAt(X.tailCorner + 0.4, 3.5, m); disc(q, d.tailLampSize ?? 0.045, 'LightTail', tp, 0.022); continue; } if (d.tails === 'bolted') { field.tailLamp({ ...k, last }, m, tp); continue; }
    const tall = d.tails === 'tall', from = tall ? (isPickup || isVan ? X.tailCorner : X.tailCorner) : wrapR, to = tall ? last - 3 : last - 2;
    const tc = pick((p, i, j, sd) => p === 'band' && sd === m && i >= from && i < to && (j === 3 || (tall && j === 4)));
    for (const f of tc) f.mat = 'LightTail';
    if (tall) for (const f of tc) { if (f.tag.j === 3 && f.tag.i >= last - 4) f.mat = /20s|30s|40|50|60|70/.test(d.era) ? 'LightTail' : 'LightReverse'; if (f.tag.j === 4 && f.tag.i < last - 4 && !/20s|30s|40|50|60/.test(d.era)) f.mat = 'LightIndicator'; }
    else for (const f of tc) { if (f.tag.i === last - 3 && !/20s|30s|40|50|60|modern/.test(d.era)) f.mat = /70/.test(d.era) ? 'LightIndicator' : 'LightReverse'; }
    sink(tc, 0.009, 0.008, /20s|30s|40|50|60|70/.test(d.era) ? 'Chrome' : 'Trim', null, tp);
  }
  const barsAcross = (r0, r1, n, c1, mat, part, depth) => {
    if (lod.detail < 2) return;
    for (let k = 0; k < n; k++) {
      const r = lerp(r0, r1, (k + 1) / (n + 1)), path = [];
      for (let c = -c1; c <= c1 + 1e-6; c += 1) { const cc = Math.sign(c) * Math.min(Math.abs(c), c1 - 0.03), q = S.bandAt(Math.abs(cc), r, cc < 0 ? -1 : 1); path.push({ p: add(q.p, [0, 0, -depth]), n: [0, 0, 1] }); }
      claim(M.sweep(path, [[0, -0.005], [0.014, -0.004], [0.014, 0.004], [0, 0.005]], mat, {}, 0, false), part);
    }
  };
  node('Grille', 'Body', [0, 0, 0]);
  if (band) { // one dark band from corner to corner, with the lamps in it
    const own = /rect|swept|quads|claws|pods|hooded|popup/.test(d.lamps), all = pick((p, i, j) => p === 'band' && i < (own ? 2 : 4) && j === 3);
    if (lod.detail) claim(M.inset(all, 0.01, 0.02, rimMat, 'Trim'), 'Grille').forEach((f) => S.skin.push(f));
    for (const f of all) { f.mat = 'Trim'; if (f.tag.i < 2) f.part = 'Grille'; } barsAcross(3, 4, d.grilleBars, 2, 'Plastic', 'Grille', 0.016);
  } else if (faces.grille(k)) { /* drawn */ } else if (d.grille !== 'none') {
    const slots = d.grille === 'slots', big = d.grille === 'big' || slots, rows = big ? [2, 3] : [3], split = d.grille === 'split'; if (d.front === 'tall') rows.push(4);
    sink(pick((p, i, j) => p === 'band' && i < 2 && rows.includes(j)), 0.012, 0.028, d.grille === 'slats' ? 'Paint' : rimMat, 'Trim', 'Grille');
    const nb = Math.round(d.grilleBars * (big ? 1.6 : 1));
    if (split) { const a = S.bandAt(0, 2.1).p, b = S.bandAt(0, 4.9).p, at = mix(a, b, 0.5); claim(M.box([0, at[1], at[2] + 0.005], [0.27, b[1] - a[1], 0.13], 'Paint', {}, { taper: 0.6, chamfer: 0.02, frame: { x: [1, 0, 0], y: norm(sub(b, a)), z: norm(cross([1, 0, 0], sub(b, a))) } }), 'Grille'); } // a beak between two mouths
    if (split && d.shell === 'stripped') { /* somebody has the bars on his own car now */ } else if (slots) { const old = d.wings === 'round'; if (lod.detail) for (let i = 0; i <= d.grilleBars; i++) { // body-coloured posts, dark slots between them
      const c = lerp(-1.93, 1.93, i / d.grilleBars), m = Math.sign(c) || 1, a = S.bandAt(Math.abs(c), 2.12, m).p, b = S.bandAt(Math.abs(c), d.front === 'tall' ? 4.88 : 3.88, m).p; const bar = M.box(add(mix(a, b, 0.5), [0, 0, -0.016]), [(S.bandAt(2, 3).p[0] * 2 / d.grilleBars) * (old ? 0.26 : 0.48), b[1] - a[1], 0.03], d.fender ? (d.fender === 'full' ? d.trim : 'Mechanical') : old ? 'Trim' : /offroader|pickup/.test(d.kind) ? 'Paint' : d.trim, {}, { frame: { x: [1, 0, 0], y: norm(sub(b, a)), z: norm(cross([1, 0, 0], sub(b, a))) } }), hid = new Set(old ? bar.filter((f) => { const n = M.flat(f); return n[2] < -0.7 || n[1] < -0.7; }) : []); if (hid.size) M.f = M.f.filter((f) => !hid.has(f)); claim(bar.filter((f) => !hid.has(f)), 'Grille'); // nobody sees the back of a bar
    } } else if (d.grille === 'slats') vintage.slats(k); else barsAcross(big ? 2 : 3, d.front === 'tall' ? 5 : 4, d.front === 'tall' ? Math.round(nb * 1.7) : nb, 2, !d.brightGrille && (d.grille === 'mesh' || d.bumper === 'plastic' || big) ? 'Plastic' : 'Chrome', 'Grille', 0.026);
  }

  if (loaded) more.truckFace(k, sink);

  // ---- bumpers -------------------------------------------------------------------------------------------------
  const wrapBumper = d.bumper === 'body' || d.bumper === 'plastic';
  const ends = [['Bumper_Front', (i) => i <= X.noseEnd, 1], ['Bumper_Rear', (i) => i >= X.tailEnd - 1, -1]];
  if (d.cladding) for (const f of pick((p, i, j) => p === 'band' && j === 0)) f.mat = 'Plastic';
  const belt = new Set(airy ? S.band.slice(X.A, (d.top === 'targa' ? X.B : X.C) + 1).flatMap((c) => [1, -1].map((m) => M.vert([c[6][0] * m, c[6][1], c[6][2]]))) : []);
  const cutPanel = (faces, part, jamb = WALL, gap = 0.0035) => {
    const r = M.cut(faces, gap, lod.open ? WALL : lod.detail ? 0.008 : 0, lod.detail ? (lod.open ? jamb : 0.012) : 0, faces.find((f) => f.mat === 'Paint' || f.mat === 'Plastic')?.mat ?? 'Paint', 'Trim', { chart: 'other' }, { chart: 'other' }, jamb === WALL ? lining.at : undefined);
    claim(r.fold, part); claim(r.jamb, 'Body');
    if (airy) { const air = new Set(r.jamb.filter((f) => belt.has(f.v[0]) && belt.has(f.v[1]))); M.f = M.f.filter((f) => !air.has(f)); } // nothing above an open door
    return r;
  };
  for (const [part, inEnd, dir] of ends) {
    if (loaded && dir < 0) continue;
    node(part, 'Body', [0, 0, 0]);
    if (d.winch && dir > 0) for (const f of pick((p, i, j) => p === 'band' && i < X.noseEnd && j < 2)) f.mat = 'Underbody'; // the frame shows here
    if (d.winch && dir > 0 && d.ram === 'none') { vintage.winch(k, part); continue; }
    if (d.fender && !wrapBumper) { if (d.ram === 'none' || dir < 0) prewar.bumper(k, part, dir); continue; }
    if (d.bumper === 'none') continue;
    if (d.bumper === 'bars') { for (const r of lod.detail ? [1.4, 1.95] : [1.7]) bumperSweep(part, dir, r, [[-0.01, -0.024], [0.034, -0.024], [0.048, -0.01], [0.048, 0.01], [0.034, 0.024], [-0.01, 0.024]], 'Chrome', 0.3); continue; }
    if (wrapBumper) {
      const corners = d.mouth === 'corners', tall = d.grille === 'horseshoe' || d.grille === 'nostrils'; // these come down into the bumper
      if (dir > 0 && !tall && d.mouth !== 'none') { sink(pick((p, i, j) => p === 'band' && i < (d.bumper === 'body' && !corners ? 3 : 2) && j === 1), 0.03, 0.03, d.bumper === 'body' ? 'Paint' : 'Plastic', 'Trim', part); if (d.bumper === 'body') barsAcross(1.15, 1.85, 2, corners ? 2 : 2.8, 'Plastic', part, 0.028); }
      const region = S.skin.filter((f) => f.tag.patch === 'band' && inEnd(f.tag.i) && f.tag.j <= 1);
      if (d.bumper === 'plastic') for (const f of region) if (f.mat === 'Paint') f.mat = 'Plastic';
      claim(region, part);
      if (lod.detail) cutPanel(region, part);
      if (dir > 0 && corners) faces.intakes(k, part);
      if (d.bumper === 'plastic') { // stands proud of the body
        const moved = new Map();
        for (const f of M.f) if (f.part === part) f.v.forEach((v, k) => { const p = M.p[v], n = f.n?.[k]; if (n && !moved.has(v)) moved.set(v, mul(norm([n[0], 0, n[2]]), 0.022 * clamp((Math.abs(p[2]) - Math.abs(dir > 0 ? Z.F : Z.R) - d.wheelRadius) / 0.12, 0, 1))); });
        for (const f of M.f) if (f.part === part) f.v.forEach((v) => { if (!moved.has(v)) moved.set(v, [0, 0, 0]); });
        for (const [v, o] of moved) M.p[v] = add(M.p[v], o);
      }
      if (d.bumper === 'plastic' && lod.detail > 1) bumperSweep(part, dir, 1.55, [[0.018, -0.014], [0.03, -0.01], [0.03, 0.01], [0.018, 0.014]], 'Trim', 0.6);
    } else {
      const beam = d.bumper === 'steel';
      bumperSweep(part, dir, 1.72, beam && d.field ? [[0.0, -0.06], [0.08, -0.06], [0.08, 0.06], [0.0, 0.06]] : beam ? [[0.0, -0.07], [0.075, -0.07], [0.09, -0.055], [0.09, 0.055], [0.075, 0.07], [0.0, 0.07]] : [[-0.01, -0.05], [0.03, -0.052], [0.052, -0.03], [0.057, 0], [0.052, 0.028], [0.034, 0.045], [-0.01, 0.042]], beam ? 'Trim' : d.bumperPaint ? 'Paint' : 'Chrome', beam ? 0.0 : 0.55);
      if (!beam && d.bumperPaint && lod.detail) for (const m of [1, -1]) bumperSweep(part, dir, 1.72, [[-0.01, -0.058], [0.036, -0.06], [0.064, -0.034], [0.064, 0.036], [0.036, 0.054], [-0.01, 0.05]], 'Trim', 0.6, m); // rubber ends
      if (!beam && !d.bumperPaint && !/20s|30s|40|50|60/.test(d.era) && lod.detail > 1) bumperSweep(part, dir, 1.72, [[0.045, -0.013], [0.064, -0.011], [0.064, 0.011], [0.045, 0.013]], 'Rubber', 0.45);
      if (!beam && !d.bumperPaint && /20s|30s|40|50|60/.test(d.era) && lod.detail > 1) for (const m of [1, -1]) { const q = S.bandAt(dir > 0 ? 1.6 : last - 1.6, 1.72, m); claim(M.box(add(q.p, mul(q.n, 0.045)), [0.035, 0.15, 0.06], 'Chrome', {}, { chamfer: 0.012, taper: 0.8, frame: { x: [q.n[2], 0, -q.n[0]], y: [0, 1, 0], z: q.n } }), part); }
    }
  }
  if (d.bullets && nodes.has('Bumper_Front') && d.bumper === 'blade') fifties.bullets(k, 'Bumper_Front');
  function bumperSweep(part, dir, r, profile, mat, reach, only = 0) { // only = 1 or -1: just the end on that side
    if (!lod.detail) profile = [[-0.01, -0.05], [0.055, -0.04], [0.055, 0.035], [-0.01, 0.045]];
    const half = [], end = dir > 0 ? X.noseEnd : X.tailEnd;
    const c0 = dir > 0 ? 0 : last, step = dir > 0 ? 1 : -1;
    for (let c = c0; c !== end + step; c += step) half.push(c);
    if (reach) half.push(end + step * reach); else half.splice(-1, 1);
    const y = S.bandAt(c0, r).p[1];
    const at = (c, m) => { let lo = 0, hi = 4; for (let k = 0; k < 18; k++) { const h = (lo + hi) / 2; if (S.bandAt(c, h).p[1] < y) lo = h; else hi = h; } const q = S.bandAt(c, lo, m); return { p: [q.p[0], y, q.p[2]], n: norm([q.n[0], 0, q.n[2]]) }; };
    const R = half.slice(1).reverse().map((c) => at(c, -1)), L = half.map((c) => at(c, 1));
    const wrap = half.findIndex((c) => (dir > 0 ? c >= 4 : c <= last - 4));
    claim(M.sweep(only > 0 ? L.slice(wrap) : only < 0 ? half.slice(wrap).map((c) => at(c, -1)) : [...R, ...L], profile, mat, {}, 38), part);
  }

  // ---- doors and lids ---------------------------------------------------------------------------------------------
  if (d.intakes) more.intakes(k);
  const inner = []; // lids outside the cabin: they need a back of their own
  const LID = 0.03; // how deep their jambs go
  const doorParts = {}, sideways = (m, L) => { const v = [m * 0.1, 0, -L * 0.96], l = len(v); return { axis: v.map((q) => q / l), max: l }; };
  for (const [m, s] of SIDES) for (const [id, a, b, only] of doorSpans) {
    if (only && only !== m) continue;
    const part = `Door_${id}${s}`;
    const region = S.skin.filter((f) => f.tag.side === m && ((f.tag.patch === 'band' && f.tag.i >= a && f.tag.i < b && f.tag.j >= 1) || (f.tag.patch === 'side' && f.tag.i >= col(a) && f.tag.i < col(b) && f.tag.j <= 2)));
    const hingeP = a === X.A ? S.house[0][0] : S.band[a][3]; // always at the door's foremost edge, or it would swing into the car
    node(part, 'Body', [hingeP[0] * m - 0.03 * m, hingeP[1], hingeP[2] - 0.01], { ...(only || (d.sliders && id === 'R') ? { slide: sideways(m, S.band[a][3][2] - S.band[b][3][2]) } : { hinge: { axis: [0, 1, 0], max: -m * 1.15 } }), part: 'door' });
    region.forEach((f) => { if (!f.part) f.part = part; });
    if (lod.detail) cutPanel(region, part); node(`Window_${id}${s}`, part, [0, 0, 0]);
    doorParts[part] = [a, b, m];
  }
  for (const n of ['Window_FL', 'Window_FR', 'Window_RL', 'Window_RR']) if (nodes.has(n)) { const nn = nodes.get(n); nn.pivot = nodes.get(nn.parent).pivot; }

  const hoodRegion = pick((p, i) => p === 'hood' && i < nF - 1), hz = S.hood[0].at(-1);
  node('Hood', 'Body', [0, hz[1] - 0.02, hz[2] - 0.0], { hinge: { axis: [1, 0, 0], max: -0.95 }, part: 'hood' });
  k.halves = d.hood === 'hinged' && lod.open && d.scoop === 'none' && d.blower === 'none' && d.shell !== 'stripped'; // folds up from the middle; the spine between the halves stays
  let hoodCut = null;
  if (k.halves) {
    const top = S.hood[0], line = norm(sub(top[0], top.at(-1))), jamb = [];
    for (const [m, part] of [[1, 'Hood'], [-1, 'Hood_R']]) {
      const half = hoodRegion.filter((f) => f.tag.side === m), at = { hinge: { axis: line, max: m * 1.1 }, part: 'hood' }; node(part, 'Body', top.at(-1), at); Object.assign(nodes.get(part), { pivot: top.at(-1), ...at });
      claim(half, part); inner.push([part, half]); jamb.push(...cutPanel(half, part, LID).jamb);
    }
    hoodCut = { jamb: jamb.filter((f) => f.v.some((v) => Math.abs(M.p[v][0]) > 0.02)) };
  } else { claim(hoodRegion, 'Hood'); inner.push(['Hood', hoodRegion]); if (lod.detail) hoodCut = cutPanel(hoodRegion, 'Hood', LID); }

  const lampTo = d.tails === 'tall' ? last - 3 : last - 2;
  let trunkCut = null;
  if (loaded) { more.cargoBed(k); node('RearWindow', 'Body', [0, 0, 0]); }
  else if (isVan) for (const [m, s] of SIDES) {
    const part = `Door_B${s}`, region = S.skin.filter((f) => f.tag.side === m && ((f.tag.patch === 'rear' && f.tag.j <= 2) || f.tag.patch === 'deck' || (f.tag.patch === 'band' && f.tag.i >= last - 4 && (f.tag.j === 5 || (f.tag.i >= lampTo && f.tag.j >= 2)))));
    const p = S.band[last - 4][3]; node(part, 'Body', [p[0] * m, p[1], p[2]], { hinge: { axis: [0, 1, 0], max: -m * 1.7 }, part: 'door' });
    region.forEach((f) => { if (!f.part) f.part = part; }); if (lod.detail) cutPanel(region, part);
    node(`RearWindow_${s}`, part, nodes.get(part).pivot);
  } else {
    let region, piv, hinge;
    if (isPickup) { region = S.skin.filter((f) => f.tag.patch === 'band' && f.tag.i >= last - 4 && (f.tag.j === 5 || (f.tag.i >= lampTo && f.tag.j >= 2))); piv = S.band[last][2]; hinge = null; }
    else if (hatch) { region = S.skin.filter((f) => (f.tag.patch === 'rear' && f.tag.j <= 2) || f.tag.patch === 'deck' || (f.tag.patch === 'band' && f.tag.i >= last - 4 && (f.tag.j === 5 || (f.tag.i >= lampTo && f.tag.j >= 2)))); piv = S.roof[0].at(-1); hinge = { axis: [1, 0, 0], max: 1.25 }; }
    else { region = S.skin.filter((f) => (f.tag.patch === 'deck' && f.tag.i < 4) || (f.tag.patch === 'band' && f.tag.i >= last - 4 && (f.tag.j >= 4 || (f.tag.i >= lampTo && f.tag.j === 3)))); piv = S.deck[0][0]; hinge = { axis: [1, 0, 0], max: 0.95 }; }
    let px = 0; if (hatch && d.spare === 'tail') { px = -S.band[last - 4][3][0]; piv = S.band[last - 4][3]; hinge = { axis: [0, 1, 0], max: 1.7 }; } // the spare is heavy: the gate swings
    else if (hatch && d.top === 'open') { piv = S.band[last][2]; hinge = { axis: [1, 0, 0], max: -1.5 }; }
    node('Trunk', 'Body', [px, piv[1] - 0.02, piv[2]], { ...(hinge && { hinge }), part: hatch ? 'hatch' : 'trunk' });
    region.forEach((f) => { if (!f.part) f.part = 'Trunk'; }); if (lod.detail) trunkCut = cutPanel(region, 'Trunk', hatch ? WALL : 0.018); if (!hatch) inner.push(['Trunk', region]);
    node('RearWindow', hatch ? 'Trunk' : 'Body', hatch ? nodes.get('Trunk').pivot : [0, 0, 0]);
  }
  if (isPickup && !loaded) { // the bed: the deck pushed straight down, walls and all
    const bed = pick((p, i, j) => p === 'deck' && i < 4 && j >= 1 && j < X.tailCorner - X.C - 1);
    const lip = M.inset(bed, 0.012, d.bed, 'Trim', 'Paint'); for (const f of lip) S.skin.push(f);
    for (const f of bed) f.mat = 'Plastic';
    if (lod.detail > 1) for (const m of [1, -1]) claim(M.box([m * (S.wellX + 0.12), d.beltRearY - d.bed + 0.13, Z.R], [0.34, 0.26, d.wheelRadius * 2 + 0.12], 'Paint', {}, { chamfer: 0.05 }), 'Body');
  }

  // ---- insides: only when things can open or be looked into --------------------------------------------------------
  const backs = (faces, off, mat, part) => {
    const m2 = new Map(), nn = new Map();
    for (const f of faces) f.v.forEach((v, k) => nn.set(v, add(nn.get(v) ?? [0, 0, 0], f.n?.[k] ?? M.flat(f))));
    for (const [v, n] of nn) m2.set(v, M.loose(sub(M.p[v], mul(norm(n), off))));
    for (const f of faces) claim([M.face([...f.v].reverse().map((v) => m2.get(v)), mat, { chart: 'other' }, f.n && [...f.n].reverse().map((n) => mul(n, -1)))], part);
  };
  if (lod.open) for (const [part, region] of inner) backs(region, WALL, 'Underbody', part);
  for (const [f, from] of lining.faces) f.part = /^(Door|Trunk)/.test(from?.part ?? '') ? from.part : 'Body'; // a door takes its lining along
  if (opt.interior && lod.open) { // door seals: a narrow strip just behind the joint, because edges that only touch still sparkle on screen
    const body = new Set(); for (const [f] of lining.faces) if (f.part === 'Body') f.v.forEach((a, k) => body.add(a + '_' + f.v[(k + 1) % f.v.length]));
    for (const [f] of lining.faces) if (f.part !== 'Body') f.v.forEach((a, k) => {
      const b = f.v[(k + 1) % f.v.length]; if (!body.has(b + '_' + a)) return;
      const n = M.flat(f), A = sub(M.p[a], mul(n, 0.002)), B = sub(M.p[b], mul(n, 0.002)), side = mul(norm(cross(n, sub(B, A))), 0.007);
      claim([M.face([sub(A, side), sub(B, side), add(B, side), add(A, side)].map((p) => M.loose(p)), 'Interior', { chart: 'other' })], 'Body');
    });
    buildInterior();
  }
  else { const drop = new Set(lining.faces.map(([f]) => f).filter((f) => f.part === 'Body')); M.f = M.f.filter((f) => !drop.has(f)); }
  const well = (cut, depthY, part, zMin = -Infinity, zMax = Infinity) => { // zMin, zMax: keep out of the cabin // a tub hanging from the jamb of a lid
    const rim = cut.jamb.map((f) => [f.v[3], f.v[2]]);
    let c = [0, 0, 0]; for (const [a] of rim) c = add(c, mul(M.p[a], 1 / rim.length)); c = [0, depthY, c[2]];
    const cid = M.loose(c), a1 = new Map(), a2 = new Map();
    const lim = S.wellX - 0.02, slim = d.fender ? 0.92 : 1, deep = d.fender ? 0.05 : 0.03; // a hood that narrows and bends needs its tub further in
    for (const [a, b] of rim) for (const v of [a, b]) if (!a1.has(v)) { const p = M.p[v], x = clamp(p[0] * slim, -lim, lim); a1.set(v, M.loose([x, Math.min(p[1] - 0.01, Math.max(depthY, p[1] - deep)), clamp(p[2], zMin, zMax)])); a2.set(v, M.loose([x, Math.min(depthY, p[1] - 0.02), clamp(p[2], zMin, zMax)])); }
    for (const [a, b] of rim) claim([M.face([a, b, a1.get(b), a1.get(a)], 'Underbody', {}), M.face([a1.get(a), a1.get(b), a2.get(b), a2.get(a)], 'Underbody', {}), M.face([a2.get(a), a2.get(b), cid], 'Underbody', {})], part);
  };
  if (lod.open) { well(hoodCut, S.floorY + 0.08, 'Body', bay + 0.06, loaded ? Math.min(...[0, 1, 2].flatMap((c) => [2, 3, 4, 5].map((r) => S.band[c][r][2]))) - 0.06 : Infinity); // a lorry's upright nose: stay behind its sunken grille
     if (!hatch && !isPickup && trunkCut) well(trunkCut, S.floorY + 0.12, 'Body', -Infinity, Math.min(S.deck[0][0][2], ...S.band[X.C].map((p) => p[2])) - 0.03); }
  if (opt.engine && lod.open) {
    const fw = Math.min(S.wellX, 0.6), y = S.floorY + 0.12, top = (rearEngine ? Math.min(d.beltRearY, d.tailY) - 0.05 : Math.min(d.noseY, d.cowlY)) - 0.09, z = rearEngine ? clamp(S.deck[0][0][2] - 0.36, Z.tail + 0.36 + (d.round ? 0.14 : 0), 9) : clamp(Z.F + 0.02, S.band[X.archF][0][2] - 0.6, Z.nose - 0.35);
    const h = Math.max(0.16, (top - y) * 0.72);
    node('Engine', 'Body', [0, y, z], { part: 'engine' }); claim(M.box([0, y + h / 2, z], [0.42, h, 0.46], 'Mechanical', {}, { chamfer: 0.05 }), 'Engine'); claim(M.box([0, y + h + 0.03, z], [0.26, 0.07, 0.4], 'Trim', {}, { chamfer: 0.02 }), 'Engine');
    if (!isVan && !rearEngine) claim(M.box([0, y + h * 0.5, Math.min(Z.nose - 0.22, z + 0.36)], [d.fender ? Math.min(0.62, S.band[X.noseEnd][3][0] * 1.7) : 0.62, h * 0.95, 0.05], 'Trim', {}), 'Engine');
    const bz = z + (rearEngine && d.round ? 0.1 : -0.12), bx = d.fender ? Math.min(fw - 0.12, S.band[X.archF][3][0] - 0.16) - (d.round ? 0.1 : 0) : fw - 0.12 - (d.round ? 0.18 : 0); node('Battery', 'Body', [bx, y + h * 0.75, bz], { part: 'battery' }); claim(M.box([bx, y + h * 0.7, bz], [0.17, 0.19, 0.25], 'Trim', {}, { chamfer: 0.01 }), 'Battery');
  }
  /** Where the front seats and the bench behind them go. In a very short car the front ones move up a little and the bench back over the axle, until there is room for knees. */
  function rows2(zs) { const zb = Math.max(zs - 0.82, Z.R + (hatch ? 0.32 : 0.42)), tight = d.seats > 2 && !crew && !d.rows ? Math.max(0, 0.58 - (zs - zb)) : 0, fore = Math.min(d.top === 'open' ? 0.16 : 0.12, tight); return [zs + fore, zb - Math.min(0.27, tight - fore)]; }
  function buildInterior() {
    const hide = (d.leather ?? 'none') === 'none' ? 'Interior' : 'Leather';
    const fy = S.floorY + 0.06, w = d.width / 2 - 0.13;
    // dashboard follows the foot of the screen, from door to door
    // a lorry's door begins far back: there the whole workplace moves forward until the seats are inside
    const dash = S.topZ(front) - (d.forward ? 0.3 : 0.1), dz = d.cab && d.screenBase < 0 ? Math.max(dash, Math.min(S.topZ(X.A) - 0.3, S.topZ(X.B) + 1.18)) : dash;
    claim(M.box([0, d.cowlY - 0.075, dz], [S.house[col(front)][1][0] * 2 - (d.forward ? 0.12 : 0.06), 0.19, 0.34], 'Interior', {}, { chamfer: 0.04 }), 'Body');
    const seatH = fy + (d.height > 1.6 ? 0.3 : 0.2), zs = Math.max(Math.min(dz - 0.72, S.topZ(X.B) + 0.42), d.round && d.seats === 2 ? Z.C + 0.72 : -9), low = d.round && d.seats === 2 ? 0.42 : 0.56, bx = w * 0.5;
    const seat = (x, z, wd, name, back = 0.56) => {
      const tilt = 0.24, fr = { x: [1, 0, 0], y: norm([0, 1, -tilt]), z: norm([0, tilt, 1]) }, hTop = Math.min(back, d.height - seatH - 0.28);
      node(name, 'Body', [x, seatH, z], { part: 'seat' });
      claim(M.box([x, seatH, z], [wd, 0.16, 0.5], hide, {}, { chamfer: 0.035 }), name);
      claim(M.box(add([x, seatH + 0.04 + hTop / 2, z - 0.26], [0, 0, -tilt * hTop * 0.4]), [wd * 0.96, hTop, 0.13], hide, {}, { chamfer: 0.06, frame: fr }), name);
    };
    const [zf, zr] = rows2(zs); seat(bx, zf, 0.5, 'Seat_FL', low); seat(-bx, zf, 0.5, 'Seat_FR', low);
    if ((!isVan || d.glazed) && (!isPickup || crew) && d.seats > 2) for (let q = 0; q < (d.rows ?? 1); q++) seat(0, crew ? Math.max(zs - 0.9, Z.C + 0.42) : d.rows ? lerp(zs - 0.86, Math.min(zs - 1.0, Z.tail + 0.52), q / Math.max(1, d.rows - 1)) : zr, Math.min(w * 1.75, S.wellX * 2 - 0.07), q ? `Seat_Row_${q + 2}` : 'Seat_Rear', 0.5);
    if (d.galley) campers.vanLife(k, { fy, w, zs });
    const sw = [bx, d.cowlY - 0.03, dz - 0.27]; node('SteeringWheel', 'Body', sw, { part: 'steering' });
    if (lod.detail > 1) {
      const ax = norm([0, 0.42, -1]), u = [1, 0, 0], v = cross(ax, u), ring = (r, o, n = 12) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; return M.loose(add(sw, add(mul(ax, o), add(mul(u, Math.cos(a) * r), mul(v, Math.sin(a) * r))))); });
      const rs = [ring(0.19, 0), ring(0.175, 0.012), ring(0.16, 0), ring(0.175, -0.012)], fs = [];
      for (let k = 0; k < 4; k++) for (let i = 0; i < 12; i++) fs.push(M.face([rs[k][i], rs[k][(i + 1) % 12], rs[(k + 1) % 4][(i + 1) % 12], rs[(k + 1) % 4][i]], 'Trim', {}));
      M.shade(fs, 90); claim(fs, 'SteeringWheel'); claim(M.box(sw, [0.33, 0.035, 0.02], 'Trim', {}, { frame: { x: u, y: v, z: ax } }), 'SteeringWheel');
    }
    if (isVan && !d.glazed) { // bulkhead behind the seats
      const zb = Math.min(S.topZ(X.B) - 0.12, zs - 0.5), sheet = (z) => [[-w, fy, z], [w, fy, z], [w * 0.93, d.height - 0.12, z], [-w * 0.93, d.height - 0.12, z]], A = sheet(zb), B = sheet(zb - 0.02);
      claim(M.solid([A, B, ...A.map((_, i) => { const j = (i + 1) % 4; return [A[i], A[j], B[j], B[i]]; })], 'Interior', {}), 'Body');
    }
  }

  // ---- bolt-ons -----------------------------------------------------------------------------------------------------
  if (lod.detail) for (const [m, s] of SIDES) {
    const part = nodes.has(`Door_F${s}`) ? `Door_F${s}` : 'Body';
    if (d.mirror === 'round' && d.wings === 'round') { const q = S.bandAt(X.doorF + 0.25, 5.2, m).p; vintage.armMirror(k, m, q, node(`Mirror_${s}`, part, nodes.get(part).pivot, { part: 'mirror' })); }
    else if (d.mirror !== 'none') {
      const b = S.house[col(front)][1], pod = d.mirror === 'pod', big = isVan ? 1.5 : 1;
      const o = [b[0] * m + m * (pod ? 0.1 : 0.115), b[1] + 0.07 * big, b[2] - 0.05], name = node(`Mirror_${s}`, part, nodes.get(part).pivot, { part: 'mirror' });
      const mat = pod ? 'Paint' : d.trim, sz = d.mirror === 'round' ? [0.12, 0.12, 0.03] : pod ? [0.19, 0.125 * big, 0.085] : [0.17, 0.1 * big, 0.055];
      claim(M.box(o, sz, mat, {}, { chamfer: d.mirror === 'round' ? 0.037 : 0.03, taper: 0.72 }), name);
      claim(M.box(add(o, [0, 0, -sz[2] / 2 - 0.002]), [sz[0] * 0.86, sz[1] * 0.82, 0.004], 'Chrome', {}, { chamfer: 0.02 }), name);
      claim(M.box([o[0] - m * 0.075, o[1] - 0.045 * big, o[2] + 0.01], [0.1, 0.026, 0.04], pod ? 'Trim' : mat, {}), name);
    }
  }
  if (lod.detail > 1) {
    for (const [part, [a, b, m]] of Object.entries(doorParts)) {
      if (d.handle) { const q = S.bandAt(lerp(a, b, 0.84), 4.4, m), fl = d.handle === 'flush';
        claim(M.box(add(q.p, mul(q.n, fl ? 0.002 : 0.014)), [0.15, 0.024, fl ? 0.012 : 0.022], { chrome: 'Chrome', black: 'Trim', body: 'Paint', flush: 'Chrome' }[d.handle], {}, { chamfer: 0.006, taper: 0.9, frame: frameAt(q) }), part); }
    }
    if (d.rubStrip) {
      const strip = (c0, c1, m, part) => { const path = []; for (let k = 0; k <= 3; k++) { const q = S.bandAt(lerp(c0, c1, k / 3), 2.75, m); path.push({ p: q.p, n: norm([q.n[0], 0, q.n[2]]) }); } claim(M.sweep(path, [[-0.004, -0.018], [0.01, -0.014], [0.01, 0.014], [-0.004, 0.018]], 'Trim', {}), part); };
      for (const [part, [a, b, m]] of Object.entries(doorParts)) strip(a + 0.04, b - 0.04, m, part);
      if (coupe && !isPickup && !d.intakes) for (const m of [1, -1]) strip(X.B + 0.04, X.doorE - 0.02, m, 'Body');
    }
    if (d.bumper === 'blade' && !d.fender) for (const m of [1, -1]) { const q = S.bandAt(3.1, 2.45, m); claim(M.box(add(q.p, mul(q.n, 0.006)), [0.11, 0.045, 0.03], 'LightIndicator', {}, { chamfer: 0.01, taper: 0.85, frame: frameAt(q) }), `Headlight_${m > 0 ? 'L' : 'R'}`); }
    if (d.spear === 'spear' || d.duo === 'flash' && 'spear' in d) fifties.spear(k, doorParts);
    if (d.blinkers) for (const m of [1, -1]) disc(S.bandAt(3.15, 2.5, m), 0.042, 'LightIndicator', `Headlight_${m > 0 ? 'L' : 'R'}`, 0.014, 'Trim');
    const plate = (c, r, part, out) => { const q = S.bandAt(c, r), w = 0.44; if (d.facet) out += Math.abs(q.p[2] - S.bandAt(c ? c - 1 : 1, r).p[2]) * Math.min(1.3, w / 2 / S.bandAt(c ? c - 1 : 1, r).p[0]); /* a pointed end would come through it */ const x = c === last && d.spare === 'tail' ? d.plateX ?? 0 : 0; claim(M.box(add(add(q.p, [x, 0, 0]), mul(q.n, out)), [w, 0.11, 0.012], 'Plate', {}, { frame: frameAt(q) }), part); };
    const proud = d.bumper === 'blade' ? 0.068 : d.bumper === 'steel' ? 0.1 : d.bumper === 'plastic' ? 0.04 : 0.008;
    if (!d.facet && (!d.winch && !(d.fender && !wrapBumper)) || d.ram !== 'none') plate(0, wrapBumper ? (d.grille === 'horseshoe' ? 0.72 : 1.62) : 1.2, 'Bumper_Front', wrapBumper ? proud + (k.proud ?? 0) : d.round ? 0.075 : 0.03);
    if (d.facet) plate(last, 2.55, hatch || isPickup ? 'Trunk' : 'Body', 0.012); else if (!loaded) plate(last, wrapBumper && d.bumper === 'body' && !hatch ? 1.55 : hatch || isPickup ? 2.75 : 3.4, hatch && !isVan || isPickup ? 'Trunk' : wrapBumper && d.bumper === 'body' && !hatch ? 'Bumper_Rear' : isVan ? 'Door_BR' : 'Trunk', 0.008);
    if (!loaded) for (let k = 0; k < d.exhaust; k++) { const x = d.width * 0.27 * (k ? -1 : 1); claim(M.box([-x, S.floorY + 0.03, Z.tail + 0.09], [0.06, 0.06, 0.2], 'Mechanical', {}, { chamfer: 0.018 }), 'Body'); }
  }

  // ---- wheels -----------------------------------------------------------------------------------------------------------
  const axles = [['F', Z.F], ['R', Z.R]]; if (d.axles > 1) axles.push(['M', more.middleAxle(d, Z)]); // R is always the last one
  const hubs = {};
  for (const [ax, zc] of axles) for (const [m, s] of SIDES) {
    const c = ax === 'F' ? X.archF : X.archR, face = S.band[c + Math.round(lod.arch / 2)][0][0];
    const out = d.wings === 'round' ? vintage.track(S, X, d) : loaded && ax !== 'F' ? d.loadW ? d.loadW / 2 - 0.08 : face - 0.05 : face - d.wheelInset, { x, y, R, W } = waste.rig(d, S, zc, { x: out - d.tyreWidth / 2, y: d.wheelRadius, R: d.wheelRadius, W: d.tyreWidth }), hub = [m * x, y, zc], part = node(`Wheel_${ax}${s}`, 'Body', hub, { part: 'wheel', wheel: { radius: R, width: W, side: m > 0 ? 'left' : 'right', axle: { F: 0, R: 1, M: 1 }[ax], steer: ax === 'F' ? 0.6 : 0 } });
    wheel(hub, m, part, R, W); if (d.tyres === 'tractor') waste.lugs(k, hub, m, part, R, W); if (d.tyres === 'mud') waste.blocks(k, hub, m, part, R, W); waste.hubSpike(k, hub, m, part, W); hubs[ax] = { x, y, z: zc, W };
  }
  waste.axles(k, hubs);
  if (d.wings) more.wings(k); if (d.wings === 'round') { (d.fender ? prewar.frame : vintage.frontAxle)(k); if (d.fender) prewar.louvres(k); vintage.trinkets(k); }
  if (d.fin > 0.02) fifties.fins(k); if (d.skirts === 'covers') fifties.skirts(k);
  if (d.spare === 'fender' && lod.detail) prewar.sideMounts(k, wheel);
  if (airy) {
    more.openRails(k, doorSpans, 'Trunk'); const bx = (d.width / 2 - 0.13) / 2, [zf, zr] = rows2(S.topZ(front) - 0.82), zs = nodes.get('Seat_FL')?.pivot[2] ?? zf, zb = nodes.get('Seat_Rear')?.pivot[2] ?? (d.seats > 2 ? zr : zs);
    if (!(opt.interior && lod.open)) open.tub(k, zb, zs, bx);
    if (d.top === 'targa') open.hoop(k); else if (d.fender) prewar.folded(k); else open.cover(k, zb, bx);
  }
  if (d.spare === 'tail' && lod.detail && !loaded && !isVan) more.spare(k, 'Trunk');
  if (d.field) field.fittings(k, doorParts); if (d.splitScreen || d.roofRing) more.bodyDetails(k); if (lod.detail > 1 && (d.gutter || d.fenderTrim)) vintage.mouldings(k);
  if (d.hood && lod.detail && nodes.has('Hood')) hood(k);
  if (d.scoop !== 'none' && lod.detail && !isVan) more.scoop(k);
  if (d.louvres && lod.detail > 1 && !hatch && !isPickup) more.louvres(k, 'Trunk');
  if (d.wing !== 'none' && lod.detail && !isVan && !isPickup && !hatch) more.spoiler(k, 'Trunk');

  function wheel(hub, m, part, full = d.wheelRadius, W = d.tyreWidth) {
    if (d.load === 'fifth' && d.rim === 'steel' && !/^Spare/.test(part)) return lorryWheel(k, part, hub, m, full, W, { twin: d.twin && /^Wheel_[MR]/.test(part), many: d.trailer !== 'none' });
    const look = /hubcap|cover/.test(d.rim) && hit.caps.includes(part.slice(6)) ? 'steel' : d.rim; // the cap came off long ago
    const R = /tractor|mud/.test(d.tyres) && lod.detail ? full * 0.92 : full, w = W / 2, r = R * (look === 'offroad' ? 0.56 : look === 'painted' ? 0.6 : look === 'ringed' ? 0.54 : RIM[d.era]), seg = d.wings === 'round' && lod.detail > 1 && d.tyres !== 'mud' ? (!d.fender ? 22 : /^Spare/.test(part) ? 14 : 18) : lod.wheel, L = (prof, mat, deg) => claim(M.lathe(hub, prof.map(([x, q]) => [x * m, q]), seg, mat, {}, deg), part);
    const fix = (fs) => { if (m < 0) fs.forEach((f) => { f.v.reverse(); f.n?.reverse(); }); return fs; };
    const off = look === 'offroad';
    fix(L(d.fender && lod.detail ? [[w - 0.016, r], [w, lerp(r, R, 0.42)], [w - 0.008, R - 0.03], [w - 0.03, R], [-w + 0.03, R], ...(/^Spare_/.test(part) ? [] : [[-w + 0.016, r]])] : lod.detail && d.tyres === 'mud' ? [[w - 0.016, r], [w, lerp(r, R, 0.42)], [w - 0.02, R], [-w + 0.02, R], ...(/^Spare/.test(part) ? [] : [[-w + 0.016, r]])] : lod.detail ? [[w - 0.016, r], [w, lerp(r, R, 0.42)], [w - 0.008, R - 0.03], [w - 0.032, R], [-w + 0.032, R], [-w + 0.008, R - 0.03], [-w + 0.016, r]] : [[w - 0.01, r], [w - 0.02, R], [-w + 0.02, R], [-w + 0.01, r]], 'Rubber', off ? 20 : 42).map((f) => { f.v.reverse(); f.n?.reverse(); return f; }));
    if (d.twin && /^Wheel_[MR]/.test(part)) { const x = -W - 0.03; fix(L(lod.detail ? [[w - 0.016 + x, r], [w + x, lerp(r, R, 0.5)], [w - 0.03 + x, R], [-w + 0.03 + x, R], [-w + x, lerp(r, R, 0.5)], [-w + 0.016 + x, r]] : [[w + x, r], [w - 0.02 + x, R], [-w + 0.02 + x, R], [-w + x, r]], 'Rubber').map((f) => { f.v.reverse(); f.n?.reverse(); return f; })); }
    if (d.tyres === 'white' && lod.detail) fix(L([...(lod.detail > 1 && !/^Spare/.test(part) ? [[w - 0.0005, r + (R - r) * 0.62]] : []), [w + 0.0035, lerp(r, R, 0.42)], [w - 0.0135, r + (R - r) * 0.12]], 'Plate', 60));
    const spoked = ['five', 'ten', 'blade'].includes(look) && lod.detail > 0;
    if (/artillery|wire/.test(look) && lod.detail) prewar.spokes(k, { hub, m, part, r, w, look, L, fix });
    else if (!spoked) {
      const cap = look === 'hubcap', cover = look === 'cover', far = { artillery: 'Wood', wire: 'Frame', ...(d.fender && !lod.detail && { painted: 'Paint' }) }[look];
      const mats = far ? [far] : look === 'ringed' ? ['Rim', 'Rim', 'Trim', 'Trim', 'Trim', 'Trim'] : look === 'painted' ? (d.field ? ['Paint', 'Paint', 'Trim'] : ['Paint', 'Paint', 'Paint', 'Paint', 'Chrome']) : cap ? ['Chrome', 'Paint2', 'Trim', 'Chrome', 'Chrome'] : cover ? ['Rim'] : ['Rim', 'Rim', 'Rim', 'Rim', 'Chrome'];
      const prof = far ? [[w - 0.012, r], [w - 0.03, r * 0.85], [w - 0.012, 0]] : cover ? [[w - 0.014, r], [w - 0.006, r * 0.94], [w - 0.012, r * 0.55], [w - 0.022, r * 0.3], [w - 0.016, 0]] : cap ? [[w - 0.012, r], [w - 0.016, r * 0.92], [w - 0.035, r * 0.76], [w - 0.03, r * 0.7], [w - 0.002, r * 0.4], [w + 0.008, 0]] : look === 'ringed' ? [[w - 0.012, r], [w - 0.018, r * 0.9], [w - 0.06, r * 0.82], [w - 0.035, r * 0.5], [w - 0.03, 0]] : d.field ? [[w - 0.012, r], [w - 0.046, r * 0.84], [w - 0.034, r * 0.3], [w - 0.012, r * 0.24], [w - 0.008, 0]] : [[w - 0.012, r], [w - 0.018, r * 0.9], [w - 0.055, r * 0.82], [w - 0.03, r * 0.6], [w - 0.034, r * 0.3], [w - 0.012, r * 0.24], [w - 0.008, 0]];
      fix(L(prof, (k) => mats[Math.min(k, mats.length - 1)], 30));
      if (look === 'ringed' && lod.detail > 1) claim(more.tube(k, [w - 0.03, w + 0.012, w + 0.03, w + 0.05].map((x) => add(hub, [x * m, 0, 0])), [r * 0.3, r * 0.27, r * 0.17, r * 0.15], 'Trim', 10), part);
      if (lod.detail > 1 && !cap && look !== 'ringed') { const n = cover ? 8 : 10; for (let i = 0; i < n; i++) slot(((i + 0.5) / n) * Math.PI * 2, cover ? r * 0.76 : r * 0.71, cover ? 0.034 : 0.028, cover ? 0.075 : 0.032, cover ? w - 0.0065 : w - 0.041); }
    } else {
      const n = { five: 5, ten: 10, blade: 5 }[look], depth = w * 0.75;
      fix(L([[w - 0.012, r], [w - 0.016, r * 0.93], [w - depth, r * 0.88], [w - depth - 0.01, 0]], (k) => (k < 1 ? 'Rim' : 'Trim'), 30));
      fix(L([[w - depth + 0.012, r * 0.7], [w - depth + 0.012, r * 0.2]], 'Mechanical', 0));
      fix(L([[w - 0.05, r * 0.25], [w - 0.022, r * 0.22], [w - 0.018, 0]], 'Rim', 30));
      const wide = { five: 0.2, ten: 0.075, blade: 0.14 }[look] * r, pairs = look === 'blade' ? [-0.2, 0.2] : [0];
      for (let i = 0; i < n; i++) for (const o of pairs) {
        const a = (i / n) * Math.PI * 2, at = (rad, sd, x, ww) => { const aa = a + o * clamp((rad - r * 0.15) / r, 0, 1), c = [Math.sin(aa), Math.cos(aa)], t = [Math.cos(aa), -Math.sin(aa)]; return add(hub, [m * x, c[1] * rad + t[1] * sd * ww, c[0] * rad + t[0] * sd * ww]); };
        const f = (x, k) => [at(r * 0.14, -1, x, wide * 0.5 * k), at(r * 0.14, 1, x, wide * 0.5 * k), at(r * 0.945, 1, x + 0.008, wide * 0.42 * k), at(r * 0.945, -1, x + 0.008, wide * 0.42 * k)];
        const A = f(w - 0.026, 1), B = f(w - 0.055, 1.15); const fs = M.solid([A, B, [A[0], A[3], B[3], B[0]], [A[1], A[2], B[2], B[1]]], 'Rim', {}); claim(fs, part);
      }
    }
    function slot(a, rad, h, ww, x) { const c = [Math.sin(a), Math.cos(a)], t = [Math.cos(a), -Math.sin(a)], at = (u, v) => add(hub, [m * (x + 0.002), c[1] * (rad + v) + t[1] * u, c[0] * (rad + v) + t[0] * u]);
      const v = [at(-ww * 0.42, -h), at(ww * 0.42, -h), at(ww * 0.58, h), at(-ww * 0.58, h)].map((p) => M.loose(p)); const f = M.face(v, 'Trim', {}); if (M.areaNormal(f)[0] * m < 0) f.v.reverse(); f.part = part; }
  }

  // ---- jobs ----------------------------------------------------------------------------------------------------------------
  const bright = parseInt(d.paint.slice(3, 5), 16) > 150;
  const colors = { ...(/^(press|rockets)$/.test(d.load) && { Frame: d.paint }), ...(d.load === 'slide' && { Frame: aboardPaint(d) }), ...(d.rim === 'wire' && { Frame: d.wheelPaint ?? '#d9d4c4' }), Paint: d.paint, Paint2: d.purpose === 'rally' && bright ? '#b3201c' : '#eceae2', LightBeacon: '#1c48d8' };
  if (HIDE[d.leather]) colors.Leather = HIDE[d.leather]; if (d.canvas) colors.Canvas = d.canvas; if (loaded && d.paint2) colors.Paint2 = d.paint2;
  if (d.top === 'canvas') for (const f of M.f) if (f.mat === 'Paint' && ['roof', 'side', 'rear'].includes(f.tag.patch)) f.mat = 'Canvas';
  if (d.stripes === 'twin') { colors.Paint2 = d.stripe ?? (bright ? '#17181a' : '#eceae2'); for (const f of M.f) if (f.mat === 'Paint' && ((['hood', 'roof', 'deck'].includes(f.tag.patch) && f.tag.i === 1) || (['screen', 'rear'].includes(f.tag.patch) && f.tag.i === 1) || (f.tag.patch === 'band' && f.tag.j === 5 && (f.tag.i === 1 || f.tag.i === last - 2)))) f.mat = 'Paint2'; }
  const DUO = { // which skin takes the second colour
    flash: (t) => fifties.flash(t, X), belt: (t) => ['roof', 'side', 'rear', 'screen'].includes(t.patch) || (t.patch === 'deck' && !!d.round && hatch) || (t.patch === 'band' && t.j === 5), cove: (t) => t.patch === 'band' && t.i >= X.A && t.i < X.tailEnd && t.j <= 4 && t.j > 0,
    doors: (t, f) => t.patch === 'roof' || t.patch === 'side' || (t.patch === 'band' && /^Door_F/.test(f.part ?? '')), wood: (t) => t.patch === 'band' && t.i >= X.archF && t.i < X.tailEnd && (t.j === 2 || t.j === 3),
    cap: (t, f) => /^(roof|side|rear)$/.test(t.patch) && f.v.reduce((s, v) => s + M.p[v][2], 0) / f.v.length < S.topZ(X.B),
    wings: (t, f) => (d.wings === 'round' ? /^(Fender|Step|Headlight|Bumper)/.test(f.part ?? '') && t.patch !== 'band' : /^(Fender|Step)/.test(f.part ?? '') || (t.patch === 'band' && t.j === 0)) };
  if (DUO[d.duo] && !/police|taxi|rescue|rally/.test(d.purpose) && !(d.duo === 'wings' && d.purpose === 'military')) { const mat = d.duo === 'wood' ? 'Wood' : 'Paint2'; if (mat === 'Paint2') colors.Paint2 = d.paint2 ?? (d.duo === 'wings' ? '#08090a' : '#e9e3d2'); for (const f of M.f) if (f.mat === 'Paint' && DUO[d.duo](f.tag.tone ? { patch: f.tag.tone } : f.tag, f)) f.mat = mat; }
  const zr = lerp(Z.RF, Z.RR, 0.38), top = S.roofY(zr), rw = S.roofX(zr);
  const kit = (name) => node(name, 'Body', [0, 0, 0], { part: 'kit' });
  const twoTone = (test) => { for (const f of M.f) if (f.mat === 'Paint' && test(f)) f.mat = 'Paint2'; };
  const isDoor = (f) => /^Door_[FR]/.test(f.part ?? '');
  if (d.purpose === 'taxi') { colors.Paint = recipe.paint ?? { '20s': '#1b1d1f', '30s': '#1d2322', '40s': '#1d2322', '50s': '#c9a227', '60s': '#22292b', '70s': '#d9a514', '80s': '#e0ce9d', '90s': '#e8b80f', '2000s': '#e8b80f', modern: '#f0c419' }[d.era]; const k = kit('Kit_TaxiSign'); claim(M.box([0, top + 0.075, zr], [0.42, 0.13, 0.15], 'Paint2', {}, { chamfer: 0.03 }), k); claim(M.box([0, top + 0.008, zr], [0.46, 0.03, 0.18], 'Trim', {}), k); }
  if (d.purpose === 'police') {
    colors.Paint = recipe.paint ?? { '20s': '#1a1c1f', '30s': '#15191c', '40s': '#15191c', '50s': '#15191c', '60s': '#1c2730', '70s': '#23405c', '80s': '#17191b', '90s': '#1d2c50', '2000s': '#17191b', modern: '#1b2a45' }[d.era]; const k = kit('Kit_Lightbar'), big = d.kind === 'fullsize' && /20s|30s|40|50|60|70/.test(d.era);
    if (big) { colors.Paint = recipe.paint ?? '#1b2925'; colors.LightBeacon = '#c4161a'; twoTone((f) => f.tag.patch === 'roof' || f.tag.patch === 'side'); } // white top, dark flanks
    else twoTone((f) => isDoor(f) && (f.tag.patch === 'band' || f.tag.chart === 'other'));
    if (big) { // one tall beacon and four small lamps on a cross bar
      claim(M.box([0, top + 0.075, zr], [rw * 1.7, 0.025, 0.05], 'Trim', {}), k); for (const m of [1, -1]) claim(M.box([m * rw * 0.68, top + 0.035, zr], [0.03, 0.08, 0.05], 'Trim', {}), k);
      claim(M.box([0, top + 0.12, zr], [0.21, 0.08, 0.21], 'Chrome', {}, { chamfer: 0.03 }), k); claim(M.box([0, top + 0.235, zr], [0.18, 0.16, 0.18], 'LightBeacon', {}, { chamfer: 0.045 }), k);
      for (const x of [-0.75, -0.42, 0.42, 0.75]) disc({ p: [x * rw, top + 0.14, zr + 0.035], n: [0, 0, 1] }, 0.055, 'LightTail', k, 0.03, 'Chrome');
    } else if (/20s|30s|40|50|60|70/.test(d.era)) { claim(M.box([0, top + 0.02, zr], [0.24, 0.05, 0.24], 'Trim', {}, { chamfer: 0.02 }), k); claim(M.box([0, top + 0.105, zr], [0.15, 0.13, 0.15], 'LightBeacon', {}, { chamfer: 0.035 }), k); }
    else { claim(M.box([0, top + 0.04, zr], [rw * 1.72, 0.035, 0.2], 'Trim', {}), k); for (const [m, mat] of [[1, 'LightTail'], [-1, 'LightBeacon']]) claim(M.box([m * rw * 0.47, top + 0.1, zr], [rw * 0.72, 0.085, 0.2], mat, {}, { chamfer: 0.025 }), k); claim(M.box([0, top + 0.1, zr], [rw * 0.2, 0.07, 0.18], 'Chrome', {}, { chamfer: 0.015 }), k); }
    if (lod.detail) pushBar(0.5, !big);
  }
  if (d.purpose === 'rescue') { colors.Paint = recipe.paint ?? '#b3171a'; twoTone((f) => f.tag.patch === 'band' && f.tag.j === 2 && f.tag.i >= X.archF && f.tag.i < X.tailEnd); const k = kit('Kit_Lightbar'); for (const m of [1, -1]) { claim(M.box([m * rw * 0.55, top + 0.07, zr], [0.24, 0.1, 0.16], 'LightBeacon', {}, { chamfer: 0.03 }), k); } claim(M.box([0, top + 0.02, zr], [rw * 1.5, 0.03, 0.16], 'Trim', {}), k); }
  if (d.purpose === 'expedition') {
    const k = kit('Kit_RoofRack'), z0 = Z.RF - 0.12, z1 = isPickup ? Z.RR + 0.06 : Math.max(Z.RR + 0.12, Z.RF - 2.2), y = d.height + 0.07, hw = rw - 0.06, L = z0 - z1, mid = (z0 + z1) / 2;
    for (const m of [1, -1]) { claim(M.box([m * hw, y, mid], [0.035, 0.035, L], 'Trim', {}), k); claim(M.box([m * hw, y + 0.11, mid], [0.025, 0.025, L], 'Trim', {}), k); for (const t of [0.12, 0.88]) claim(M.box([m * hw, y - 0.045 + 0.03, lerp(z0, z1, t)], [0.03, 0.26, 0.04], 'Trim', {}), k); }
    const n = Math.max(3, Math.round(L / 0.28)); for (let i = 0; i <= n; i++) claim(M.box([0, y, lerp(z0, z1, i / n)], [hw * 2, 0.02, 0.035], 'Trim', {}), k);
    claim(M.box([0, y + 0.11, z0], [hw * 2, 0.025, 0.025], 'Trim', {}), k); claim(M.box([0, y + 0.11, z1], [hw * 2, 0.025, 0.025], 'Trim', {}), k);
    const c = kit('Kit_Cargo'); claim(M.box([hw * 0.42, y + 0.11, lerp(z0, z1, 0.62)], [hw * 0.95, 0.2, L * 0.42], 'Plastic', {}, { chamfer: 0.03 }), c); claim(M.box([-hw * 0.5, y + 0.14, lerp(z0, z1, 0.72)], [0.17, 0.26, 0.36], 'Paint', {}, { chamfer: 0.025 }), c);
    for (const x of [-0.6, -0.2, 0.2, 0.6]) disc({ p: [x * hw, y + 0.115, z0 + 0.035], n: [0, 0, 1] }, 0.062, 'LightHead', k, 0.03, 'Trim');
    if (lod.detail) pushBar(0.62);
  }
  if (d.purpose === 'rally') {
    const k = kit('Kit_Rally'); twoTone((f) => /^Hood/.test(f.part) && f.tag.patch === 'hood' && f.tag.i === 0 || f.tag.patch === 'roof' && f.tag.i === 0 || f.part === 'Trunk' && f.tag.i === (f.tag.patch === 'band' ? last - 1 : 0));
    const q = S.bandAt(0, 2.7); for (const x of [-0.42, -0.15, 0.15, 0.42]) { const b = S.bandAt(Math.abs(x) / 0.42 * 1.7, 2.9, Math.sign(x)); disc({ p: add(b.p, [0, 0.0, 0.1]), n: [0, 0, 1] }, 0.088, 'LightHead', k, 0.03, 'Trim'); }
    claim(M.box([0, q.p[1] - 0.09, Z.nose + 0.04], [1.1, 0.03, 0.05], 'Trim', {}), k); if (!isVan) claim(M.box([0, S.roofY(Z.RF - 0.25) + 0.03, Z.RF - 0.3], [0.36, 0.09, 0.3], 'Paint', {}, { chamfer: 0.03, taper: 0.85 }), k);
    for (const [zc] of [[Z.F], [Z.R]]) for (const m of [1, -1]) claim(M.box([m * (d.width / 2 - 0.13), d.clearance - 0.03, zc - d.wheelRadius - d.archGap - 0.04], [0.22, 0.26, 0.012], 'Rubber', {}), k);
  }
  function pushBar(wf, rails = true) {
    const k = kit('Kit_PushBar'), z = Z.nose + 0.13, y0 = d.clearance + 0.08, y1 = d.lampTop, w = d.width * wf / 2;
    for (const m of [1, -1]) { claim(M.box([m * w * 0.62, (y0 + y1) / 2, z], [0.05, y1 - y0, 0.06], 'Trim', {}, { chamfer: 0.01 }), k); claim(M.box([m * w * 0.62, y0 + 0.1, z - 0.13], [0.05, 0.08, 0.22], 'Trim', {}), k); }
    if (rails) for (const t of [0.25, 0.62, 0.97]) claim(M.box([0, lerp(y0, y1, t), z + 0.01], [w * 2 * (t > 0.9 ? 0.8 : 1), 0.05, 0.05], 'Trim', {}, { chamfer: 0.012 }), k);
  }

  if (d.poptop && d.poptop !== 'none') campers.roof(k); if (d.poptop && d.awning !== 'none') { const z = Z.RF - 0.25; campers.awning(campers.kit(k), { x: -S.roofX(z) - 0.02, y: S.roofY(Z.RR) - 0.09, z0: z, z1: Math.max(Z.RR + 0.1, z - 2.9), ground: -(d.lift ?? 0) }); }
  if (d.camper && d.camper !== 'none') campers.onBed(k);
  suv.offroad({ ...k, disc });
  if (d.topper === 'beacons' && FREE.test(d.purpose) && d.top === 'hard') more.beacons(k, top, zr, rw);
  if (d.topper === 'deflector' && FREE.test(d.purpose) && d.top === 'hard' && loaded && !/dump|crane/.test(d.load)) more.deflector(k); // a tipper's guard and a crane's boom are already up there
  if (d.front === 'guard' && lod.detail && !['police', 'expedition'].includes(d.purpose)) pushBar(0.62);
  if (d.topper === 'speaker' && FREE.test(d.purpose) && d.top === 'hard') more.speaker(k, top, zr);

  waste.kit(k, nodes); if (d.shell === 'stripped') waste.strip(k);

  batter({ M, nodes, d, lod }, hit, d.lift);
  const coupling = d.tow && d.tow !== 'none' ? hitch({ ...k, nodes }, colors, S.floorY) : undefined;
  if (d.load === 'fifth' || (coupling && d.tow !== 'ball')) fitSheet(M, d); // a sleeper is taller than the cab, a trailer much longer
  if (!lod.open) for (const f of M.f) if (f.mat === 'Glass') f.mat = 'GlassDark'; // nothing behind it on the far LODs

  // ---- hand over ----------------------------------------------------------------------------------------------------------------
  if (lod.open && !loaded) trunks(k, bay);
  return finish({ M, nodes, d, recipe, colors, odd: hit.odd, coupling, lift: d.lift, hull: () => hull(d, S), openEdges: S.skinRim - 2 * last + (k.homeOpen ?? 0) });
}

/** A 12-corner convex shape for physics. */
function hull(d, S) {
  const w = Math.max(d.width, d.loadW ?? 0) / 2, y = d.clearance, b = Math.max(d.cowlY, d.beltRearY), Z = S.z, r = d.width / 2 - d.tumblehome;
  const ring = (hw, yy, z0, z1) => [[-hw, yy, z1], [hw, yy, z1], [hw, yy, z0], [-hw, yy, z0]];
  const R = [ring(w * 0.94, y, Z.tail + 0.08, Z.nose - 0.08), ring(w, b * 0.8, Z.tail, Z.nose), ring(d.loadW ? w * 0.9 : r, d.height, Math.min(Z.RR, Z.RF - 0.3), Z.RF)], pos = R.flat(), idx = [];
  for (let k = 0; k < 2; k++) for (let i = 0; i < 4; i++) { const j = (i + 1) % 4, a = k * 4 + i, c = k * 4 + j; idx.push(a, c, c + 4, a, c + 4, a + 4); }
  idx.push(0, 3, 2, 0, 2, 1, 8, 9, 10, 8, 10, 11); return { pos: new Float32Array(pos.flat()), idx: new Uint16Array(idx) };
}
