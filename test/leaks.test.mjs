import test from 'node:test';
import { assert, buildCar, TYPES, types, eras, CONTROLS, rng, share } from './helpers.mjs';
import { triangles, heads, look, inside, pokes } from './leaks.mjs';

/** Worst share of the view that shows daylight or the back of a wall. 0.02% is a hairline; before the lining every car had 3 to 17%. */
const worst = (recipe) => { const c = buildCar(recipe), open = /open|targa/.test(c.design.top) ? (t, front) => t && !front : undefined, T = triangles(c); return Math.max(0, ...heads(c).filter(([, [x, y, z]]) => inside(c, [x, y, z]) && inside(c, [x, y + 0.05, z - 0.03])).map(([, eye]) => look(T, eye, 160, open).share * 100)); };
/** In an open car the sky is allowed. */

const whole = (type) => (TYPES[type].own?.shell ? { shell: 'complete' } : {}); // no glass, no leak to look for
test('no daylight in the cabin, whichever seat you look from', () => {
  for (const type of share(types)) for (const era of eras) { const p = worst({ type, era, set: whole(type) }); assert.ok(p < (TYPES[type].own?.top in { open: 1, targa: 1 } ? 0.1 : 0.02), `${type} ${era}: ${p.toFixed(3)}% of the view leaks`); }
});
test('nor with the sliders anywhere', () => {
  const r = rng(11), q = rng(12);
  for (let k = 0; k < 80; k++) {
    const set = {}; for (const [, key, , lo, hi] of CONTROLS) if (key !== 'draught' && key !== 'round' && r() < 0.35) set[key] = lo + (hi - lo) * r();
    if (q() < 0.35) set.round = 1.2 * q(); // drawn apart: a new slider must not change what the others were tested with
    delete set.condition; Object.assign(set, whole(types[k % types.length])); if (!share(Array(80).keys().toArray()).includes(k)) continue; // a wreck may have lost a window: that's not a leak
    const recipe = { type: types[k % types.length], era: eras[(k * 7) % eras.length], set }, p = worst(recipe); assert.ok(p < (TYPES[recipe.type].own?.top in { open: 1, targa: 1 } ? 0.2 : 0.1), `${p.toFixed(3)}% leaks: ${JSON.stringify(recipe)}`);
  }
});
test('nothing from the cabin sticks out through the paint', () => { // door gaps show slivers, so look sharply: a coarse picture makes them flicker
  for (const type of share(types)) for (const era of [TYPES[type].home ?? '90s']) { const c = buildCar({ type, era, set: whole(type) }); if (/open|targa/.test(c.design.top)) continue; const p = pokes(c, 220).share; assert.ok(p < 0.06, `${type} ${era}: ${p.toFixed(3)}%`); }
});
