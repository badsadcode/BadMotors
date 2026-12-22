import test from 'node:test';
import { assert, folds, types, eras } from './helpers.mjs';

test('the flanks never fold over themselves', () => {
  for (const type of types) for (const era of eras) for (const lod of [0, 1, 2]) {
    const cm2 = folds({ type, era, lod });
    assert.ok(cm2 < 0.1, `${type} ${era} LOD${lod}: ${cm2.toFixed(1)} cm2 folded`);
  }
});
