/**
 * Tiny polygon mesh with the few operations a car body needs.
 * A face is { v:[vertex ids], mat, tag, n?:[corner normals] }. No `n` means flat shaded.
 */
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a) => Math.hypot(a[0], a[1], a[2]);
export const norm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const lerp = (a, b, t) => a + (b - a) * t;
export const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

export class Mesh {
  constructor() { this.p = []; this.f = []; this.map = new Map(); }

  /** Welded vertex: the same position always gives the same id. That is what keeps the skin gap-free. */
  vert(p) {
    const k = p.map((c) => Math.round(c * 1e5)).join();
    let i = this.map.get(k);
    if (i === undefined) { i = this.p.push(p) - 1; this.map.set(k, i); }
    return i;
  }
  /** A vertex that must never weld with its neighbours. */
  loose(p) { return this.p.push(p) - 1; }

  face(v, mat, tag = {}, n) {
    const keep = v.map((_, i) => i).filter((i) => v[i] !== v[(i + 1) % v.length]);
    if (keep.length < 3) return null;
    const f = { v: keep.map((i) => v[i]), mat, tag };
    if (n) f.n = keep.map((i) => n[i]);
    this.f.push(f);
    return f;
  }

  /** Newell normal; its length is twice the area. */
  areaNormal(f) {
    const n = [0, 0, 0];
    for (let i = 0; i < f.v.length; i++) {
      const a = this.p[f.v[i]], b = this.p[f.v[(i + 1) % f.v.length]];
      n[0] += (a[1] - b[1]) * (a[2] + b[2]); n[1] += (a[2] - b[2]) * (a[0] + b[0]); n[2] += (a[0] - b[0]) * (a[1] + b[1]);
    }
    return n;
  }
  flat(f) { return norm(this.areaNormal(f)); }

  /** Smooth normals with creases: faces round a vertex are averaged unless the edge between them is sharp. */
  shade(faces, creaseDeg, isHard = () => false, isSoft = () => false) {
    const cos = Math.cos((creaseDeg * Math.PI) / 180);
    const area = new Map(faces.map((f) => [f, this.areaNormal(f)]));
    const flat = new Map(faces.map((f) => [f, norm(area.get(f))]));
    const around = new Map();
    for (const f of faces) f.v.forEach((v) => { if (!around.has(v)) around.set(v, []); around.get(v).push(f); });
    for (const f of faces) f.n = new Array(f.v.length);
    for (const [v, fs] of around) {
      const seen = new Set();
      for (const start of fs) {
        if (seen.has(start)) continue;
        const group = [start]; seen.add(start);
        for (let q = 0; q < group.length; q++) for (const g of fs) {
          if (seen.has(g)) continue;
          const w = g.v.find((x) => x !== v && group[q].v.includes(x) && adjacent(g, v, x) && adjacent(group[q], v, x));
          if (w === undefined || isHard(v, w) || (!isSoft(v, w) && dot(flat.get(g), flat.get(group[q])) < cos)) continue;
          seen.add(g); group.push(g);
        }
        const n = norm(group.reduce((s, g) => add(s, area.get(g)), [0, 0, 0]));
        for (const g of group) g.n[g.v.indexOf(v)] = n;
      }
    }
  }

  /** Directed edges on the rim of a set of faces, as next/prev maps. */
  rim(faces) {
    const has = new Set();
    for (const f of faces) f.v.forEach((a, i) => has.add(a + '_' + f.v[(i + 1) % f.v.length]));
    const edges = [];
    for (const f of faces) f.v.forEach((a, i) => {
      const b = f.v[(i + 1) % f.v.length];
      if (!has.has(b + '_' + a)) edges.push({ a, b, na: f.n?.[i] ?? this.flat(f), nb: f.n?.[(i + 1) % f.v.length] ?? this.flat(f) });
    });
    return edges;
  }

  /**
   * Shrink a region by `width` along its own surface and sink it by `depth`.
   * The strip that appears is stitched to the old rim, so nothing can open up. Returns the strip faces.
   */
  inset(faces, width, depth, ringMat, wallMat, tag) {
    if (!faces.length) return [];
    const edges = this.rim(faces), next = new Map(), prev = new Map();
    for (const e of edges) { next.set(e.a, e); prev.set(e.b, e); }
    const inward = (e) => norm(cross(norm(add(e.na, e.nb)), sub(this.p[e.b], this.p[e.a])));
    const mid = new Map(), low = new Map(), nrm = new Map();
    const vn = new Map();
    for (const f of faces) f.v.forEach((v, i) => { const n = f.n?.[i] ?? this.flat(f); vn.set(v, add(vn.get(v) ?? [0, 0, 0], n)); });
    for (const e of edges) {
      const v = e.a, i1 = inward(e), i0 = prev.get(v) ? inward(prev.get(v)) : i1;
      const s = add(i0, i1), m = mul(s, width / Math.max(0.5, 1 + dot(i0, i1)));
      const n = norm(vn.get(v)), p = add(this.p[v], m);
      nrm.set(v, n); mid.set(v, width ? this.loose(p) : v);
      low.set(v, depth ? this.loose(sub(p, mul(n, depth))) : mid.get(v));
    }
    const made = [];
    const base = tag ?? faces[0].tag;
    for (const e of edges) {
      if (width) made.push(this.face([e.a, e.b, mid.get(e.b), mid.get(e.a)], ringMat, base, [e.na, e.nb, e.nb, e.na]));
      if (depth) made.push(this.face([mid.get(e.a), mid.get(e.b), low.get(e.b), low.get(e.a)], wallMat ?? ringMat, base));
    }
    const inner = new Map();
    if (depth) for (const [v, n] of vn) if (!low.has(v)) inner.set(v, this.loose(sub(this.p[v], mul(norm(n), depth))));
    for (const f of faces) f.v = f.v.map((v) => low.get(v) ?? inner.get(v) ?? v);
    return made.filter(Boolean);
  }

  /**
   * Cut a region free as its own panel: a hairline gap, a folded edge on the panel and a jamb on the body.
   * Normals are untouched, so highlights still run straight across the gap.
   * With a `lining` (skin vertex -> lining vertex) both edges meet it exactly instead of going a set depth.
   */
  cut(faces, gap, fold, jamb, foldMat, jambMat, tag, bodyTag, lining) {
    const edges = this.rim(faces), prev = new Map();
    for (const e of edges) prev.set(e.b, e);
    const inward = (e) => norm(cross(norm(add(e.na, e.nb)), sub(this.p[e.b], this.p[e.a])));
    const own = new Map(), back = new Map(), body = new Map();
    for (const e of edges) {
      const i1 = inward(e), i0 = prev.get(e.a) ? inward(prev.get(e.a)) : i1;
      const p = add(this.p[e.a], mul(add(i0, i1), gap / Math.max(0.5, 1 + dot(i0, i1))));
      const n = norm(add(e.na, prev.get(e.a)?.nb ?? e.na));
      const wall = lining?.has(e.a) ? sub(this.p[lining.get(e.a)], this.p[e.a]) : null;
      own.set(e.a, this.loose(p)); back.set(e.a, this.loose(add(p, wall ? mul(wall, 0.7) : mul(n, -fold))));
      body.set(e.a, this.loose(add(this.p[e.a], wall ?? mul(n, -jamb))));
    }
    const made = [], jambs = [];
    for (const e of edges) {
      if (fold) made.push(this.face([own.get(e.b), own.get(e.a), back.get(e.a), back.get(e.b)], foldMat, tag));
      if (jamb) jambs.push(this.face([e.a, e.b, body.get(e.b), body.get(e.a)], jambMat, bodyTag));
    }
    const inner = new Map();
    for (const f of faces) f.v = f.v.map((v) => {
      if (own.has(v)) return own.get(v);
      return v;
    });
    return { fold: made.filter(Boolean), jamb: jambs.filter(Boolean) };
  }

  /**
   * The inside of a wall: `faces` again, turned round and moved `depth` inwards, still welded to each other.
   * `walls` are the sunk edges round window panes: the lining runs up to the pane along them. Whatever is then still
   * open at the ends (seen from the front or back) is closed with a flat bulkhead,
   * standing no further forward than `zFront`: from anything beyond that, a shelf leads back to it.
   * Returns { faces: [[face, source face or null]], at: skin vertex -> its lining vertex }.
   */
  lining(faces, walls, depth, mat, tag, zFront = Infinity) {
    const sum = new Map(), at = new Map(), pane = new Set(), out = [];
    for (const f of faces) f.v.forEach((v, k) => sum.set(v, add(sum.get(v) ?? [0, 0, 0], f.n?.[k] ?? this.flat(f))));
    for (const [v, n] of sum) at.set(v, this.loose(sub(this.p[v], mul(norm(n), depth))));
    const put = (v, n, from) => { if (!n && len(this.areaNormal({ v })) < 1e-7) return; const f = this.face(v, mat, tag, n); if (f) out.push([f, from]); };
    for (const f of faces) put([...f.v].reverse().map((v) => at.get(v)), f.n && [...f.n].reverse().map((n) => mul(n, -1)), f);
    for (const f of walls) { const [a, b, lb, la] = f.v; pane.add(la).add(lb); put([la, lb, at.get(b), at.get(a)], undefined, f); }
    const next = new Map();
    for (const e of this.rim(out.map(([f]) => f))) if (!(pane.has(e.a) && pane.has(e.b))) next.set(e.b, [...(next.get(e.b) ?? []), e.a]);
    for (const start of [...next.keys()]) while (next.get(start)?.length) {
      const loop = []; let v = start;
      do { loop.push(v); v = next.get(v)?.pop(); } while (v !== undefined && v !== start);
      if (v !== start || loop.length < 3) continue;
      const set = loop.map((q) => (this.p[q][2] > zFront ? this.loose([this.p[q][0], this.p[q][1], zFront]) : q));
      loop.forEach((a, i) => { const j = (i + 1) % loop.length; if (set[i] !== a || set[j] !== loop[j]) put([a, loop[j], set[j], set[i]], undefined, null); });
      for (const t of this.earclip(set)) put(t, undefined, null);
    }
    return { faces: out, at };
  }

  /** Triangles filling a loop of vertices that doesn't cross itself when seen along the car. */
  earclip(loop) {
    const P = (v) => this.p[v], turn = (a, b, c) => (P(b)[0] - P(a)[0]) * (P(c)[1] - P(a)[1]) - (P(b)[1] - P(a)[1]) * (P(c)[0] - P(a)[0]);
    const l = [...loop], tris = [], s = Math.sign(l.reduce((t, v, i) => { const w = l[(i + 1) % l.length]; return t + P(v)[0] * P(w)[1] - P(w)[0] * P(v)[1]; }, 0)) || 1;
    while (l.length > 3) {
      let best = -1, score = -Infinity;
      for (let i = 0; i < l.length; i++) {
        const a = l.at(i - 1), b = l[i], c = l[(i + 1) % l.length], area = turn(a, b, c) * s;
        if (area < 0 || l.some((q) => q !== a && q !== b && q !== c && turn(a, b, q) * s >= 0 && turn(b, c, q) * s >= 0 && turn(c, a, q) * s >= 0)) continue;
        const long = len(sub(P(a), P(c))); if (-long > score) { score = -long; best = i; }
      }
      if (best < 0) best = 0;
      tris.push([l.at(best - 1), l[best], l[(best + 1) % l.length]]); l.splice(best, 1);
    }
    return [...tris, l];
  }

  /** Append a closed convex-ish solid given as quads of positions; oriented away from its centre. */
  solid(polys, mat, tag, smoothDeg = 0) {
    const c = mul(polys.flat().reduce(add, [0, 0, 0]), 1 / polys.flat().length);
    const ids = new Map(), out = [];
    const id = (p) => { const k = p.map((x) => x.toFixed(5)).join(); if (!ids.has(k)) ids.set(k, this.loose(p)); return ids.get(k); };
    for (const q of polys) {
      const f = this.face(q.map(id), mat, tag);
      if (!f) continue;
      const m = mul(q.reduce(add, [0, 0, 0]), 1 / q.length);
      if (dot(this.areaNormal(f), sub(m, c)) < 0) f.v.reverse();
      out.push(f);
    }
    if (smoothDeg) this.shade(out, smoothDeg);
    return out;
  }

  /** Box with optional chamfer on its outline; `frame` = {o,x,y,z} places it. */
  box(center, size, mat, tag, { frame, taper = 1, chamfer = 0 } = {}) {
    const [w, h, d] = size.map((s) => s / 2);
    const fr = frame ?? { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };
    const at = (x, y, z) => add(center, add(mul(fr.x, x), add(mul(fr.y, y), mul(fr.z, z))));
    const c = Math.min(chamfer, w * 0.9, h * 0.9);
    const o = c ? [[-w + c, -h], [w - c, -h], [w, -h + c], [w, h - c], [w - c, h], [-w + c, h], [-w, h - c], [-w, -h + c]] : [[-w, -h], [w, -h], [w, h], [-w, h]];
    const back = o.map(([x, y]) => at(x, y, -d)), front = o.map(([x, y]) => at(x * taper, y * taper, d));
    return this.solid([back, front, ...o.map((_, i) => { const j = (i + 1) % o.length; return [back[i], back[j], front[j], front[i]]; })], mat, tag);
  }

  /** Sweep a closed profile [(out,up)] along a path of {p, n(out)}; ends are capped. */
  sweep(path, profile, mat, tag, smoothDeg = 35, caps = true) {
    const rings = path.map(({ p, n, s = 1 }) => profile.map(([o, u]) => this.loose(add(p, add(mul(n, o * s), [0, u * s, 0])))));
    const out = [];
    for (let i = 0; i + 1 < rings.length; i++) for (let k = 0; k < profile.length; k++) {
      const m = (k + 1) % profile.length;
      out.push(this.face([rings[i][k], rings[i + 1][k], rings[i + 1][m], rings[i][m]], mat, tag));
    }
    if (caps) { out.push(this.face([...rings[0]], mat, tag)); out.push(this.face([...rings.at(-1)].reverse(), mat, tag)); }
    // orient: the first segment's faces must point away from its middle
    const f0 = out[0], mid = mul(add(path[0].p, path[1].p), 0.5);
    const pc = profile.reduce((a, q) => [a[0] + q[0] / profile.length, a[1] + q[1] / profile.length], [0, 0]);
    const cen = add(mid, add(mul(path[0].n, pc[0]), [0, pc[1], 0]));
    const m0 = mul(f0.v.reduce((s, v) => add(s, this.p[v]), [0, 0, 0]), 1 / f0.v.length);
    if (dot(this.areaNormal(f0), sub(m0, cen)) < 0) out.forEach((f) => f.v.reverse());
    if (smoothDeg) this.shade(out, smoothDeg);
    return out;
  }

  /** Surface of revolution about +X through c. profile = [(x, radius)], outer side first. */
  lathe(c, profile, seg, mat, tag, smoothDeg = 40) {
    const rings = profile.map(([x, r]) => Array.from({ length: r < 1e-6 ? 1 : seg }, (_, i) => {
      const a = (i / seg) * Math.PI * 2;
      return this.loose([c[0] + x, c[1] + Math.cos(a) * r, c[2] + Math.sin(a) * r]);
    }));
    const out = [];
    for (let k = 0; k + 1 < rings.length; k++) for (let i = 0; i < seg; i++) {
      const A = rings[k], B = rings[k + 1], g = (r, j) => r[j % r.length];
      const m = typeof mat === 'function' ? mat(k) : mat;
      const f = this.face([g(A, i), g(A, i + 1), g(B, i + 1), g(B, i)], m, tag);
      if (f) out.push(f);
    }
    if (smoothDeg) this.shade(out, smoothDeg);
    return out;
  }
}
function adjacent(f, a, b) { const n = f.v.length, i = f.v.indexOf(a); return f.v[(i + 1) % n] === b || f.v[(i + n - 1) % n] === b; }
