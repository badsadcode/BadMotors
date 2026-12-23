/**
 * What is pressed into a hood: raised sections, ribs, creases, vents, and the air grille at the foot of the screen.
 * Everything is a thin sheet laid over the hood's own grid (S.hood), its edges sunk a little into the metal, so nothing can gape
 * and a hood of any shape will do. `v` runs from 0 at the nose to 1 at the screen, `x` is metres from the middle.
 */
import { lerp, mix, norm, cross, dot } from './mesh.js';

const SINK = -0.003;

/** Reads the hood: the point at (x, v), and which column of the grid it lies in (stripes are painted by column). */
function reader(P) {
  const nv = P[0].length - 1, row = (v) => { const j = Math.min(nv - 1, Math.floor(v * nv)), t = v * nv - j; return P.map((c) => mix(c[j], c[j + 1], t)); };
  return (v) => { const r = row(v); return { edge: r.map((p) => p[0]), at: (x) => { const a = Math.abs(x); let i = 0; while (i < r.length - 2 && r[i + 1][0] < a) i++; const p = mix(r[i], r[i + 1], (a - r[i][0]) / Math.max(1e-6, r[i + 1][0] - r[i][0])); return [x, p[1], p[2]]; }, column: (x) => { const a = Math.abs(x); let i = 0; while (i < r.length - 2 && r[i + 1][0] < a) i++; return i; } }; };
}

/**
 * One sheet. `stations` = [[v, height 0..1]], front to back; `section(t, row)` = [[x, metres above the hood]], left to right, t = 0..1 along the sheet.
 * Rows of the hood's grid in between are added by themselves, so the sheet bends where the hood bends.
 */
function sheet({ M, S, lod, d, claim }, read, stations, section, mat = 'Paint', smooth = 24, striped = true, part = 'Hood') {
  const [v0, v1] = [stations[0][0], stations.at(-1)[0]], n = S.hood[0].length - 1, all = [...stations];
  for (let j = 1; j < n; j++) { const v = j / n, k = stations.findIndex((s) => s[0] > v); if (k < 1 || stations.some((s) => Math.abs(s[0] - v) < 0.025)) continue; const [a, b] = [stations[k - 1], stations[k]]; all.push([v, lerp(a[1], b[1], (v - a[0]) / (b[0] - a[0]))]); }
  all.sort((a, b) => a[0] - b[0]);
  const rows = all.map(([v, h]) => { const r = read(v); return { r, h, s: section((v - v0) / (v1 - v0), r) }; });
  if (d.stripes === 'twin' && mat === 'Paint' && striped) for (const c of [1, 2]) for (const m of [-1, 1]) { // a stripe's edge needs an edge in the sheet as well
    const k = rows[0].s.findIndex((_, i) => i > 0 && rows.every(({ r, s }) => s[i - 1][0] < m * r.edge[c] - 0.004 && s[i][0] > m * r.edge[c] + 0.004)); if (k < 0) continue;
    for (const { r, s } of rows) { const x = m * r.edge[c], [a, b] = [s[k - 1], s[k]]; s.splice(k, 0, [x, lerp(a[1], b[1], (x - a[0]) / (b[0] - a[0]))]); }
  }
  const ids = rows.map(({ r, h, s }) => s.map(([x, y]) => { const p = r.at(x); p[1] += lerp(SINK, y, h); return M.loose(p); })), out = [];
  for (let i = 0; i + 1 < rows.length; i++) for (let k = 0; k + 1 < rows[i].s.length; k++) {
    const x = (rows[i].s[k][0] + rows[i].s[k + 1][0] + rows[i + 1].s[k][0] + rows[i + 1].s[k + 1][0]) / 4;
    const f = M.face([ids[i][k], ids[i + 1][k], ids[i + 1][k + 1], ids[i][k + 1]], mat, { patch: 'hood', i: striped ? rows[i].r.column(x) : -1, j: i, side: x < 0 ? -1 : 1, chart: 'top' }); if (f) out.push(f);
  }
  if (out.reduce((s, f) => s + M.areaNormal(f)[1], 0) < 0) out.forEach((f) => f.v.reverse());
  // the four corners are rounded off, or each would flash as a small bright triangle
  const round = new Set(), last = ids.length - 1; for (const [e, i] of [[0, 1], [last, last - 1]]) for (const [o, n] of [[0, 1], [ids[0].length - 1, ids[0].length - 2]]) for (const [a, b] of [[ids[e][n], ids[i][n]], [ids[i][o], ids[i][n]]]) round.add(a + '_' + b).add(b + '_' + a);
  M.shade(out, smooth, undefined, (a, b) => round.has(a + '_' + b)); claim(out, part);
}

/** Which column of the band passes z at row r. They lean, so every row has its own answer. */
export function columnAt(S, from, to, r, z) { let a = from, b = to; for (let i = 0; i < 20; i++) { const c = (a + b) / 2; if (S.bandAt(c, r).p[2] > z) a = c; else b = c; } return (a + b) / 2; }
const both = (half) => [...half.slice(1).reverse().map(([x, y]) => [-x, y]), ...half]; // half a section, from the middle out

export function hood(k) {
  const { S, d, lod } = k, P = S.hood, long = P[0][0][2] - P[0].at(-1)[2]; if (long < 0.5) return; // cab over the engine: nothing to press
  const read = reader(P), W = read(0.5).edge.at(-2), end = d.cowl === 'none' ? 0.965 : 0.87, m = (metres) => metres / long; // m: metres along the hood -> v
  /** Rises out of the metal at a, sinks back at b. */
  const rise = (a, b, front, back = front) => [[a, 0], [a + m(front), 1], [b - m(back), 1], [b, 0]];
  const wide = (w, r) => (d.stripes === 'twin' ? r.edge[2] + 0.025 : w); // with stripes on, a wide section ends just outside them: crossing them would leave a ragged edge
  const flank = (x, w, h, soft) => (t) => { const c = typeof x === 'function' ? x(t) : x; return [[c - w - soft, SINK], [c - w, h], [c + w, h], [c + w + soft, SINK]]; };
  const style = {
    none() {},
    spine() { sheet(k, read, rise(0.02, end, 0.12, 0.1), (t) => { const w = lerp(0.05, 0.13, t); return both([[0, 0.026], [w * 0.4, 0.021], [w, SINK]]); }, 'Paint', 30); },
    raised() { sheet(k, read, rise(0.06, end, 0.045), (t, r) => { const w = wide(W * lerp(0.34, 0.5, t), r); return both([[0, 0.026], [w, 0.021], [w + 0.024, SINK]]); }); },
    proud() { sheet(k, read, rise(0.004, end, 0.018, 0.03), (t, r) => { const w = Math.max(0.2, r.edge.at(-1) - lerp(0.2, 0.15, t)); return both([[0, 0.06], [w - 0.03, 0.054], [w, 0.034], [w + 0.004, SINK]]); }, 'Paint', 26); }, // the whole lid stands above the wings
    ribs() { for (const s of [-1, 1]) sheet(k, read, rise(0.1, end - 0.03, 0.05), flank(s * W * 0.36, 0.02, 0.02, 0.014)); },
    pressed() { for (const x of [-0.6, -0.2, 0.2, 0.6]) sheet(k, read, rise(0.14, end - 0.03, 0.05), flank(x * W, W * 0.085, 0.021, 0.016)); },
    dome() { sheet(k, read, rise(0.1, end, 0.24, 0.1), (t, r) => { const w = wide(W * lerp(0.2, 0.36, t), r); return both([[0, 0.042], [w * 0.7, 0.038], [w, 0.028], [w + 0.045, SINK]]); }, 'Paint', 32); },
    creases() { sheet(k, read, rise(0.03, end, 0.1, 0.06), (t, r) => { const w = wide(W * lerp(0.36, 0.74, t), r); return both([[0, 0.013], [w - 0.09, 0.01], [w, 0.036], [w + 0.035, SINK]]); }, 'Paint', 12); },
    hinged() { // two halves that fold up from the middle, and louvres down the sides
      sheet(k, read, rise(0.01, 0.985, 0.03), () => both([[0, 0.013], [0.02, SINK]]), 'Paint', 50, true, k.halves ? 'Body' : 'Hood');
      const X = S.idx; if (d.fender) return; // prewar.js has its own
      const back = P[0].at(-1)[2], w = Math.min(0.19, long * 0.17), outer = (fs, n) => { const hid = new Set(fs.filter((f) => dot(k.M.flat(f), n) < -0.7)); k.M.f = k.M.f.filter((f) => !hid.has(f)); return fs.filter((f) => !hid.has(f)); }; // what lies against the flank is never seen
      for (const m of [1, -1]) for (const e of [0, 1]) for (const r of lod.detail > 1 ? [4.22, 4.48, 4.74] : [4.35, 4.65]) {
        const z = back + 0.2 + w * 0.5 + e * (w + 0.05), c = columnAt(S, X.noseEnd, X.A, r, z), q = S.bandAt(c, r, m), fwd = norm(cross([0, 1, 0], q.n)), up = norm(cross(q.n, fwd)), frame = { x: fwd, y: up, z: q.n }, put = (o, y) => q.p.map((v, i) => v + q.n[i] * o + up[i] * y);
        if (lod.detail > 1) k.claim(outer(k.M.box(put(0.003, -0.013), [w * 0.94, 0.012, 0.012], 'Trim', {}, { frame }), q.n), 'Body'); k.claim(outer(k.M.box(put(0.006, 0.004), [w, 0.03, 0.026], 'Paint', {}, { taper: 0.86, frame }), q.n), 'Body');
      }
    },
    vents() {
      sheet(k, read, rise(0.05, end, 0.1, 0.06), (t) => { const w = W * lerp(0.1, 0.2, t); return both([[0, 0.02], [w, 0.016], [w + 0.03, SINK]]); });
      const half = W * 0.17, a = 0.36, b = 0.74, n = lod.detail > 1 ? 5 : 3, step = (b - a) / n;
      for (const s of [-1, 1]) {
        const x = (t) => s * W * lerp(0.46, 0.54, t); sheet(k, read, rise(a - m(0.02), b + m(0.02), 0.006), flank(x, half + 0.012, 0.005, 0.004), 'Trim');
        for (let i = 0; i < n; i++) { const v = a + i * step; sheet(k, read, [[v, 0], [v + step * 0.72, 1], [v + step * 0.76, 0]], flank(s * W * lerp(0.46, 0.54, (i + 0.5) / n), half, 0.022, 0.004), 'Paint', 24, false); }
      }
    },
  };
  style[d.hood]();
  if (d.cowl === 'black') sheet(k, read, rise(0.905, 0.985, 0.006), () => both([[0, 0.006], [W * 0.42, 0.006], [W * 0.84, 0.006], [W * 0.84 + 0.005, SINK]]), 'Trim');
  if (d.cowl === 'slots') for (const s of [-1, 1]) {
    if (lod.detail < 2) { sheet(k, read, rise(0.905, 0.965, 0.006), flank(s * W * 0.45, W * 0.24, 0.006, 0.004), 'Trim'); continue; }
    for (let i = 0; i < 8; i++) sheet(k, read, rise(0.905, 0.965, 0.006), () => { const x = s * W * lerp(0.22, 0.68, i / 7); return [[x - 0.012, 0.005], [x + 0.012, 0.005]]; }, 'Trim', 0); // no sides: at 5 mm nobody can tell, and there are sixteen
  }
}
