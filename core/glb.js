/**
 * Car -> binary glTF 2.0. No dependencies. Metres, +Y up, nose +Z, origin on the ground in the middle.
 * Everything a game needs to drive it sits in node extras (`extras.noor`) and in asset.extras.vehicle.
 */
import { worn } from './materials.js'; import { skin } from './skin.js'; import { png } from './png.js'; import { clips } from './controls.js';
const linear = (hex) => [1, 3, 5].map((i) => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return +(c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4).toFixed(5); });

export function vehicleData(car) {
  const seats = { ...(car.places?.length && { seats: car.places.length }), ...(car.spaces?.length && { spaces: car.spaces.length }), ...(car.controls?.length && { controls: car.controls }) }; if (car.vehicle) return { v: 1, class: car.design.type, ...car.vehicle, ...seats, size: [car.design.width, car.design.height, car.design.length].map((x) => +x.toFixed(3)), note: 'mass is an estimate from size; tune per game' };
  const d = car.design, volume = d.length * d.width * d.height, mass = Math.round((volume * 108 + 60) * ({ van: 0.82, pickup: 0.95, suv: 1.08, offroader: 1.12 }[d.kind] ?? 1) * (d.axles > 1 ? 0.95 : 1) / 10) * 10;
  const all = ['suv', 'offroader'].includes(d.kind) || d.axles > 1, driven = d.drive ?? (all ? 'all' : (/90|2000|modern/.test(d.era) ? !['pickup', 'offroader'].includes(d.kind) : ['hatchback', 'city'].includes(d.kind)) ? 'front' : 'rear'), front = driven === 'front';
  const zF = d.length / 2 - d.frontOverhang, up = car.lift ?? 0, wide = Math.max(d.width, ...car.nodes.filter((n) => n.wheel).map((n) => Math.abs(n.pivot[0]) * 2 + n.wheel.width));
  return { v: 1, class: d.type, era: d.era, purpose: d.purpose, mass, center_of_mass: [0, +(d.clearance + up * 0.8 + d.height * 0.2).toFixed(3), +(zF - d.wheelbase * (d.engineAt === 'rear' ? 0.58 : front ? 0.42 : 0.47)).toFixed(3)], drive: driven, ...(car.joints && { joints: car.joints }), ...(car.coupling && { coupling: car.coupling }), ...seats, wheelbase: +d.wheelbase.toFixed(3), size: [up ? wide : d.width, d.height + up, d.length].map((x) => +x.toFixed(3)), note: 'mass and centre of mass are estimates from size; tune per game' };
}

export function toGLB(car, name = `${car.design.type}_${car.design.era}_${car.recipe.seed ?? 0}`) {
  const bins = [], views = [], accessors = [], materials = [], textures = [], images = [], paint = skin(car) ?? {}, matId = {}, meshes = [], nodes = []; let at = 0;
  const view = (arr, target) => { const b = new Uint8Array(arr.buffer, arr.byteOffset, arr.byteLength); views.push({ buffer: 0, byteOffset: at, byteLength: b.length, target }); bins.push(b); at += b.length; const pad = (4 - (at % 4)) % 4; if (pad) { bins.push(new Uint8Array(pad)); at += pad; } return views.length - 1; };
  const acc = (arr, type, target, componentType, bounds) => { const n = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[type], a = { bufferView: view(arr, target), componentType, count: arr.length / n, type };
    if (bounds) { a.min = Array(n).fill(Infinity); a.max = Array(n).fill(-Infinity); arr.forEach((x, i) => { a.min[i % n] = Math.min(a.min[i % n], x); a.max[i % n] = Math.max(a.max[i % n], x); }); } return accessors.push(a) - 1; };
  const material = (k) => (matId[k] ??= (() => {
    const m = worn(car, k), tex = paint[k], c = tex ? [1, 1, 1] : linear(m.color), out = { name: k, pbrMetallicRoughness: { baseColorFactor: [...c, m.opacity ?? 1], metallicFactor: m.metalness, roughnessFactor: m.roughness } };
    if (m.transparent) out.alphaMode = 'BLEND';
    if (m.emissive) out.extras = { noor: { emissive_on: linear(m.emissive) } };
    if (m.clearcoat) out.extensions = { KHR_materials_clearcoat: { clearcoatFactor: 1, clearcoatRoughnessFactor: m.clearcoatRoughness } };
    if (tex) { // colour, and one more for clear coat (red), roughness (green) and metal (blue)
      const image = (rgb, label) => { const i = images.push({ name: `${k}_${label}`, mimeType: 'image/png', bufferView: view(png(tex.w, tex.h, rgb)) }) - 1; return { index: textures.push({ source: i, sampler: 0 }) - 1 }; }, orm = image(tex.orm, 'coat_rough_metal'), pbr = out.pbrMetallicRoughness;
      pbr.baseColorTexture = image(tex.rgb, 'colour'); pbr.metallicRoughnessTexture = orm; pbr.metallicFactor = pbr.roughnessFactor = 1; if (m.clearcoat) out.extensions.KHR_materials_clearcoat.clearcoatTexture = orm;
    }
    return materials.push(out) - 1;
  })());
  const index = {}, pivots = {};
  for (const n of car.nodes) {
    const o = { name: n.name }, pp = pivots[n.parent] ?? [0, 0, 0], t = n.pivot.map((x, a) => x - pp[a]); pivots[n.name] = n.pivot;
    if (t.some((x) => Math.abs(x) > 1e-9)) o.translation = t;
    if (n.seat?.turn) o.rotation = [0, +Math.sin(n.seat.turn / 2).toFixed(6), 0, +Math.cos(n.seat.turn / 2).toFixed(6)];
    const prims = Object.entries(n.prims).map(([k, q]) => ({ attributes: { POSITION: acc(q.pos, 'VEC3', 34962, 5126, true), NORMAL: acc(q.nrm, 'VEC3', 34962, 5126), TEXCOORD_0: acc(q.uv, 'VEC2', 34962, 5126) }, indices: acc(q.idx, 'SCALAR', 34963, 5123), material: material(k) }));
    if (prims.length) o.mesh = meshes.push({ name: n.name, primitives: prims }) - 1;
    const x = { ...(n.part && { part: n.part }), ...(n.hinge && { marker: 'door', opens: 'hinge', axis: n.hinge.axis, max: n.hinge.max }), ...(n.slide && { marker: 'door', opens: 'slide', axis: n.slide.axis, max: n.slide.max }), ...(n.spin && { marker: 'spin', axis: n.spin.axis }), ...(n.joint && { marker: 'joint', ...(n.joint.slide && { slide: true }), axis: n.joint.axis, min: n.joint.min, max: n.joint.max }), ...(n.aim && { marker: 'aim', at: n.aim }), ...(n.hang && { marker: 'hang' }), ...(n.stretch && { marker: 'stretch', at: n.stretch }), ...(n.track && { track: n.track }), ...(n.bend && { marker: 'bend', ...n.bend }), ...(n.wheel && { marker: 'vehicle.wheel', id: n.name.toLowerCase().replace('wheel', 'w'), ...n.wheel }), ...(n.couple && { marker: 'coupling', couples: n.couple }), ...(n.light && { part: 'light', role: n.light }), ...(n.seat && { marker: 'seat', role: n.seat.role, pose: n.seat.pose, ...(n.seat.door && { door: n.seat.door }), exit: n.seat.exit, ...(n.seat.controls && { controls: n.seat.controls }) }), ...(n.cargo && { marker: 'cargo', ...n.cargo }) };
    if (Object.keys(x).length) o.extras = { noor: x };
    index[n.name] = nodes.push(o) - 1;
    if (n.parent) (nodes[index[n.parent]].children ??= []).push(index[n.name]);
  }
  if ((car.recipe.lod ?? 0) === 0) { // Godot reads the -convcolonly suffix as a physics shape
    const h = car.hull, m = meshes.push({ name: 'Collision', primitives: [{ attributes: { POSITION: acc(h.pos, 'VEC3', 34962, 5126, true) }, indices: acc(h.idx, 'SCALAR', 34963, 5123) }] }) - 1;
    nodes[index.Body].children.push(nodes.push({ name: 'Body-convcolonly', mesh: m, extras: { noor: { collision: 'convex' } } }) - 1);
  }
  const animations = clips(car).map(({ name, loop, times, tracks }) => { const input = acc(times, 'SCALAR', undefined, 5126, true), samplers = [], channels = []; for (const [node, t] of Object.entries(tracks)) for (const [path, v] of Object.entries(t)) channels.push({ sampler: samplers.push({ input, output: acc(v, path === 'rotation' ? 'VEC4' : 'VEC3', undefined, 5126) }) - 1, target: { node: index[node], path } }); return { name, samplers, channels, extras: { noor: { loop } } }; });
  const root = nodes.push({ name, children: [index.Body] }) - 1;
  const json = { asset: { version: '2.0', generator: 'BadMotors 0.1', extras: { vehicle: vehicleData(car), recipe: car.recipe } }, extensionsUsed: ['KHR_materials_clearcoat'], scene: 0, scenes: [{ nodes: [root] }], nodes, meshes, materials, ...(animations.length && { animations }), ...(images.length && { textures, images, samplers: [{ magFilter: 9729, minFilter: 9987, wrapS: 33071, wrapT: 33071 }] }), accessors, bufferViews: views, buffers: [{ byteLength: at }] };
  let text = new TextEncoder().encode(JSON.stringify(json)); const pad = (4 - (text.length % 4)) % 4, total = 12 + 8 + text.length + pad + 8 + at;
  const out = new Uint8Array(total), dv = new DataView(out.buffer);
  [0x46546c67, 2, total, text.length + pad, 0x4e4f534a].forEach((v, i) => dv.setUint32(i * 4, v, true)); out.set(text, 20); out.fill(32, 20 + text.length, 20 + text.length + pad);
  let p = 20 + text.length + pad; dv.setUint32(p, at, true); dv.setUint32(p + 4, 0x004e4942, true); p += 8; for (const b of bins) { out.set(b, p); p += b.length; } return out;
}
