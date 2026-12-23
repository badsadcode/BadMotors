/**
 * What can you see from inside the cabin? Looks all the way round from each head position, with one-sided faces as a
 * game engine draws them. A direction leaks when it shows daylight, or the back of a face, without glass in between.
 */
import { sub, norm, cross, dot, lerp, len } from '../core/mesh.js';
import { buildSkin } from '../core/body.js'; import { lodOf } from '../core/car.js';

const FACES = [[[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [1, 0, 0], [0, 0, -1]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]]];

export function triangles(car) {
  const out = [];
  for (const n of car.nodes) for (const [mat, q] of Object.entries(n.prims)) for (let i = 0; i < q.idx.length; i += 3) {
    const p = [0, 1, 2].map((k) => { const v = q.idx[i + k] * 3; return [q.pos[v] + n.pivot[0], q.pos[v + 1] + n.pivot[1], q.pos[v + 2] + n.pivot[2]]; });
    out.push({ p, mat, part: n.name });
  }
  return out;
}

/** Where heads are: the front seats, and the middle of the back when there is one. */
export function heads(car) {
  const at = (name) => car.nodes.find((n) => n.name === name), ys = [];
  const ws = at('Windshield'); for (const q of Object.values(ws.prims)) for (let i = 1; i < q.pos.length; i += 3) ys.push(q.pos[i] + ws.pivot[1]);
  const lo = Math.min(...ys), hi = Math.max(...ys), y = lerp(lo, hi, 0.6), out = [];
  for (const s of ['Seat_FL', 'Seat_FR']) out.push([s, [at(s).pivot[0], y, at(s).pivot[2]]]);
  const L = at('Seat_FL').pivot; out.push(['lean', [L[0] * 0.55, y - 0.05, L[2] + 0.22]]);
  const r = at('Seat_Rear'); if (r) out.push(['Seat_Rear', [0, y - 0.03, r.pivot[2] + 0.02]]);
  return out;
}

/** Leaking share of the view (0..1) from `eye`, and where: [{dir, what, d}]. */
export function look(tris, eye, N = 256, wrong = (t, front) => !t || !front) {
  const leaks = []; let bad = 0;
  for (const [fw, rt, up] of FACES) {
    const z = new Float32Array(N * N).fill(Infinity), id = new Int32Array(N * N).fill(-1), glass = new Float32Array(N * N).fill(Infinity);
    tris.forEach((t, ti) => {
      // eye space, clipped at the near plane
      let poly = t.p.map((p) => { const v = sub(p, eye); return [dot(v, rt), dot(v, up), dot(v, fw)]; });
      const near = 0.02, cl = [];
      for (let i = 0; i < 3; i++) { const a = poly[i], b = poly[(i + 1) % 3]; if (a[2] >= near) cl.push(a); if ((a[2] >= near) !== (b[2] >= near)) { const s = (near - a[2]) / (b[2] - a[2]); cl.push([a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s, near]); } }
      if (cl.length < 3) return;
      const s = cl.map((p) => [(p[0] / p[2] + 1) * N / 2, (p[1] / p[2] + 1) * N / 2, 1 / p[2]]);
      for (let k = 1; k + 1 < s.length; k++) {
        const [a, b, c] = [s[0], s[k], s[k + 1]], A = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); if (Math.abs(A) < 1e-12) continue;
        const x0 = Math.max(0, Math.ceil(Math.min(a[0], b[0], c[0]) - 0.5)), x1 = Math.min(N - 1, Math.floor(Math.max(a[0], b[0], c[0]) - 0.5));
        const y0 = Math.max(0, Math.ceil(Math.min(a[1], b[1], c[1]) - 0.5)), y1 = Math.min(N - 1, Math.floor(Math.max(a[1], b[1], c[1]) - 0.5));
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
          const px = x + 0.5, py = y + 0.5, u = ((b[0] - px) * (c[1] - py) - (b[1] - py) * (c[0] - px)) / A, v = ((c[0] - px) * (a[1] - py) - (c[1] - py) * (a[0] - px)) / A, w = 1 - u - v;
          if (u < -1e-6 || v < -1e-6 || w < -1e-6) continue;
          const d = 1 / (u * a[2] + v * b[2] + w * c[2]), i = y * N + x;
          if (t.mat === 'Glass') { if (d < glass[i]) glass[i] = d; } else if (d < z[i]) { z[i] = d; id[i] = ti; }
        }
      }
    });
    for (let i = 0; i < N * N; i++) {
      if (glass[i] < z[i] + 1e-4) continue;
      const t = tris[id[i]], u = ((i % N) + 0.5) / N * 2 - 1, v = (Math.floor(i / N) + 0.5) / N * 2 - 1, ray = [0, 1, 2].map((k) => fw[k] + rt[k] * u + up[k] * v);
      if (!wrong(t, t && dot(cross(sub(t.p[1], t.p[0]), sub(t.p[2], t.p[0])), ray) < 0, ray)) continue;
      const w = 4 / (N * N) / (1 + u * u + v * v) ** 1.5; bad += w;
      leaks.push({ w, dir: norm(ray), d: z[i], what: t ? `${t.part}/${t.mat}` : 'daylight' });
    }
  }
  return { share: bad / (4 * Math.PI), leaks };
}

/** Is the point inside the closed body? Wild sliders can squash a car until a seat no longer fits in it. */
export function inside(car, p) {
  const { mesh } = buildSkin(car.design, lodOf(car.design, 0)); let w = 0;
  for (const f of mesh.f) for (let k = 1; k + 1 < f.v.length; k++) {
    const [a, b, c] = [f.v[0], f.v[k], f.v[k + 1]].map((v) => sub(mesh.p[v], p)), [x, y, z] = [len(a), len(b), len(c)];
    w += 2 * Math.atan2(dot(a, cross(b, c)), x * y * z + dot(a, b) * z + dot(b, c) * x + dot(c, a) * y);
  }
  return Math.abs(w) > 2 * Math.PI;
}

/** From outside, with back faces culled as a game does: share of the view that shows the cabin's lining without glass in between. A door gap shows a sliver. */
export function pokes(car, N = 200) {
  const T = triangles(car).filter((t) => t.part !== 'Canvas'), d = car.design, out = [], from = (eye) => T.filter((t) => t.mat === 'Glass' || dot(cross(sub(t.p[1], t.p[0]), sub(t.p[2], t.p[0])), sub(t.p[0], eye)) < 0);
  for (const [x, y, z] of [[1, 0.9, 1], [1, 0.9, -1], [1, 0.5, 0], [0.01, 0.9, 1], [0.01, 0.9, -1], [0.01, 2, 0.1]]) {
    const eye = [x * d.width * 1.6, y * d.height * 1.5, z * d.length * 0.95]; out.push(...look(from(eye), eye, N, (t) => t && t.mat === 'Interior' && !/^Seat/.test(t.part)).leaks);
  }
  return { share: out.reduce((a, l) => a + l.w, 0) / (4 * Math.PI) * 100, leaks: out };
}
