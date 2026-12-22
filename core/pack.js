/** The last step for everything we build: faces sorted into nodes, then into buffers per material. */
import { dot, sub, len } from './mesh.js';

export function finish({ M, nodes, d, recipe, colors, hull, vehicle, openEdges = 0 }) {
  const byPart = new Map(); for (const f of M.f) { const k = f.part ?? 'Body'; if (!byPart.has(k)) byPart.set(k, []); byPart.get(k).push(f); }
  const box = { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] }, out = []; let tris = 0;
  const holds = new Set(); for (const n of nodes.values()) if (byPart.has(n.name)) for (let q = n; q; q = nodes.get(q.parent)) holds.add(q.name); // a node stays for its children's sake
  for (const n of nodes.values()) {
    const fs = byPart.get(n.name) ?? []; if (!holds.has(n.name) && n.name !== 'Body') continue;
    const prims = pack(M, fs, n.pivot, d), t = Object.values(prims).reduce((a, q) => a + q.idx.length / 3, 0); tris += t;
    for (const f of fs) for (const v of f.v) for (let a = 0; a < 3; a++) { box.min[a] = Math.min(box.min[a], M.p[v][a]); box.max[a] = Math.max(box.max[a], M.p[v][a]); }
    out.push({ ...n, prims, tris: t });
  }
  const orphan = [...byPart.keys()].filter((k) => !nodes.has(k)); if (orphan.length) throw new Error('Faces without a node: ' + orphan);
  return { design: d, vehicle, recipe, colors, nodes: out, bounds: box, hull: hull?.() ?? boxHull(box), stats: { tris, nodes: out.length, openEdges } };
}

const boxHull = ({ min, max }) => { const pos = []; for (const y of [Math.max(0, min[1]), max[1]]) for (const [x, z] of [[min[0], max[2]], [max[0], max[2]], [max[0], min[2]], [min[0], min[2]]]) pos.push(x, y, z); return { pos: new Float32Array(pos), idx: new Uint16Array([0, 1, 5, 0, 5, 4, 1, 2, 6, 1, 6, 5, 2, 3, 7, 2, 7, 6, 3, 0, 4, 3, 4, 7, 0, 3, 2, 0, 2, 1, 4, 5, 6, 4, 6, 7]) }; };

/** Faces -> indexed buffers per material, with UVs on a flat car template: both flanks, top, nose and tail each get their own area. */
function pack(M, faces, pivot, d) {
  const by = {};
  const L = d.length + 0.3, W = d.width + 0.3, H = d.height + 0.1;
  for (const f of faces) {
    if (len(M.areaNormal(f)) < 1e-9) continue; // squeezed flat by a slider
    const g = (by[f.mat] ??= { pos: [], nrm: [], uv: [], idx: [], seen: new Map() }), fn = M.flat(f), sure = (n) => (n && dot(n, n) > 0.25 ? n : fn);
    const ids = f.v.map((v, k) => {
      const p = M.p[v], n = sure(f.n?.[k]), chart = f.tag.chart && f.tag.chart !== 'under' && f.tag.chart !== 'other' ? f.tag.chart : Math.abs(fn[0]) > 0.7 ? 'side' : Math.abs(fn[1]) > 0.6 ? 'top' : fn[2] > 0 ? 'front' : 'rear';
      const z = p[2] / L + 0.5, y = p[1] / H, x = p[0] / W + 0.5, left = f.tag.side ? f.tag.side > 0 : fn[0] > 0;
      const uv = chart === 'side' ? (left ? [z, 0.02 + y * 0.29] : [1 - z, 0.33 + y * 0.29]) : chart === 'top' ? [z * 0.72, 0.65 + x * 0.34] : chart === 'front' ? [0.74 + x * 0.25, 0.83 + y * 0.16] : [0.74 + (1 - x) * 0.25, 0.65 + y * 0.16];
      const q = [p[0] - pivot[0], p[1] - pivot[1], p[2] - pivot[2], ...n, uv[0], 1 - uv[1]], key = q.map((c) => c.toFixed(4)).join();
      let i = g.seen.get(key); if (i === undefined) { i = g.pos.length / 3; g.seen.set(key, i); g.pos.push(q[0], q[1], q[2]); g.nrm.push(...n); g.uv.push(q[6], q[7]); } return i;
    });
    // split quads along the shorter diagonal: rounder corners, no dents
    const P = f.v.map((v) => M.p[v]);
    if (ids.length === 4 && len(sub(P[1], P[3])) < len(sub(P[0], P[2])) - 1e-6) g.idx.push(ids[0], ids[1], ids[3], ids[1], ids[2], ids[3]);
    else for (let i = 1; i + 1 < ids.length; i++) g.idx.push(ids[0], ids[i], ids[i + 1]);
  }
  for (const g of Object.values(by)) { delete g.seen; g.pos = new Float32Array(g.pos); g.nrm = new Float32Array(g.nrm); g.uv = new Float32Array(g.uv); g.idx = new Uint16Array(g.idx); }
  return by;
}
