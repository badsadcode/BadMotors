import assert from 'node:assert/strict';
import { buildCar, lodOf } from '../core/car.js'; import { buildSkin } from '../core/body.js'; import { toGLB } from '../core/glb.js'; import { TYPES, ERAS, PURPOSES, CONTROLS, rng } from '../core/presets.js';
export const types = Object.keys(TYPES).filter((t) => !TYPES[t].build), others = Object.keys(TYPES).filter((t) => TYPES[t].build), eras = Object.keys(ERAS);
export const finite = (c) => c.nodes.every((n) => Object.values(n.prims).every((q) => q.pos.every(Number.isFinite) && q.nrm.every(Number.isFinite) && q.uv.every(Number.isFinite)));
export const sound = (c, id) => { assert.equal(c.stats.openEdges, 0, id + ': the skin has a hole'); assert.ok(finite(c), id + ': NaN'); };
export { assert, buildCar, toGLB, TYPES, ERAS, PURPOSES, CONTROLS, rng };

/** PART=2/3 runs the second third of a long list, so slow tests can share out over processes. */
export const share = (list) => { const [k, n] = (process.env.PART ?? '1/1').split('/').map(Number); return list.filter((_, i) => i % n === k - 1); };

/** Flank triangles that face into the car: the skin folded over itself. Returns their total area in cm2. A fold leaves no hole, so `sound` can't see it. */
export const folds = (recipe) => {
  const c = buildCar(recipe), S = buildSkin(c.design, lodOf(c.design, recipe.lod ?? 0)); let area = 0;
  for (let k = S.idx.noseEnd; k < S.idx.tailEnd; k++) for (let r = 0; r < 6; r++) {
    const q = [S.band[k][r], S.band[k + 1][r], S.band[k + 1][r + 1], S.band[k][r + 1]];
    for (const t of [[0, 1, 2], [0, 2, 3]]) { const [a, b, e] = t.map((i) => q[i]), n = (b[2] - a[2]) * (e[1] - a[1]) - (e[2] - a[2]) * (b[1] - a[1]); if (n > 0) area += n * 5000; }
  }
  return area;
};
