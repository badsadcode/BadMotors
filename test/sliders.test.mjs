import test from 'node:test';
import { assert, buildCar, toGLB, types, eras, sound, PURPOSES, CONTROLS, rng } from './helpers.mjs';

test('sliders can go anywhere without tearing the body', () => {
  const r = rng(5);
  for (let k = 0; k < 400; k++) {
    const set = {}; for (const [, key, , lo, hi] of CONTROLS) if (r() < 0.35) set[key] = lo + (hi - lo) * (r() < 0.3 ? Math.round(r()) : r());
    const recipe = { type: types[k % types.length], era: eras[(k * 7) % eras.length], seed: k, set }; sound(buildCar(recipe), JSON.stringify(recipe));
  }
});
