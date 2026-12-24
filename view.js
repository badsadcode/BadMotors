/** Shared three.js stage: studio lighting, materials, and turning a built car into scene nodes. */
import * as THREE from 'three';
export { THREE };

import { MATS, worn } from './core/materials.js'; import { coats } from './core/skin.js';

export function studio(renderer, night = false) {
  const s = new THREE.Scene(); s.background = new THREE.Color(night ? '#1a1c1e' : '#8f979c');
  const panel = (w, h, x, y, z, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(i, i, i), side: 2 })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  panel(14, 3.2, 0, 9, 3, 7); panel(3, 9, 11, 4, 2, 2.6); panel(3, 9, -11, 4, 2, 2.6); panel(9, 2.4, 0, 4, 12, 2.2); panel(9, 2, 0, 4, -12, 1.6);
  const g = new THREE.Mesh(new THREE.CircleGeometry(40, 32), new THREE.MeshBasicMaterial({ color: '#3c3e40' })); g.rotation.x = -Math.PI / 2; g.position.y = -1.2; s.add(g);
  const pm = new THREE.PMREMGenerator(renderer), t = pm.fromScene(s, 0.01).texture; pm.dispose(); return t;
}

/** Dresses the materials for a car. `paint` is what `coats` made of it, or 'keep' for the textures already there: good enough while a shape changes. */
export function materials(car, cache = {}, scale = 1, paint = coats(car, scale)) {
  const keep = paint === 'keep', tex = (t, data, space) => { const q = new THREE.DataTexture(data, t.w, t.h); q.colorSpace = space; q.magFilter = THREE.LinearFilter; q.minFilter = THREE.LinearMipmapLinearFilter; q.generateMipmaps = true; q.anisotropy = 8; q.needsUpdate = true; return q; };
  for (const k in MATS) {
    const c = (cache[k] ??= new THREE.MeshPhysicalMaterial({ ...MATS[k], side: THREE.FrontSide })), m = worn(car, k), t = keep ? null : paint?.[k], had = [!!c.map, !!c.clearcoatMap].join(), on = keep ? !!c.map : !!t;
    Object.assign(c, { roughness: on ? 1 : m.roughness, metalness: on ? 1 : m.metalness, clearcoat: m.clearcoat ?? 0 }); c.color.set(on ? '#ffffff' : m.color); if (m.transparent) c.opacity = m.opacity; if (m.emissive) c.emissive.set(m.emissive);
    if (keep) continue;
    c.map?.dispose(); c.roughnessMap?.dispose(); c.map = c.roughnessMap = c.metalnessMap = c.clearcoatMap = null;
    if (t) { c.map = tex(t, t.rgb, THREE.SRGBColorSpace); c.roughnessMap = c.metalnessMap = tex(t, t.orm, THREE.NoColorSpace); if (m.clearcoat) c.clearcoatMap = c.roughnessMap; }
    if (had !== [!!c.map, !!c.clearcoatMap].join()) c.needsUpdate = true; // another shader, not just other numbers
  }
  return cache;
}

/** car.nodes: [{name, parent, pivot, prims:{mat:{pos,nrm}}}] -> Object3D tree, keyed by name */
export function toScene(car, mats) {
  const root = new THREE.Group(), by = {};
  for (const n of car.nodes) {
    const o = new THREE.Group(); o.name = n.name; o.userData = n; by[n.name] = o;
    const parent = by[n.parent] ?? root, pp = car.nodes.find((q) => q.name === n.parent)?.pivot ?? [0, 0, 0];
    if (n.seat) o.rotation.y = n.seat.turn; o.position.set(n.pivot[0] - pp[0], n.pivot[1] - pp[1], n.pivot[2] - pp[2]);
    for (const [m, q] of Object.entries(n.prims)) {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(q.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(q.nrm, 3)); g.setAttribute('uv', new THREE.BufferAttribute(q.uv, 2)); if (q.idx) g.setIndex(new THREE.BufferAttribute(q.idx, 1));
      const mesh = new THREE.Mesh(g, mats[m]); mesh.castShadow = m !== 'Glass'; mesh.receiveShadow = true; o.add(mesh);
    }
    parent.add(o);
  }
  return { root, by };
}

const skins = {}, ROLE = { driver: '#e8622c', copilot: '#e0a02c', passenger: '#3f8fd0', crew: '#4aa36a' }, HOLD = '#c23b4e'; // whoever works a gun or a crane
/** Plain figures in every place and a disc where each steps out: orange drives, blue rides along. Only for the preview. */
export function people(car, by) {
  const V = (y, z, x = 0) => new THREE.Vector3(x, y, z), up = V(1, 0), made = [], limb = (g, a, b, r, m) => { const l = a.distanceTo(b), o = new THREE.Mesh(new THREE.CapsuleGeometry(r, l, 3, 8), m); o.position.copy(a).lerp(b, 0.5); o.quaternion.setFromUnitVectors(up, b.clone().sub(a).normalize()); g.add(o); };
  const dot = (g, r, p, m) => { const o = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 8), m); o.position.copy(p); g.add(o); }, seen = new Set();
  for (const n of car.places ?? []) {
    const c = ROLE[n.seat.role] ?? HOLD, m = (skins[c] ??= new THREE.MeshStandardMaterial({ color: c, roughness: 0.7 })), g = new THREE.Group(), { pose, exit } = n.seat; made.push(g); by[n.name].add(g);
    if (pose === 'stand') { for (const x of [0.09, -0.09]) limb(g, V(0.08, 0, x), V(0.86, 0, x), 0.075, m); limb(g, V(1.0, 0), V(1.36, 0), 0.15, m); dot(g, 0.115, V(1.66, 0.01), m); }
    else if (pose === 'lie') { for (const x of [0.09, -0.09]) limb(g, V(0.1, -0.05, x), V(0.1, -0.78, x), 0.07, m); limb(g, V(0.14, 0.1), V(0.14, 0.45), 0.14, m); dot(g, 0.11, V(0.14, 0.74), m); }
    else { const w = pose === 'ride' ? 0.17 : 0.09; for (const x of [w, -w]) { limb(g, V(0.09, 0, x * 0.6), V(pose === 'ride' ? -0.02 : 0.1, 0.42, x), 0.07, m); limb(g, V(pose === 'ride' ? -0.02 : 0.08, 0.42, x), V(-0.3, pose === 'ride' ? 0.2 : 0.46, x), 0.055, m); } limb(g, V(0.14, -0.03), V(0.42, -0.1), 0.135, m); dot(g, 0.105, V(0.68, -0.1), m); }
    const key = exit.join(); if (seen.has(key) || pose === 'stand' && exit.every((v, a) => Math.abs(v - n.pivot[a]) < 0.01)) continue; seen.add(key); const o = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.02, 24), m); o.position.set(exit[0], exit[1] + 0.015, exit[2]); by.Body.parent.add(o); made.push(o);
  }
  for (const g of made) g.traverse((o) => { o.castShadow = true; o.raycast = () => {}; }); return made; // a click goes through them
}

const KIND = { trunk: '#e0a02c', bed: '#3f8fd0', hold: '#4aa36a', deck: '#8a6fd0', tank: '#c23b4e', container: '#e8622c' };
/** A see-through box in every cargo space, as big as the space. Only for the preview. */
export function boxes(car, by) {
  for (const n of car.spaces ?? []) {
    const c = KIND[n.cargo.kind], g = new THREE.BoxGeometry(...n.cargo.size), o = new THREE.Mesh(g, (skins[c + '~'] ??= new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.32, depthWrite: false }))), e = new THREE.LineSegments(new THREE.EdgesGeometry(g), (skins[c + '-'] ??= new THREE.LineBasicMaterial({ color: c, depthTest: false })));
    for (const q of [o, e]) { q.position.y = n.cargo.size[1] / 2; q.raycast = () => {}; q.renderOrder = 5; by[n.name].add(q); }
  }
}

/** The sea round a boat, for the preview: clear enough to see her keel. Never exported. */
export function sea(r, thick = 0.8) {
  const n = 128, px = new Uint8Array(n * n * 4), h = (x, y) => { let v = 0; for (const [a, b, s, p] of [[1, 2, 1, 0], [-2, 1, 0.8, 1.7], [3, 1, 0.5, 4.1], [1, -4, 0.4, 2.2], [5, 3, 0.25, 0.6], [-4, 6, 0.2, 3.3]]) v += s * Math.sin(((a * x + b * y) / n) * Math.PI * 2 + p); return v; }; // waves that repeat without a seam
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = (y * n + x) * 4; px[i] = 128 + (h(x - 1, y) - h(x + 1, y)) * 210; px[i + 1] = 128 + (h(x, y - 1) - h(x, y + 1)) * 210; px[i + 2] = 255; px[i + 3] = 255; }
  const t = new THREE.DataTexture(px, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.setScalar(r / 3 / Math.max(1, r / 400)); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  const o = new THREE.Mesh(new THREE.CircleGeometry(r, 64), new THREE.MeshStandardMaterial({ color: '#2c5560', roughness: 0.22, metalness: 0.1, transparent: true, opacity: thick, normalMap: t, normalScale: new THREE.Vector2(0.35, 0.35), depthWrite: false })); o.rotation.x = -Math.PI / 2; o.receiveShadow = true; return o;
}

/** A stretch of track for the preview; never exported. */
export function track(car) {
  const g = new THREE.Group(), L = car.design.length + 3, w = car.design.shape === 'minecart' ? 0.62 : 1.5, mat = (color, roughness, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness }), box = (x, y, z, sx, sy, sz, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); };
  const steel = mat('#77706a', 0.45, 0.7), wood = mat('#4a3b2e', 0.95); for (const m of [1, -1]) { box((m * w) / 2, -0.025, 0, 0.07, 0.05, L, steel); box((m * w) / 2, -0.09, 0, 0.02, 0.12, L, steel); box((m * w) / 2, -0.16, 0, 0.14, 0.025, L, steel); }
  for (let z = -L / 2 + 0.3; z < L / 2; z += 0.6) box(0, -0.24, z, w * 1.7, 0.14, 0.25, wood); return g;
}
