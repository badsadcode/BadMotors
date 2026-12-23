/** Small pictures for the cards: one little renderer, simple versions of the vehicles, remembered for as long as the page is open. */
import { THREE, studio, materials, toScene } from './view.js'; import { buildCar } from './core/car.js';
let R, S, cam; const mats = {}, done = new Map();
export function thumb(recipe) {
  const key = JSON.stringify(recipe); if (done.has(key)) return done.get(key);
  if (!R) { R = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); R.setSize(260, 156, false); R.toneMapping = THREE.ACESFilmicToneMapping; S = new THREE.Scene(); S.environment = studio(R); const sun = new THREE.DirectionalLight('#fff6e8', 2); sun.position.set(4, 7, 3); S.add(sun); cam = new THREE.PerspectiveCamera(20, 260 / 156, 0.1, 200); }
  const car = buildCar({ ...recipe, lod: 1 }); materials(car, mats, 0.5); const s = toScene(car, mats); S.add(s.root);
  const { min, max } = car.bounds, foot = car.vehicle?.on === 'water' ? min[1] : Math.max(0, min[1]), arm = !!car.vehicle?.joints || (!car.vehicle && car.nodes.some((n) => n.name === 'Trailer')), zm = arm ? (min[2] + max[2]) / 2 : 0, top = arm ? max[1] : Math.min(max[1], car.design.height * 1.25 + (car.lift ?? 0)), L = Math.max(max[2] - min[2], (top - foot) * 2.1), mid = (foot + top) / 2, k = L * 2.45; cam.far = Math.max(200, k * 2); cam.near = k * 0.005; cam.updateProjectionMatrix(); cam.position.set(Math.sin(0.8) * k * 0.97, mid + k * 0.2, Math.cos(0.8) * k * 0.97 + zm); cam.lookAt(0, mid, zm);
  R.render(S, cam); const url = R.domElement.toDataURL('image/webp', 0.86); S.remove(s.root); s.root.traverse((o) => o.geometry?.dispose()); done.set(key, url); return url;
}
