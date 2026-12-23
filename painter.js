/** Paints next door: a worker that turns a recipe into textures, so the window stays free while rust is being worked out. It also draws and reads the templates people paint on. */
import { buildCar } from './core/car.js'; import { coats } from './core/skin.js'; import { template, fromPicture, gallery } from './core/art.js';
const JOBS = { template: ({ recipe }) => template(buildCar(recipe)), picture: ({ recipe, bytes }) => { const r = fromPicture(bytes, buildCar(recipe).design); gallery.files.set(r.id, r.data); return r; } };
onmessage = ({ data: q }) => {
  if (q.job) { try { postMessage({ job: q.job, id: q.id, result: JOBS[q.job](q) }); } catch (e) { postMessage({ job: q.job, id: q.id, error: e.message }); } return; }
  if (q.art) gallery.files.set(q.recipe.art, q.art); let paint = null; try { paint = coats(buildCar(q.recipe), q.scale); } catch (e) { console.error(e); } postMessage({ id: q.id, paint }, Object.values(paint ?? {}).flatMap((t) => [t.rgb.buffer, t.orm.buffer]));
};
