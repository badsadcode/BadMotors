import test from 'node:test';
import { assert, buildCar, types, eras, CONTROLS, rng } from './helpers.mjs';
import { triangles, heads, look, inside } from './leaks.mjs';

/** Worst share of the view that shows daylight or the back of a wall. 0.02% is a hairline; before the lining every car had 3 to 17%. */
const worst = (recipe) => { const c = buildCar(recipe), T = triangles(c); return Math.max(0, ...heads(c).filter(([, eye]) => inside(c, eye)).map(([, eye]) => look(T, eye, 160).share * 100)); };

test('no daylight in the cabin, whichever seat you look from', () => {
  for (const type of types) for (const era of eras) { const p = worst({ type, era }); assert.ok(p < 0.02, `${type} ${era}: ${p.toFixed(3)}% of the view leaks`); }
});
test('nor with the sliders anywhere', () => {
  const r = rng(11);
  for (let k = 0; k < 80; k++) {
    const set = {}; for (const [, key, , lo, hi] of CONTROLS) if (r() < 0.35) set[key] = lo + (hi - lo) * r();
    const recipe = { type: types[k % types.length], era: eras[(k * 7) % eras.length], set }, p = worst(recipe); assert.ok(p < 0.1, `${p.toFixed(3)}% leaks: ${JSON.stringify(recipe)}`);
  }
});
