import test from 'node:test';
import { assert, folds, types, eras } from './helpers.mjs';
import { buildSkin } from '../core/body.js'; import { design, TYPES } from '../core/presets.js';

test('the flanks never fold over themselves', () => {
  for (const type of types) for (const era of eras) for (const lod of [0, 1, 2]) {
    const cm2 = folds({ type, era, lod });
    assert.ok(cm2 < 0.1, `${type} ${era} LOD${lod}: ${cm2.toFixed(1)} cm2 folded`);
  }
});
test('no corner stands out like a horn from the side behind it', () => {
  for (const type of types) for (const era of eras) {
    const d = design({ type, era }); if (TYPES[type].build || d.fender) continue;
    const { band, idx } = buildSkin(d, { arch: 10, corner: 2, wheel: 18, detail: 2, open: true });
    for (const [end, step] of [[idx.noseEnd, 1], [idx.tailEnd, -1]]) for (const r of [5, 6]) for (const c of [end, end - step]) { const out = band[c][r][0] - band[end + step][r][0]; assert.ok(out < 0.004, `${type} ${era}: ${(out * 100).toFixed(1)} cm`); }
  }
});
