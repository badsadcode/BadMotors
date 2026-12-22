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
    o.position.set(n.pivot[0] - pp[0], n.pivot[1] - pp[1], n.pivot[2] - pp[2]);
    for (const [m, q] of Object.entries(n.prims)) {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(q.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(q.nrm, 3)); g.setAttribute('uv', new THREE.BufferAttribute(q.uv, 2)); if (q.idx) g.setIndex(new THREE.BufferAttribute(q.idx, 1));
      const mesh = new THREE.Mesh(g, mats[m]); mesh.castShadow = m !== 'Glass'; mesh.receiveShadow = true; o.add(mesh);
    }
    parent.add(o);
  }
  return { root, by };
}

/** A stretch of track for the preview; never exported. */
export function track(car) {
  const g = new THREE.Group(), L = car.design.length + 3, w = car.design.shape === 'minecart' ? 0.62 : 1.5, mat = (color, roughness, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness }), box = (x, y, z, sx, sy, sz, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); };
  const steel = mat('#77706a', 0.45, 0.7), wood = mat('#4a3b2e', 0.95); for (const m of [1, -1]) { box((m * w) / 2, -0.025, 0, 0.07, 0.05, L, steel); box((m * w) / 2, -0.09, 0, 0.02, 0.12, L, steel); box((m * w) / 2, -0.16, 0, 0.14, 0.025, L, steel); }
  for (let z = -L / 2 + 0.3; z < L / 2; z += 0.6) box(0, -0.24, z, w * 1.7, 0.14, 0.25, wood); return g;
}
