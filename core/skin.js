/**
 * Paint as a texture: the body is laid out on its UV template, every texel knows where on the vehicle it is, and markings, fading,
 * rust and dirt are worked out from that. So rust starts at arches, sills and panel edges, and runs across the seams of the layout.
 * Nothing to paint and nothing worn -> no texture at all.
 */
import { sheet } from './pack.js'; import { markings, schemeOf } from './livery.js'; import { isTowed } from './towing.js'; import { artOf, hasArt, SIZE } from './art.js';
const MARKS = ['Paint', 'Paint2'], hex = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16)), clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const hash = (x, y, z) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
function noise(x, y, z) { const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z); x -= X; y -= Y; z -= Z; x *= x * (3 - 2 * x); y *= y * (3 - 2 * y); z *= z * (3 - 2 * z);
  const a = hash(X, Y, Z), b = hash(X + 1, Y, Z), c = hash(X, Y + 1, Z), d = hash(X + 1, Y + 1, Z), e = hash(X, Y, Z + 1), f = hash(X + 1, Y, Z + 1), g = hash(X, Y + 1, Z + 1), h = hash(X + 1, Y + 1, Z + 1), p = a + (b - a) * x, q = c + (d - c) * x, r = e + (f - e) * x, s = g + (h - g) * x, u = p + (q - p) * y, v = r + (s - r) * y; return u + (v - u) * z; }
const CHART = ['left', 'right', 'top', 'front', 'rear'], chartOf = (u, v) => (v > 0.685 ? 0 : v > 0.375 ? 1 : v > 0.353 ? 5 : u < 0.73 ? 2 : v < 0.18 ? 3 : 4), KIND = ['side', 'side', 'top', 'front', 'rear', 'hidden'];

/** Is there anything to paint? */
export const painted = (car) => car.design.condition < 100 || car.design.dirt > 0 || schemeOf(car) !== 'plain' || hasArt(car);

/** { Paint: { w, h, rgb, orm }, … } or null. orm: red = clear coat, green = roughness, blue = metal. `scale` 0.5 while a slider moves. */
export function skin(car, scale = 1) {
  if (!painted(car)) return null;
  const d = car.design, lift = car.lift ?? 0, lod = car.recipe.lod ?? 0, q = scale / 2 ** lod, own = !!car.recipe.art && artOf(car, SIZE * q), W = Math.round((own || Math.max(d.length, car.vehicle ? 0 : sheet(d).L - 0.3) > 8.5 ? 2048 : 1024) * q), H = Math.round((own ? SIZE : 1024) * q), N = W * H, /* your own picture deserves sharper paint */ wear = 1 - (d.condition ?? 100) / 100, dirt = (d.dirt ?? 0) / 100;
  // ---- where every texel is ---------------------------------------------------------------------------------------------
  const near = new Float32Array(N).fill(-Infinity), front = new Uint8Array(N), whose = new Uint8Array(N), layer = MARKS.map(() => null), parts = car.nodes.map((n) => n.name);
  car.nodes.forEach((n, ni) => { if (/^(Wheel|Axle|Kit_(Cage|Ram|Spikes|Aerials|ScreenGuard|Pipes)|Bogie|Coupler|Seat|Engine|Battery|SteeringW)/.test(n.name)) return; for (const [mat, g] of Object.entries(n.prims)) {
    const mi = MARKS.indexOf(mat); if (/^(Glass|Interior|Lining|Underbody|Light)/.test(mat)) { if (!/^Glass/.test(mat)) continue; } if (mi >= 0) layer[mi] ??= { pos: new Float32Array(N * 3), part: new Uint8Array(N), z: new Float32Array(N).fill(-Infinity) }; const T = layer[mi], P = [n.pivot[0], n.pivot[1] - lift, n.pivot[2]];
    for (let t = 0; t < g.idx.length; t += 3) {
      const v = [g.idx[t], g.idx[t + 1], g.idx[t + 2]], u = v.map((i) => [g.uv[i * 2] * W, g.uv[i * 2 + 1] * H]), p = v.map((i) => [g.pos[i * 3] + P[0], g.pos[i * 3 + 1] + P[1], g.pos[i * 3 + 2] + P[2]]), c = chartOf((u[0][0] + u[1][0] + u[2][0]) / 3 / W, (u[0][1] + u[1][1] + u[2][1]) / 3 / H);
      const A = (u[1][0] - u[0][0]) * (u[2][1] - u[0][1]) - (u[1][1] - u[0][1]) * (u[2][0] - u[0][0]); if (Math.abs(A) < 1e-6) continue; const e = 0.75 / Math.sqrt(Math.abs(A) + 1); // a little wide, so no texel on an edge is missed
      const x0 = Math.max(0, Math.floor(Math.min(u[0][0], u[1][0], u[2][0]) - 0.5)), x1 = Math.min(W - 1, Math.ceil(Math.max(u[0][0], u[1][0], u[2][0]))), y0 = Math.max(0, Math.floor(Math.min(u[0][1], u[1][1], u[2][1]) - 0.5)), y1 = Math.min(H - 1, Math.ceil(Math.max(u[0][1], u[1][1], u[2][1])));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const X = x + 0.5, Y = y + 0.5, a = ((u[1][0] - X) * (u[2][1] - Y) - (u[1][1] - Y) * (u[2][0] - X)) / A, b = ((u[2][0] - X) * (u[0][1] - Y) - (u[2][1] - Y) * (u[0][0] - X)) / A, k = 1 - a - b; if (a < -e || b < -e || k < -e) continue;
        const px = a * p[0][0] + b * p[1][0] + k * p[2][0], py = a * p[0][1] + b * p[1][1] + k * p[2][1], pz = a * p[0][2] + b * p[1][2] + k * p[2][2], z = c === 0 ? px : c === 1 ? -px : c === 2 ? py : c === 3 ? pz : -pz, i = y * W + x;
        if (z > near[i] + 0.004 || (z > near[i] - 0.004 && mi < 0)) { near[i] = Math.max(z, near[i]); front[i] = mi < 0 ? 1 : 2 + mi; whose[i] = ni; }
        if (T && z > T.z[i]) { T.z[i] = z; T.part[i] = ni; T.pos[i * 3] = px; T.pos[i * 3 + 1] = py; T.pos[i * 3 + 2] = pz; }
      }
    }
  } });
  // ---- free metal for signs -----------------------------------------------------------------------------------------------
  const { L: LL, W: WW, H: HH, mid: z0, low: y0 } = sheet(d), towed = car.coupling ? parts.map(isTowed) : []; // the car's signs stay on the car
  const uv = { side: (a, b) => [0.5 - (a - z0) / LL, 0.98 - ((b - y0) / HH) * 0.29], front: (a, b) => [0.74 + (a / WW + 0.5) * 0.25, 0.17 - ((b - y0) / HH) * 0.16], rear: (a, b) => [0.74 + (0.5 - a / WW) * 0.25, 0.35 - ((b - y0) / HH) * 0.16] };
  /** Smooth metal first; ribbed wagon sides would leave next to nothing, so there a sign may run over the ribs. */
  const find = (chart, aspect, max, o = {}) => { const q = spot(chart, aspect, max, o, 0.035); if (!car.vehicle || q?.h > max * 0.6) return q; const r = spot(chart, aspect, max, o, 0.085); return r && (!q || r.h > q.h * 1.4) ? r : q; };
  function spot(chart, aspect, max, { clear, bias = 0, whole = false, range, mid = d.height * 0.5, step }, flat) {
    const C = Math.max(0.04, LL / 1600), side = chart === 'side', a0 = side ? z0 - LL / 2 : -WW / 2, na = Math.floor((side ? LL : WW) / C), nb = Math.floor((HH + y0) / C), bad = new Uint8Array(na * nb), depth = new Float32Array(na * nb), part = new Uint8Array(na * nb), coat = new Uint8Array(na * nb);
    for (let j = 0; j < nb; j++) for (let i = 0; i < na; i++) { const b = (j + 0.5) * C, k = j * na + i; if (clear && b > clear[0] && b < clear[1]) bad[k] = 1; if (side && car.joints && car.nodes.some((n) => n.wheel && Math.hypot(a0 + (i + 0.5) * C - n.pivot[2], b - n.pivot[1]) < n.wheel.radius + 0.17)) bad[k] = 1; if (range && (a0 + i * C < range[0] || a0 + (i + 1) * C > range[1])) bad[k] = 1; for (const o of [-0.35, 0, 0.35]) { const [u, v] = uv[chart](a0 + (i + 0.5) * C, b + o * C), t = Math.min(H - 1, Math.floor(v * H)) * W + Math.min(W - 1, Math.max(0, Math.floor(u * W))); depth[k] = near[t]; part[k] = whose[t]; coat[k] = front[t]; if (front[t] < 2) bad[k] = 2; if (towed[whose[t]]) bad[k] = 1; } }
    for (let j = 0; j < nb; j++) for (let i = 0; i < na; i++) if (bad[j * na + i] === 2) for (const [x, y] of [[i - 1, j], [i + 1, j], [i, j - 1], [i, j + 1]]) if (x >= 0 && y >= 0 && x < na && y < nb) bad[y * na + x] ||= 1; // air around handles and strips
    for (let j = 0; j < nb; j++) for (let i = 0; i < na; i++) for (const [x, y] of [[i + 1, j], [i, j + 1]]) if (x < na && y < nb && (Math.abs(depth[y * na + x] - depth[j * na + i]) > (step ?? flat) || coat[y * na + x] !== coat[j * na + i] || (whole && part[y * na + x] !== part[j * na + i]))) bad[j * na + i] = 1;
    const S = new Int32Array((na + 1) * (nb + 1)); for (let j = 0; j < nb; j++) for (let i = 0; i < na; i++) S[(j + 1) * (na + 1) + i + 1] = (bad[j * na + i] ? 1 : 0) + S[j * (na + 1) + i + 1] + S[(j + 1) * (na + 1) + i] - S[j * (na + 1) + i];
    for (let h = Math.round(max / C); h >= 2; h--) { const w = Math.ceil(h * aspect); if (w > na) continue; let best = null, low = Infinity;
      for (let j = 0; j + h <= nb; j++) for (let i = 0; i + w <= na; i++) { if (S[(j + h) * (na + 1) + i + w] - S[j * (na + 1) + i + w] - S[(j + h) * (na + 1) + i] + S[j * (na + 1) + i]) continue; const a = a0 + (i + w / 2) * C, b = (j + h / 2) * C, s = Math.abs(a - bias * d.length) + Math.abs(b - mid) * 1.5; if (s < low) { low = s; best = { a, b, w: w * C, h: h * C }; } }
      if (best) return best; }
    return null;
  }
  const box = (name) => { const n = car.nodes.find((x) => x.name === name); if (!n) return null; const min = [9, 9, 99].map(() => Infinity), max = min.map(() => -Infinity); for (const g of Object.values(n.prims)) g.pos.forEach((v, i) => { const k = i % 3, w = v + n.pivot[k] - (k === 1 ? lift : 0); min[k] = Math.min(min[k], w); max[k] = Math.max(max[k], w); }); return { min, max }; };
  const roof = box('Windshield'), marks = markings({ design: d, recipe: car.recipe, vehicle: car.vehicle, at: box, roofZ: roof ? roof.min[2] : 0 }, find); if (!marks.length && !wear && !dirt && !own) return null;
  // ---- paint --------------------------------------------------------------------------------------------------------------
  const wheels = car.nodes.filter((n) => n.wheel).map((n) => [n.pivot[2], car.lift ? d.wheelRadius : n.pivot[1], car.lift ? d.wheelRadius : n.wheel.radius, Math.sign(n.pivot[0])]), low = d.clearance ?? (car.vehicle?.on === 'water' ? 0 : car.vehicle?.on === 'rail' ? 0.9 : d.height * 0.35), tex = Math.max(LL / W, HH / (0.29 * H)), out = {}, odd = Object.fromEntries((car.odd ?? []).map(([n, c]) => [parts.indexOf(n), hex(c)])), matte = !!d.matte, w1 = Math.max(0, wear - 0.08) / 0.92;
  MARKS.forEach((name, mi) => {
    const T = layer[mi]; if (!T) return; const rgb = new Uint8Array(N * 3), orm = new Uint8Array(N * 3), base = hex(car.colors[name] ?? '#eeeeea'), R0 = matte ? 0.82 : name === 'Paint' ? 0.38 : 0.4, M0 = matte ? 0 : name === 'Paint' ? 0.25 : 0.1, C0 = matte ? 0 : 1, done = new Uint8Array(N);
    for (let i = 0; i < N; i++) { rgb[i * 3] = base[0]; rgb[i * 3 + 1] = base[1]; rgb[i * 3 + 2] = base[2]; orm[i * 3] = C0 * 255; orm[i * 3 + 1] = R0 * 255; orm[i * 3 + 2] = M0 * 255; }
    // metres to the nearest panel edge
    let edge = null; if (w1 > 0) { edge = new Float32Array(N).fill(1); for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; if (T.z[i] === -Infinity) continue; for (const j of [i - 1, i + 1, i - W, i + W]) if (T.z[j] === -Infinity || T.part[j] !== T.part[i] || Math.abs(T.z[j] - T.z[i]) > 0.06) edge[i] = 0; }
      for (let i = W + 1; i < N; i++) edge[i] = Math.min(edge[i], edge[i - 1] + tex, edge[i - W] + tex, edge[i - W - 1] + tex * 1.41); for (let i = N - W - 2; i >= 0; i--) edge[i] = Math.min(edge[i], edge[i + 1] + tex, edge[i + W] + tex, edge[i + W + 1] + tex * 1.41); }
    for (let i = 0; i < N; i++) {
      if (T.z[i] === -Infinity) continue; done[i] = 1; const x = T.pos[i * 3], y = T.pos[i * 3 + 1], z = T.pos[i * 3 + 2], c = chartOf((i % W + 0.5) / W, (Math.floor(i / W) + 0.5) / H), kind = KIND[c], s = c === 0 ? 1 : -1; let [r, g, b] = odd[T.part[i]] ?? base, ro = R0, me = M0, co = C0;
      if (T.z[i] > near[i] - 0.09 && !towed[T.part[i]]) { const A = kind === 'side' || kind === 'top' ? z : x, B = kind === 'top' ? x : y; for (const m of marks) if (m.chart === kind && A > m.box[0] - 0.02 && A < m.box[1] + 0.02 && B > m.box[2] - 0.02 && B < m.box[3] + 0.02) { const k = clamp(0.5 - m.at(A, B, s) / tex); if (k > 0) { const q = m.ink === 'auto' ? (r * 0.3 + g * 0.59 + b * 0.11 > 125 ? [24, 26, 29] : [234, 231, 220]) : (m.rgb ??= hex(m.ink)); r += (q[0] - r) * k; g += (q[1] - g) * k; b += (q[2] - b) * k; me *= 1 - k * 0.6; } } }
      if (own && kind !== 'hidden') { const o = (Math.floor((Math.floor(i / W) + 0.5) / H * own.w) * own.w + Math.floor((i % W + 0.5) / W * own.w)) * 4, k = own.rgba[o + 3] / 255; if (k) { r += (own.rgba[o] - r) * k; g += (own.rgba[o + 1] - g) * k; b += (own.rgba[o + 2] - b) * k; me *= 1 - k * 0.6; } }
      if (w1 > 0 || dirt > 0) {
        const flat = kind === 'hidden', n1 = flat ? 0.5 : noise(x * 2.3 + 7, y * 2.3, z * 2.3), n2 = flat ? 0.5 : noise(x * 7 + 3, y * 7, z * 7), n3 = flat ? 0.5 : noise(x * 23, y * 23 + 5, z * 23), n4 = flat ? 0.5 : noise(x * 70, y * 70, z * 70), n = n1 * 0.4 + n2 * 0.33 + n3 * 0.2 + n4 * 0.07; let arch = 0; if (kind === 'side') for (const [wz, wy, wr, ws] of wheels) if (ws === s) arch = Math.max(arch, clamp(1 - (Math.hypot(z - wz, y - wy) - wr - 0.05) / 0.2)); const down = flat ? 0 : clamp(1 - (y - low - 0.02) / 0.3);
        if (w1 > 0) {
          const up = kind === 'top' ? 1 : 0.55, fade = clamp(w1 * up * (0.35 + n1 * 0.9)) * 0.62, l = r * 0.3 + g * 0.59 + b * 0.11, pale = l * 0.72 + 62; r += (r * 0.35 + pale * 0.65 - r) * fade; g += (g * 0.35 + pale * 0.63 - g) * fade; b += (b * 0.35 + pale * 0.6 - b) * fade; ro += (0.78 - ro) * clamp(w1 * 0.5 + fade * 0.7); co *= clamp(1 - w1 * 0.8 - fade * 0.8);
          const peel = smooth(1.13 - w1 * 0.55, 1.17 - w1 * 0.55, n * 0.9 + (kind === 'top' ? 0.12 : 0)) * 0.75; if (peel) { r += (r * 0.5 + 92 - r) * peel; g += (g * 0.5 + 88 - g) * peel; b += (b * 0.5 + 82 - b) * peel; ro += (0.85 - ro) * peel; co *= 1 - peel; }
          const e = clamp(1 - edge[i] / 0.045), run = flat ? 0.5 : noise(x * 16, y * 1.7, z * 16), hot = n + Math.max(arch * 0.3, down * 0.24, e * 0.22) + (run - 0.5) * 0.1, t = 1.03 - w1 * 0.42, rust = flat ? w1 * 0.4 : smooth(t, t + 0.035, hot), halo = flat ? 0 : smooth(t - 0.05, t, hot) * (1 - rust); // hidden faces share a thin strip: an even tone, no spots
          if (halo) { const k = halo * 0.5; r += (118 - r) * k; g += (72 - g) * k; b += (44 - b) * k; ro += (0.8 - ro) * halo; co *= 1 - halo; }
          if (rust) { const m = clamp(n3 * 0.7 + n4 * 0.6 - 0.15), k = rust; r += (60 + m * 70 - r) * k; g += (33 + m * 34 - g) * k; b += (20 + m * 16 - b) * k; ro += (0.95 - ro) * k; me *= 1 - k; co *= 1 - k; }
        }
        const mud = dirt + w1 * 0.16; if (mud > 0) { const splash = clamp(smooth(0.42, 0.72, mud * 0.95 + down * 0.24 + arch * 0.26 - (flat ? 0.6 : clamp((y - low) / (d.height - low))) * 0.62 + (n - 0.5) * 0.9)) * clamp(mud * 2.2), dust = mud * (kind === 'top' ? 0.42 : 0.3) * (0.6 + n2 * 0.7), k = Math.max(splash * 0.93, dust), sh = 0.78 + n3 * 0.34; r += (112 * sh - r) * k; g += (95 * sh - g) * k; b += (72 * sh - b) * k; ro += (0.95 - ro) * k; me *= 1 - k; co *= clamp(1 - k * 1.5); }
        r = (r & 252) + 1; g = (g & 252) + 1; b = (b & 252) + 1; ro = Math.round(ro * 24) / 24; co = Math.round(co * 12) / 12; me = Math.round(me * 16) / 16; // calmer numbers, half the file
      }
      const o = i * 3; rgb[o] = clamp(r, 0, 255); rgb[o + 1] = clamp(g, 0, 255); rgb[o + 2] = clamp(b, 0, 255); orm[o] = co * 255; orm[o + 1] = ro * 255; orm[o + 2] = me * 255;
    }
    for (let pass = 0; pass < 4; pass++) { const add = []; for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; if (done[i]) continue; const j = done[i - 1] ? i - 1 : done[i + 1] ? i + 1 : done[i - W] ? i - W : done[i + W] ? i + W : -1; if (j >= 0) add.push(i, j); } for (let k = 0; k < add.length; k += 2) { const i = add[k], j = add[k + 1]; done[i] = 1; for (let a = 0; a < 3; a++) { rgb[i * 3 + a] = rgb[j * 3 + a]; orm[i * 3 + a] = orm[j * 3 + a]; } } } // bleed past the edges, for mipmaps
    out[name] = { w: W, h: H, rgb, orm };
  });
  return out;
}

/** The same textures with four bytes per texel, as graphics cards want them. */
export function coats(car, scale = 1) {
  const four = (three) => { const px = new Uint8Array((three.length / 3) * 4); for (let i = 0, j = 0; i < px.length; i += 4) { px[i] = three[j++]; px[i + 1] = three[j++]; px[i + 2] = three[j++]; px[i + 3] = 255; } return px; };
  const paint = skin(car, scale); return paint && Object.fromEntries(Object.entries(paint).map(([k, t]) => [k, { w: t.w, h: t.h, rgb: four(t.rgb), orm: four(t.orm) }]));
}
