/**
 * A picture of a vehicle without a graphics card: the same buffers the export uses, drawn in plain JavaScript.
 * For the command line and for AI helpers, who can then look at what they made. shot(car, { view, width, height }) -> PNG bytes.
 */
import { worn, MATS } from './materials.js'; import { skin } from './skin.js'; import { png } from './png.js';
export const VIEWS = { front: [0.7, 0.24], side: [Math.PI / 2, 0.06], rear: [2.45, 0.28], nose: [0, 0.08], tail: [Math.PI, 0.08], top: [Math.PI / 2, 1.5] };
const hex = (s) => [1, 3, 5].map((i) => (parseInt(s.slice(i, i + 2), 16) / 255) ** 2.2), norm = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

export function shot(car, { view = 'front', width = 800, height = 500 } = {}) {
  const [yaw, pitch] = VIEWS[view] ?? VIEWS.front, SS = 2, W = width * SS, H = height * SS, { min, max } = car.bounds, foot = car.vehicle?.on === 'water' ? min[1] : Math.max(0, min[1]), top = car.joints ? max[1] : Math.min(max[1], car.design.height * 1.35 + (car.lift ?? 0)), mid = [0, (foot + top) / 2, (min[2] + max[2]) / 2];
  const back = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)], right = norm(cross([0, 1, 0], back)), up = cross(back, right), sun = norm([0.5, 0.8, 0.42]), half = norm([0, 1, 2].map((k) => sun[k] + back[k]));
  let sx = 0, sy = 0; for (const x of [min[0], max[0]]) for (const y of [foot, top]) for (const z of [min[2], max[2]]) { const v = [x - mid[0], y - mid[1], z - mid[2]]; sx = Math.max(sx, Math.abs(dot(v, right))); sy = Math.max(sy, Math.abs(dot(v, up))); }
  const F = 3.4, size = Math.max(sx, (sy * W) / H), dist = size * F * 1.32, f = (W / 2) * F, eye = back.map((b, k) => mid[k] + b * dist), project = (p) => { const v = [p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]], d = -dot(v, back); return [W / 2 + (dot(v, right) / d) * f, H / 2 - (dot(v, up) / d) * f, 1 / d]; };
  const rgb = new Float32Array(W * H * 3), zed = new Float32Array(W * H), paint = skin(car, 0.75) ?? {}, look = {};
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const t = y / H, i = (y * W + x) * 3; rgb[i] = 0.36 + t * 0.16; rgb[i + 1] = 0.38 + t * 0.15; rgb[i + 2] = 0.385 + t * 0.14; }
  const material = (k) => (look[k] ??= (() => { const m = worn(car, k); return { c: hex(m.color), rough: m.roughness, metal: m.metalness, alpha: MATS[k].transparent ? m.opacity : 1, glow: /^Light/.test(k), tex: paint[k] }; })());
  const fill = (p, put, depth = true) => { const [a, b, c] = p, A = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); if (A >= -1e-6 && depth) return; if (Math.abs(A) < 1e-6) return;
    for (let y = Math.max(0, Math.ceil(Math.min(a[1], b[1], c[1]) - 0.5)); y < H && y + 0.5 <= Math.max(a[1], b[1], c[1]); y++) for (let x = Math.max(0, Math.ceil(Math.min(a[0], b[0], c[0]) - 0.5)); x < W && x + 0.5 <= Math.max(a[0], b[0], c[0]); x++) { const X = x + 0.5, Y = y + 0.5, u = ((b[0] - X) * (c[1] - Y) - (b[1] - Y) * (c[0] - X)) / A, v = ((c[0] - X) * (a[1] - Y) - (c[1] - Y) * (a[0] - X)) / A, w = 1 - u - v; if (u >= -1e-6 && v >= -1e-6 && w >= -1e-6) put(y * W + x, u, v, w); } };
  const each = (fn) => { for (const n of car.nodes) for (const [k, g] of Object.entries(n.prims)) for (let t = 0; t < g.idx.length; t += 3) fn(k, g, [g.idx[t], g.idx[t + 1], g.idx[t + 2]], n.pivot); }, at = (g, i, P) => [g.pos[i * 3] + P[0], g.pos[i * 3 + 1] + P[1], g.pos[i * 3 + 2] + P[2]];
  // the shadow on the ground, softened where it is laid
  const dark = new Uint8Array(W * H); if (view !== 'top') each((k, g, ids, P) => { if (!/^Glass/.test(k)) fill(ids.map((i) => { const p = at(g, i, P); return project([p[0] - (sun[0] / sun[1]) * p[1], 0, p[2] - (sun[2] / sun[1]) * p[1]]); }), (i) => { dark[i] = 1; }, false); });
  for (let i = 0; i < W * H; i++) if (dark[i]) for (let c = 0; c < 3; c++) rgb[i * 3 + c] *= 0.45;
  const drawn = (glass) => each((k, g, ids, P) => {
    const m = material(k); if (m.alpha < 1 !== glass) return; const q = ids.map((i) => project(at(g, i, P)));
    fill(q, (i, u, v, w) => {
      const z = u * q[0][2] + v * q[1][2] + w * q[2][2]; if (z <= zed[i]) return; if (!glass) zed[i] = z; const N = norm([0, 1, 2].map((c) => u * g.nrm[ids[0] * 3 + c] + v * g.nrm[ids[1] * 3 + c] + w * g.nrm[ids[2] * 3 + c]));
      let [r, gg, b] = m.c, rough = m.rough, metal = m.metal; if (m.tex) { const T = m.tex, pu = (u * q[0][2] * g.uv[ids[0] * 2] + v * q[1][2] * g.uv[ids[1] * 2] + w * q[2][2] * g.uv[ids[2] * 2]) / z, pv = (u * q[0][2] * g.uv[ids[0] * 2 + 1] + v * q[1][2] * g.uv[ids[1] * 2 + 1] + w * q[2][2] * g.uv[ids[2] * 2 + 1]) / z, j = Math.min(T.h - 1, Math.max(0, Math.floor(pv * T.h))) * T.w + Math.min(T.w - 1, Math.max(0, Math.floor(pu * T.w))); r = (T.rgb[j * 3] / 255) ** 2.2; gg = (T.rgb[j * 3 + 1] / 255) ** 2.2; b = (T.rgb[j * 3 + 2] / 255) ** 2.2; rough = T.orm[j * 3 + 1] / 255; metal = T.orm[j * 3 + 2] / 255; }
      const s = Math.max(0, dot(N, sun)), sky = 0.5 + N[1] * 0.5, rim = (1 - Math.max(0, dot(N, back))) ** 4, gloss = (1 - rough) ** 2, hi = Math.max(0, dot(N, half)) ** (4 + gloss * 220) * (0.03 + gloss * 0.9), mirror = gloss * (0.05 + 0.75 * metal + rim * 0.4) * (0.15 + sky * 0.75), L = (0.22 + sky * 0.42 + s * 1.05) * (1 - metal * 0.45) + (m.glow ? 0.25 : 0);
      [r, gg, b].forEach((c, a) => { const out = c * L + (hi + mirror) * (metal > 0.5 ? c * 0.6 + 0.4 : 1); rgb[i * 3 + a] = glass ? rgb[i * 3 + a] * (1 - m.alpha) + out * m.alpha : out; });
    });
  });
  drawn(false); drawn(true);
  const out = new Uint8Array(width * height * 3); for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) for (let c = 0; c < 3; c++) { let s = 0; for (let j = 0; j < SS; j++) for (let i = 0; i < SS; i++) s += Math.min(1, rgb[((y * SS + j) * W + x * SS + i) * 3 + c]) ** (1 / 2.2); out[(y * width + x) * 3 + c] = Math.round((s / (SS * SS)) * 255); }
  return png(width, height, out);
}
