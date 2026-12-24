/** The last step for everything we build: faces sorted into nodes, then into buffers per material. */
import { controls } from './controls.js';
import { seating } from './seats.js'; import { stowage } from './holds.js';
import { dot, sub, len } from './mesh.js';

/** The size of the flat template in metres, and what lies in its middle. Machines bring their own: an arm sticks out at the front and over the roof. */
export const sheet = (d) => ({ L: (d.sheet?.L ?? d.length) + 0.3, W: (d.sheet?.W ?? d.width) + 0.3, H: (d.sheet?.H ?? d.height) + 0.1, mid: d.sheet?.mid ?? 0, low: d.sheet?.low ?? 0 });
/** A template that covers what is painted, wherever it sticks out. */
export function fitSheet(M, d) {
  const at = (a) => { let lo = Infinity, hi = -Infinity; for (const f of M.f) if (/^Paint/.test(f.mat)) for (const v of f.v) { lo = Math.min(lo, M.p[v][a]); hi = Math.max(hi, M.p[v][a]); } return [lo, hi]; }, [z0, z1] = at(2), low = Math.min(0, at(1)[0]); d.sheet = { L: z1 - z0, W: 2 * Math.max(...at(0).map(Math.abs)), H: at(1)[1] - low, mid: (z0 + z1) / 2, low };
}
/** Where a face lands on the flat template, and how each of its points maps there. Hidden faces share a narrow strip, so no sign shows up inside a truck bed. */
function layout(M, f, d) {
  const { L, W, H, mid, low } = sheet(d), fn = M.flat(f), left = f.tag.side ? f.tag.side > 0 : fn[0] > 0;
  const chart = f.tag.chart && f.tag.chart !== 'under' && f.tag.chart !== 'other' ? f.tag.chart : Math.abs(fn[0]) > 0.7 ? 'side' : Math.abs(fn[1]) > 0.6 ? 'top' : fn[2] > 0 ? 'front' : 'rear';
  return { fn, chart: chart === 'side' ? (left ? 'left' : 'right') : chart, uv: ([px, py, pz], hidden) => { const z = (pz - mid) / L + 0.5, y = (py - low) / H, x = px / W + 0.5; if (hidden) return [chart === 'side' || chart === 'top' ? z : x, 0.627 + y * 0.016]; return chart === 'side' ? (left ? [1 - z, 0.02 + y * 0.29] : [z, 0.33 + y * 0.29]) : chart === 'top' ? [z * 0.72, 0.65 + x * 0.34] : chart === 'front' ? [0.74 + x * 0.25, 0.83 + y * 0.16] : [0.74 + (1 - x) * 0.25, 0.65 + y * 0.16]; } };
}
/** Painted faces that lie behind other painted faces of the same view. */
function behind(M, d, lays) {
  const N = 512, near = new Float32Array(N * N).fill(-Infinity), list = [], out = new Set(), depth = (c, p) => (c === 'left' ? p[0] : c === 'right' ? -p[0] : c === 'top' ? p[1] : c === 'front' ? p[2] : -p[2]);
  for (const f of M.f) { if (f.mat !== 'Paint' && f.mat !== 'Paint2') continue; const lay = layout(M, f, d), { chart, uv } = lay; lays.set(f, lay); const P = f.v.map((v) => M.p[v]), q = P.map((p) => { const [u, v] = uv(p); return [u * N, v * N, depth(chart, p)]; });
    for (let i = 1; i + 1 < q.length; i++) { const [a, b, c] = [q[0], q[i], q[i + 1]], A = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); if (Math.abs(A) < 1e-4) continue; list.push([f, (a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3]);
      for (let y = Math.max(0, Math.ceil(Math.min(a[1], b[1], c[1]) - 0.5)); y + 0.5 <= Math.max(a[1], b[1], c[1]) && y < N; y++) for (let x = Math.max(0, Math.ceil(Math.min(a[0], b[0], c[0]) - 0.5)); x + 0.5 <= Math.max(a[0], b[0], c[0]) && x < N; x++) { const s = ((b[0] - x - 0.5) * (c[1] - y - 0.5) - (b[1] - y - 0.5) * (c[0] - x - 0.5)) / A, t = ((c[0] - x - 0.5) * (a[1] - y - 0.5) - (c[1] - y - 0.5) * (a[0] - x - 0.5)) / A, k = 1 - s - t; if (s < 0 || t < 0 || k < 0) continue; const z = s * a[2] + t * b[2] + k * c[2], i2 = y * N + x; if (z > near[i2]) near[i2] = z; } } }
  for (const [f, u, v, z] of list) if (near[Math.floor(v) * N + Math.floor(u)] > z + 0.06) out.add(f); return out;
}

export function finish({ M, nodes, d, recipe, colors, hull, vehicle, odd, coupling, openEdges = 0, lift = 0 }) {
  const lays = new Map(), back = behind(M, d, lays), byPart = new Map(); for (const f of M.f) { const k = f.part ?? 'Body'; if (!byPart.has(k)) byPart.set(k, []); byPart.get(k).push(f); }
  const box = { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] }, out = []; let tris = 0;
  const holds = new Set(); for (const n of nodes.values()) if (byPart.has(n.name) || ((n.seat || n.cargo) && !recipe.lod)) for (let q = n; q; q = nodes.get(q.parent)) holds.add(q.name); // a node stays for its children's sake
  for (const n of nodes.values()) {
    const fs = byPart.get(n.name) ?? []; if (!holds.has(n.name) && n.name !== 'Body') continue;
    const prims = pack(M, fs, n.pivot, d, back, lays), t = Object.values(prims).reduce((a, q) => a + q.idx.length / 3, 0); tris += t;
    for (const f of fs) for (const v of f.v) { const p = M.p[v]; for (let a = 0; a < 3; a++) { if (p[a] < box.min[a]) box.min[a] = p[a]; if (p[a] > box.max[a]) box.max[a] = p[a]; } }
    out.push({ ...n, prims, tris: t });
  }
  const orphan = [...byPart.keys()].filter((k) => !nodes.has(k)); if (orphan.length) throw new Error('Faces without a node: ' + orphan);
  if (lift) { for (const n of out) n.pivot = [n.pivot[0], n.pivot[1] + lift, n.pivot[2]]; box.min[1] += lift; box.max[1] += lift; } // everything was built as if it stood on its own wheels: the pivots do the lifting
  const places = recipe.lod ? [] : seating(out, d, vehicle), spaces = recipe.lod ? [] : stowage(out); for (let i = out.length - 1; i >= 0; i--) if (out[i].seat || out[i].cargo) out.splice(i, 1); out.push(...places, ...spaces); // only up close, like the collision shape
  const joints = vehicle?.joints ?? out.filter((n) => n.joint).map((n) => n.name);
  const works = controls(out, places, vehicle, recipe.lod); for (const p of places) { const own = works.filter((c) => c.by?.includes(p.name)).map((c) => c.id); if (own.length) p.seat.controls = own; }
  return { design: d, vehicle, places, spaces, controls: works, joints: joints.length ? joints : undefined, recipe, odd, coupling, lift, colors, nodes: out, bounds: box, hull: hull?.() ?? boxHull(box), stats: { tris, nodes: out.length - places.length - spaces.length, openEdges } };
}

const boxHull = ({ min, max }) => { const pos = []; for (const y of [Math.max(0, min[1]), max[1]]) for (const [x, z] of [[min[0], max[2]], [max[0], max[2]], [max[0], min[2]], [min[0], min[2]]]) pos.push(x, y, z); return { pos: new Float32Array(pos), idx: new Uint16Array([0, 1, 5, 0, 5, 4, 1, 2, 6, 1, 6, 5, 2, 3, 7, 2, 7, 6, 3, 0, 4, 3, 4, 7, 0, 3, 2, 0, 2, 1, 4, 5, 6, 4, 6, 7]) }; };

/** Points already in a buffer, found by their numbers in steps of 0.0001. (As text this took half of the time a whole car takes.) */
class Known {
  first = new Map(); next = []; nums = [];
  /** The index of this point; `fresh` if it wasn't there yet. */
  id(q) {
    let h = 7; const r = this.r; for (let k = 0; k < 8; k++) { r[k] = Math.round(q[k] * 1e4); h = (Math.imul(h, 31) + r[k]) | 0; h ^= h >>> 15; }
    const head = this.first.get(h); for (let i = head; i !== undefined; i = this.next[i]) { let k = 0; while (k < 8 && this.nums[i * 8 + k] === r[k]) k++; if (k === 8) { this.fresh = false; return i; } }
    const i = this.next.push(head) - 1; this.first.set(h, i); for (let k = 0; k < 8; k++) this.nums.push(r[k]); this.fresh = true; return i;
  }
  r = [0, 0, 0, 0, 0, 0, 0, 0]; fresh = false;
}
/** Faces -> indexed buffers per material, with UVs on a flat car template: both flanks, top, nose and tail each get their own area. */
function pack(M, faces, pivot, d, back, lays) {
  const by = {};
  for (const f of faces) {
    if (len(M.areaNormal(f)) < 1e-9) continue; // squeezed flat by a slider
    const g = (by[f.mat] ??= { pos: [], nrm: [], uv: [], idx: [], known: new Known() }), lay = lays.get(f) ?? layout(M, f, d), fn = lay.fn, hidden = back.has(f), sure = (n) => (n && dot(n, n) > 0.25 ? n : fn);
    const ids = f.v.map((v, k) => {
      const p = M.p[v], n = sure(f.n?.[k]), uv = lay.uv(p, hidden);
      const q = [p[0] - pivot[0], p[1] - pivot[1], p[2] - pivot[2], ...n, uv[0], 1 - uv[1]], i = g.known.id(q);
      if (g.known.fresh) { g.pos.push(q[0], q[1], q[2]); g.nrm.push(...n); g.uv.push(q[6], q[7]); } return i;
    });
    // split quads along the shorter diagonal: rounder corners, no dents
    const P = f.v.map((v) => M.p[v]);
    if (ids.length === 4 && len(sub(P[1], P[3])) < len(sub(P[0], P[2])) - 1e-6) g.idx.push(ids[0], ids[1], ids[3], ids[1], ids[2], ids[3]);
    else for (let i = 1; i + 1 < ids.length; i++) g.idx.push(ids[0], ids[i], ids[i + 1]);
  }
  for (const g of Object.values(by)) { delete g.known; g.pos = new Float32Array(g.pos); g.nrm = new Float32Array(g.nrm); g.uv = new Float32Array(g.uv); g.idx = new Uint16Array(g.idx); }
  return by;
}
