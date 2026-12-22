import validator from 'gltf-validator';
import test from 'node:test';
import { assert, buildCar, toGLB, types, eras, sound, PURPOSES, CONTROLS, rng, share } from './helpers.mjs';

test('Khronos validator finds no errors or warnings', async () => {
  for (const type of share(types)) for (const [i, purpose] of Object.keys(PURPOSES).entries()) {
    const rep = await validator.validateBytes(toGLB(buildCar({ type, era: eras[i % eras.length], purpose })));
    assert.equal(rep.issues.numErrors + rep.issues.numWarnings, 0, `${type} ${purpose}: ` + JSON.stringify(rep.issues.messages.slice(0, 3)));
  }
});
