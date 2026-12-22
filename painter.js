/** Paints next door: a worker that turns a recipe into textures, so the window stays free while rust is being worked out. */
import { buildCar } from './core/car.js'; import { coats } from './core/skin.js';
onmessage = ({ data: { id, recipe, scale } }) => { let paint = null; try { paint = coats(buildCar(recipe), scale); } catch (e) { console.error(e); } postMessage({ id, paint }, Object.values(paint ?? {}).flatMap((t) => [t.rgb.buffer, t.orm.buffer])); };
