/**
 * Paint a vehicle yourself. template() draws every side of it at one scale, like a blueprint; the picture that comes back goes through
 * fromPicture(), which lays it out the way the vehicle's UVs want it. skin.js then puts it on, under the rust and the dirt.
 * The recipe only carries the picture's id. The pictures themselves hang in the `gallery`: the page fills it, Node reads them from the garage's `art` folder.
 */
import { sheet } from './pack.js'; import { png, unpng, crc } from './png.js'; import { legible, lettering } from './lettering.js';
export const SIZE = 2048;
/** Where each view lies on the UV sheet: left, top, width, height, from the top left corner. The same numbers as in layout(), pack.js. */
export const RECT = { left: [0, 0.69, 1, 0.29], right: [0, 0.38, 1, 0.29], top: [0, 0.01, 0.72, 0.34], front: [0.74, 0.01, 0.25, 0.16], rear: [0.74, 0.19, 0.25, 0.16] };
const LINE = [23, 211, 201], FILL = [91, 107, 116], NAMES = Object.keys(RECT), viewAt = (u, v) => NAMES.findIndex((k) => { const [x, y, w, h] = RECT[k]; return u >= x - 1e-4 && u <= x + w + 1e-4 && v >= y - 1e-4 && v <= y + h + 1e-4; });

/** The blueprint: pixels per metre, its size, and where every view lies on it. */
export function blueprint(d) {
  const { L, W, H } = sheet(d), gap = 0.04 * L + 0.05 * W, wide = L + W + gap * 3, high = H * 2 + W + gap * 4, s = Math.min(SIZE / L, 4096 / wide, 4096 / high), at = (x, y, w, h) => [x, y, w, h].map((q) => Math.round(q * s));
  return { s, w: Math.round(wide * s), h: Math.round(high * s), left: at(gap, gap, L, H), right: at(gap, gap * 2 + H, L, H), top: at(gap, gap * 3 + H * 2, L, W), front: at(gap * 2 + L, gap, W, H), rear: at(gap * 2 + L, gap * 2 + H, W, H) };
}

/** A PNG to paint on: see-through where there is paint, lines along the panels, grey where paint doesn't go. */
export function template(car) {
  const B = blueprint(car.design), { w: W, h: H } = B, N = W * H, zed = new Float32Array(N).fill(-Infinity), who = new Uint16Array(N), px = new Uint8Array(N * 4);
  const { L, W: wide, H: high, mid, low } = sheet(car.design), lift = low + (car.lift ?? 0), flank = (z) => (z - mid) / L, EYE = { left: ([x, y, z]) => [0.5 - flank(z), y, x], right: ([x, y, z]) => [0.5 + flank(z), y, -x], top: ([x, y, z]) => [0.5 + flank(z), 0.5 + x / wide, y], front: ([x, y, z]) => [0.5 + x / wide, y, z], rear: ([x, y, z]) => [0.5 - x / wide, y, -z] };
  // Everything is drawn as you would see it from each side. Only faces that take their paint from that very view stay clear.
  car.nodes.forEach((n, ni) => { const bare = /^(Wheel|Axle|Bogie)/.test(n.name); for (const [mat, g] of Object.entries(n.prims)) { const sheeted = !bare && /^Paint2?$/.test(mat); for (let t = 0; t < g.idx.length; t += 3) {
    const ids = [g.idx[t], g.idx[t + 1], g.idx[t + 2]], c = sheeted ? viewAt((g.uv[ids[0] * 2] + g.uv[ids[1] * 2] + g.uv[ids[2] * 2]) / 3, (g.uv[ids[0] * 2 + 1] + g.uv[ids[1] * 2 + 1] + g.uv[ids[2] * 2 + 1]) / 3) : -1, P = ids.map((i) => [g.pos[i * 3] + n.pivot[0], (g.pos[i * 3 + 1] + n.pivot[1] - lift) / high, g.pos[i * 3 + 2] + n.pivot[2]]);
    NAMES.forEach((view, vi) => {
      const [bx, by, bw, bh] = B[view], id = (ni + 1) * 2 + (c === vi ? 1 : 0), [a, b, q] = P.map((p) => { const [u, v, z] = EYE[view](p); return [bx + u * bw, by + (1 - v) * bh, vi === 2 ? z * high : z]; }), A = (b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]); if (A > -1e-3) return; // seen from behind, or edge on
      for (let y = Math.max(by, Math.ceil(Math.min(a[1], b[1], q[1]) - 0.5)); y < by + bh && y + 0.5 <= Math.max(a[1], b[1], q[1]); y++) for (let x = Math.max(bx, Math.ceil(Math.min(a[0], b[0], q[0]) - 0.5)); x < bx + bw && x + 0.5 <= Math.max(a[0], b[0], q[0]); x++) {
        const X = x + 0.5, Y = y + 0.5, u = ((b[0] - X) * (q[1] - Y) - (b[1] - Y) * (q[0] - X)) / A, v = ((q[0] - X) * (a[1] - Y) - (q[1] - Y) * (a[0] - X)) / A, k = 1 - u - v; if (u < -1e-6 || v < -1e-6 || k < -1e-6) continue; const z = u * a[2] + v * b[2] + k * q[2], i = y * W + x; if (z > zed[i]) { zed[i] = z; who[i] = id; }
      }
    });
  } } });
  const put = (i, c) => { px[i * 4] = c[0]; px[i * 4 + 1] = c[1]; px[i * 4 + 2] = c[2]; px[i * 4 + 3] = 255; }, step = Math.max(0.025, 3 / B.s); // a step in the metal gets a line too
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x, me = who[i], paint = me & 1; let line = false;
    for (const j of [i + 1, i + W, i - 1, i - W]) if (who[j] !== me && (paint || who[j] & 1)) line = true; else if (paint && who[j] === me && Math.abs(zed[j] - zed[i]) > step) line = true; if (line) put(i, LINE); else if (me && !paint) put(i, FILL); }
  const say = (text, x, y, h) => { const l = lettering(legible(text, 40)); for (let j = 0; j < h; j++) for (let i = 0; i < l.w * h && x + i < W; i++) if (l.at((i + 0.5) / h, 1 - (j + 0.5) / h) < 0) put((y + j) * W + x + i, LINE); }; // outside the views, so none of this lands on the vehicle
  const h = Math.max(9, Math.round(B.left[1] * 0.42)); for (const k of NAMES) say({ left: 'left', right: 'right', top: 'top', front: 'front', rear: 'rear' }[k], B[k][0], Math.max(1, B[k][1] - h - 3), h);
  return { w: W, h: H, data: png(W, H, px, 4) };
}

const close = (px, i, c) => Math.abs(px[i] - c[0]) < 5 && Math.abs(px[i + 1] - c[1]) < 5 && Math.abs(px[i + 2] - c[2]) < 5;
/** Does this vehicle take paint at all? A wooden ship doesn't. */
export const paintable = (car) => car.nodes.some((n) => !/^(Wheel|Axle|Bogie)/.test(n.name) && (n.prims.Paint || n.prims.Paint2));
/** A painted template -> { id, data, flat }: the picture as the UV sheet wants it. `flat` means it came without transparency. */
export function fromPicture(bytes, design) {
  const { w, h, rgba: px } = unpng(bytes), B = blueprint(design), N = w * h;
  if (Math.abs((w / h) / (B.w / B.h) - 1) > 0.01) throw new Error(`This picture is ${w} × ${h}, but the template for this vehicle is ${B.w} × ${B.h}. If its shape has changed since, save a new template.`);
  // Programs without transparency fill the empty parts with one colour. The corner is always empty, so it tells which. Unless there is no other colour: then somebody poured one over everything, and meant it.
  let flat = true; for (let i = 3; i < N * 4; i += 4) if (px[i] < 250) { flat = false; break; } let empty = flat && [px[0], px[1], px[2]]; if (empty) { let other = false; for (let o = 0; o < N * 4 && !other; o += 4) other = !close(px, o, empty) && !close(px, o, LINE) && !close(px, o, FILL); if (!other) { empty = null; flat = false; } }
  // The template's own lines, if they were left in: gone, and closed with the paint beside them.
  const gone = new Uint8Array(N); let rim = []; for (let i = 0; i < N; i++) { const o = i * 4; if (!px[o + 3]) continue; if (close(px, o, LINE) || close(px, o, FILL)) { gone[i] = 1; px[o + 3] = 0; } else if (empty && close(px, o, empty)) px[o + 3] = 0; }
  for (let i = 0; i < N; i++) if (gone[i]) rim.push(i);
  for (let pass = 0; pass < 4 && rim.length; pass++) { const fill = [], left = []; for (const i of rim) { const x = i % w; let r = 0, g = 0, b = 0, a = 0, n = 0; for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < N && !gone[j]) { const q = px[j * 4 + 3]; r += px[j * 4] * q; g += px[j * 4 + 1] * q; b += px[j * 4 + 2] * q; a += q; n++; } if (n) fill.push(i, a ? r / a : 0, a ? g / a : 0, a ? b / a : 0, a / n); else left.push(i); }
    for (let k = 0; k < fill.length; k += 5) { const i = fill[k], o = i * 4; gone[i] = 0; px[o] = fill[k + 1]; px[o + 1] = fill[k + 2]; px[o + 2] = fill[k + 3]; px[o + 3] = fill[k + 4]; } rim = left; }
  const out = new Uint8Array(SIZE * SIZE * 4), kx = w / B.w, ky = h / B.h; let any = false;
  for (const k of NAMES) { const [rx, ry, rw, rh] = RECT[k].map((v) => v * SIZE), [bx, by, bw, bh] = B[k], sx = (bw / rw) * kx, sy = (bh / rh) * ky;
    for (let y = Math.floor(ry); y < ry + rh; y++) for (let x = Math.floor(rx); x < rx + rw; x++) { // every texel takes the average of what it covers
      const x0 = bx * kx + (x - rx) * sx, y0 = by * ky + (y - ry) * sy, xa = Math.max(0, Math.round(x0)), xb = Math.min(w, Math.max(xa + 1, Math.round(x0 + sx))), ya = Math.max(0, Math.round(y0)), yb = Math.min(h, Math.max(ya + 1, Math.round(y0 + sy))); let r = 0, g = 0, b = 0, a = 0;
      for (let j = ya; j < yb; j++) for (let i = xa; i < xb; i++) { const o = (j * w + i) * 4, q = px[o + 3]; if (q) { r += px[o] * q; g += px[o + 1] * q; b += px[o + 2] * q; a += q; } }
      if (a) { const o = (y * SIZE + x) * 4; any = true; out[o] = r / a; out[o + 1] = g / a; out[o + 2] = b / a; out[o + 3] = Math.round(a / ((xb - xa) * (yb - ya))); }
    } }
  if (!any) throw new Error('There is no paint on this picture yet.'); const data = png(SIZE, SIZE, out, 4); return { id: name(data), data, flat };
}
const word = (n) => n.toString(16).padStart(8, '0'), name = (b) => { let h = 0x811c9dc5; for (let i = 0; i < b.length; i++) h = Math.imul(h ^ b[i], 0x01000193); return word(crc(b)) + word(h >>> 0); };
export const isArt = (id) => typeof id === 'string' && /^[0-9a-f]{16}$/.test(id);

/** The pictures at hand, by id. `find` may fetch one that isn't here yet (Node does, from the art folder). */
export const gallery = { files: new Map(), find: null };
/** Is there a picture for this car, without unpacking it? */
export function hasArt({ recipe: { art: id } }) { if (!isArt(id)) return false; if (!gallery.files.has(id) && gallery.find) try { const f = gallery.find(id); if (f) gallery.files.set(id, f); } catch { /* it isn't there */ } return gallery.files.has(id); }
const ready = []; /** The picture a car wears, unpacked: { w, rgba } at `size` or just above, or null if there is none or it is missing. */
export function artOf(car, size = SIZE) {
  if (!hasArt(car)) return null; const id = car.recipe.art; let e = ready.find((r) => r.id === id);
  if (!e) { const p = unpng(gallery.files.get(id)); if (p.w !== p.h) return null; e = { id, levels: [{ w: p.w, rgba: p.rgba }] }; ready.unshift(e); ready.length = Math.min(ready.length, 2); }
  let l = e.levels.at(-1); while (l.w / 2 >= size) { const w = l.w / 2, q = l.rgba, s = l.w, rgba = new Uint8Array(w * w * 4); for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) { let r = 0, g = 0, b = 0, a = 0; for (const o of [(y * 2 * s + x * 2) * 4, (y * 2 * s + x * 2 + 1) * 4, ((y * 2 + 1) * s + x * 2) * 4, ((y * 2 + 1) * s + x * 2 + 1) * 4]) { const k = q[o + 3]; r += q[o] * k; g += q[o + 1] * k; b += q[o + 2] * k; a += k; } if (a) { const o = (y * w + x) * 4; rgba[o] = r / a; rgba[o + 1] = g / a; rgba[o + 2] = b / a; rgba[o + 3] = a / 4; } } l = { w, rgba }; e.levels.push(l); }
  return e.levels.findLast((q) => q.w >= size) ?? e.levels[0];
}
