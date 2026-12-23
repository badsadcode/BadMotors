/**
 * Many vehicles in one go. The page and the command line (tools/batch.mjs) both use this.
 * plan() -> list of jobs, make() -> files of one job, partsList() -> the table that goes with them, zip() -> one archive.
 */
import { buildCar } from './car.js'; import { toGLB, vehicleData } from './glb.js'; import { deflate, crc } from './png.js'; import { legible } from './lettering.js'; import { isArt } from './art.js';
import { TYPES, ERAS, PURPOSES, CONTROLS, OPTIONS } from './presets.js';

/** Accept only what we know, so a pasted recipe can't break anything. */
export function clean(r) {
  if (!r || typeof r !== 'object' || !Object.hasOwn(TYPES, r.type) || !Object.hasOwn(ERAS, r.era)) throw new Error('That is not a BadMotors recipe: it needs a known type and era.');
  const o = { type: r.type, era: r.era, purpose: Object.hasOwn(PURPOSES, r.purpose ?? '') ? r.purpose : 'civilian', seed: Math.max(0, Math.floor(+r.seed || 0)), set: {} };
  if (/^#[0-9a-f]{6}$/i.test(r.paint)) o.paint = r.paint; for (const [k, n] of [['text', 18], ['number', 6]]) if (typeof r[k] === 'string' && legible(r[k], n)) o[k] = legible(r[k], n); if (/^#[0-9a-f]{6}$/i.test(r.ink)) o.ink = r.ink; if (isArt(r.art)) o.art = r.art;
  for (const [, k] of CONTROLS) if (Number.isFinite(r.set?.[k])) o.set[k] = r.set[k];
  for (const k in OPTIONS) if (Object.hasOwn(OPTIONS[k], r.set?.[k] ?? '')) o.set[k] = r.set[k];
  return o;
}

/** Recipes × seeds × detail levels, each with a name of its own. No seeds given: every recipe keeps its own. */
export function plan(recipes, { seeds, lods = [0] } = {}) {
  const used = new Set(), jobs = [];
  for (const r of recipes) for (const seed of seeds ?? [r.seed ?? 0]) {
    const base = [r.type, r.era, ...(r.purpose && r.purpose !== 'civilian' && !TYPES[r.type].build ? [r.purpose] : []), seed].join('_'); let name = base; for (let n = 2; used.has(name); n++) name = `${base}_v${n}`; used.add(name);
    jobs.push({ name, recipe: { ...r, seed }, lods });
  }
  return jobs;
}

const mm = (x) => +x.toFixed(3);
/** One vehicle: its GLB files and one entry for the parts list. */
export function make({ name, recipe, lods }) {
  const files = [], out = { name, label: TYPES[recipe.type].label, recipe, vehicle: null, lods: [] };
  for (const lod of lods) {
    const car = buildCar({ ...recipe, lod }), data = toGLB(car, name), file = `${name}/${name}_lod${lod}.glb`; files.push({ name: file, data }); out.vehicle ??= vehicleData(car);
    out.lods.push({ lod, file, bytes: data.length, triangles: car.stats.tris, parts: car.nodes.map((n) => {
      const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity]; for (const g of Object.values(n.prims)) g.pos.forEach((v, i) => { const k = i % 3; if (v < min[k]) min[k] = v; if (v > max[k]) max[k] = v; });
      const move = n.hinge ? { opens: 'hinge', axis: n.hinge.axis, max: n.hinge.max } : n.slide ? { opens: 'slide', axis: n.slide.axis, max: n.slide.max } : n.joint ? { opens: n.joint.slide ? 'slide' : 'joint', axis: n.joint.axis, min: n.joint.min, max: n.joint.max } : n.aim ? { opens: `aims at ${n.aim}` } : n.hang ? { opens: 'hangs' } : n.stretch ? { opens: `reaches to ${n.stretch}` } : n.bend ? { opens: 'bend', axis: n.bend.axis, max: +(n.bend.max * n.bend.share).toFixed(4) } : n.wheel || n.spin ? { opens: 'spin', axis: n.spin?.axis ?? [1, 0, 0] } : {};
      return { name: n.name, parent: n.parent ?? '', kind: n.part ?? (n.light ? 'light' : ''), ...move, origin: n.pivot.map(mm), size: n.tris ? max.map((v, k) => mm(v - min[k])) : [0, 0, 0], triangles: n.tris, materials: Object.keys(n.prims) };
    }) });
  }
  return { files, entry: out };
}

const cell = (v) => { const s = String(v ?? ''); return /[",\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s; }, bytes = (s) => new TextEncoder().encode(s);
/** The same facts twice: parts.csv for a spreadsheet, batch.json for a game's importer (recipes included, so it can be run again). */
export function partsList(entries) {
  const rows = [['vehicle', 'lod', 'part', 'parent', 'kind', 'opens', 'axis', 'max', 'origin_x', 'origin_y', 'origin_z', 'size_x', 'size_y', 'size_z', 'triangles', 'materials', 'min']];
  for (const e of entries) for (const l of e.lods) for (const p of l.parts) rows.push([e.name, l.lod, p.name, p.parent, p.kind, p.opens, p.axis?.map(mm).join(' '), p.max, ...p.origin, ...p.size, p.triangles, p.materials.join(' '), p.min]);
  return [{ name: 'parts.csv', data: bytes(rows.map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n') }, { name: 'batch.json', data: bytes(JSON.stringify({ generator: 'BadMotors', units: 'metres, +Y up, nose +Z', vehicles: entries }, null, 1)) }];
}

/** Packs one file for a ZIP; keep the results and hand them to zip(). */
export function squeeze({ name, data }) { const z = deflate(data).slice(2, -4), small = z.length < data.length; return { name, sum: crc(data), size: data.length, method: small ? 8 : 0, data: small ? z : data }; }
export function zip(packed) {
  const parts = [], dir = []; let at = 0; const put = (list, sig, f, more) => { const n = bytes(f.name), head = [[sig, 4], ...(more ? [[20, 2]] : []), [20, 2], [0x800, 2], [f.method, 2], [0, 2], [0x21, 2], [f.sum, 4], [f.data.length, 4], [f.size, 4], [n.length, 2], [0, 2], ...(more ?? [])], b = new Uint8Array(head.reduce((s, [, w]) => s + w, 0) + n.length), v = new DataView(b.buffer); let p = 0; for (const [x, w] of head) { w === 4 ? v.setUint32(p, x, true) : v.setUint16(p, x, true); p += w; } b.set(n, p); list.push(b); return b.length; };
  let size = 0; for (const f of packed) { size += put(dir, 0x02014b50, f, [[0, 2], [0, 2], [0, 2], [0, 4], [at, 4]]); at += put(parts, 0x04034b50, f); parts.push(f.data); at += f.data.length; }
  const end = new DataView(new ArrayBuffer(22)); [[0, 0x06054b50, 4], [8, packed.length, 2], [10, packed.length, 2], [12, size, 4], [16, at, 4]].forEach(([p, x, w]) => (w === 4 ? end.setUint32(p, x, true) : end.setUint16(p, x, true)));
  return [...parts, ...dir, new Uint8Array(end.buffer)]; // chunks: a Blob or a file stream can take them as they are
}
