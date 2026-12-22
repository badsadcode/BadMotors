import assert from 'node:assert/strict';
import { buildCar } from '../core/car.js'; import { toGLB } from '../core/glb.js'; import { TYPES, ERAS, PURPOSES, CONTROLS, rng } from '../core/presets.js';
export const types = Object.keys(TYPES), eras = Object.keys(ERAS);
export const finite = (c) => c.nodes.every((n) => Object.values(n.prims).every((q) => q.pos.every(Number.isFinite) && q.nrm.every(Number.isFinite) && q.uv.every(Number.isFinite)));
export const sound = (c, id) => { assert.equal(c.stats.openEdges, 0, id + ': the skin has a hole'); assert.ok(finite(c), id + ': NaN'); };
export { assert, buildCar, toGLB, TYPES, ERAS, PURPOSES, CONTROLS, rng };
