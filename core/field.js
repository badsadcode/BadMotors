/** What makes a field car of one: hardware you can reach with cold hands. Hinges outside, hooks, small lamps bolted on, a canvas roof over bows. Called from car.js for types with `field: true`. */
import { add, mul, norm, cross, dot } from './mesh.js';
import { tube } from './extras.js';
const SIDES = [[1, 'L'], [-1, 'R']], frame = (n) => { const x = norm(cross([0, 1, 0], n)); return { x, y: cross(n, x), z: n }; };

/** What lies flat against the body is never seen: leaves out the faces that look the other way than `n`. */
const seen = (M, fs, n) => { const hid = new Set(fs.filter((f) => dot(M.flat(f), n) < -0.7)); M.f = M.f.filter((f) => !hid.has(f)); return fs.filter((f) => !hid.has(f)); };

/** A small upright lamp on each corner of the tail: amber over red. */
export function tailLamp({ M, S, last, lod, claim }, m, part) {
  const q = S.bandAt(last - 3.75, 3.6, m).p, at = (y, z) => [q[0], q[1] + y, q[2] - z], fine = lod.detail > 1, box = (c, s, mat) => claim(seen(M, M.box(c, s, mat, {}, fine && mat === 'Trim' ? { chamfer: 0.008 } : {}), [0, 0, -1]), part);
  box(at(0, 0.012), [0.105, 0.215, 0.05], 'Trim'); box(at(-0.036, 0.04), [0.085, 0.12, 0.022], 'LightTail'); box(at(0.068, 0.04), [0.085, 0.06, 0.022], 'LightIndicator');
}

export function fittings(k, doorParts) {
  const { M, S, X, d, lod, claim } = k; if (!lod.detail) return; const fine = lod.detail > 1;
  if (d.grille === 'slots') claim(M.sweep([-1.93, -1, 0, 1, 1.93].map((c) => ({ p: add(S.bandAt(Math.abs(c), 3, c < 0 ? -1 : 1).p, [0, 0, -0.008]), n: [0, 0, 1] })), [[-0.012, -0.017], [0.016, -0.015], [0.016, 0.015], [-0.012, 0.017]], 'Paint', {}, 0), 'Grille'); // two rows of slots, one above the other
  if (d.top === 'canvas') for (const f of [0.33, 0.66]) { // the bows show through the cloth
    const row = S.roof.map((c) => { const j = f * (c.length - 1), a = Math.min(c.length - 2, Math.floor(j)); return add(mul(c[a], 1 - (j - a)), mul(c[a + 1], j - a)); }), half = row.map((p) => add(p, [0, 0.001, 0])); claim(seen(M, M.sweep([...half.slice(1).reverse().map(([x, y, z]) => [-x, y, z]), ...half].map((p) => ({ p, n: [0, 0, 1] })), [[-0.04, -0.004], [0.04, -0.004], [0, 0.012]], 'Canvas', {}, 60).filter(Boolean), [0, 1, 0]), 'Body');
  }
  if (!fine) return;
  for (const a of [X.archF, X.archR]) for (const m of [1, -1]) { // a flange pressed round every wheel arch
    const path = S.band.slice(a, a + lod.arch + 1).map((c) => ({ p: [c[1][0] * m, c[1][1], c[1][2]], n: [m, 0, 0] })); claim(seen(M, M.sweep(m > 0 ? path : path.reverse(), [[-0.006, -0.026], [0.022, -0.012], [-0.004, 0.03]], 'Paint', {}, 25), [m, 0, 0]), 'Body');
  }
  for (const [a, , m] of Object.values(doorParts)) for (const r of [2.45, 4.35]) { const q = S.bandAt(a + 0.02, r, m), f = frame(q.n); claim(seen(M, M.box(add(q.p, mul(q.n, 0.006)), [0.13, 0.045, 0.018], 'Paint', {}, { frame: f }), q.n), 'Body'); const c = add(q.p, mul(q.n, 0.018)); claim(tube(k, [add(c, [0, -0.034, 0]), add(c, [0, 0.034, 0])], 0.013, 'Trim', 3), 'Body'); }
  if (d.bumper === 'steel' && d.ram === 'none') for (const m of [1, -1]) { const q = S.bandAt(1.6, 1.72, m).p, z = q[2] + 0.085, x = m * 0.4, y = q[1]; claim(tube(k, [[x, y - 0.05, z], [x, y - 0.045, z + 0.06], [x, y + 0.01, z + 0.085], [x, y + 0.045, z + 0.05]], 0.014, 'Mechanical', 5), 'Bumper_Front'); claim(M.box([x, y, z + 0.006], [0.07, 0.11, 0.014], 'Mechanical', {}), 'Bumper_Front'); }
  for (const m of [1, -1]) { const q = S.bandAt(X.tailEnd - 0.4, 4.3, m); claim(seen(M, tube(k, [add(q.p, mul(q.n, -0.01)), add(q.p, mul(q.n, 0.02)), add(q.p, mul(q.n, 0.026))], [0.062, 0.062, 0.05], 'Paint', 8), q.n), 'Body'); } // a tank on each side, each with its own cap
  for (const m of [1, -1]) { const p = S.hood.at(-1), i = Math.round((p.length - 1) * 0.42), q = p[i]; claim(M.box([m * (q[0] - 0.13), q[1] + 0.028, q[2]], [0.035, 0.05, 0.11], 'Rubber', {}), 'Hood'); } // rubber catches
}
