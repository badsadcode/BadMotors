/** The workshop: a recipe goes in, a car comes out. All state is the recipe; everything on screen is derived from it. */
import { THREE, studio, materials, toScene, people, boxes, track, sea } from './view.js'; import { thumb } from './thumbs.js';
import { buildCar } from './core/car.js'; import { coats, painted } from './core/skin.js'; import { toGLB } from './core/glb.js'; // the desktop app adds window.badmotors (app/preload.cjs): a real garage folder, a real export folder
import { moved } from './core/controls.js'; import { pose as poseArm, cycle, depth } from './core/joints.js'; import { clean, plan, make, partsList, squeeze, zip } from './core/batch.js'; import { legible } from './core/lettering.js'; import { template, fromPicture, paintable, gallery } from './core/art.js'; import { TYPES, ERAS, PURPOSES, PAINTS, CONTROLS, OPTIONS, limits } from './core/presets.js'; import { ZONES, keysOf, offers, zoneOf } from './zones.js';
const $ = (id) => document.getElementById(id), copy = (x) => JSON.parse(JSON.stringify(x));
const KEY = 'badmotors.recipe'; const START = { type: 'sedan', era: '70s', purpose: 'civilian', seed: 0, set: {} };

let recipe = START; try { recipe = clean(JSON.parse(localStorage.getItem(KEY))); } catch { /* first visit */ }
const host = window.badmotors ?? null;
const recall = (k) => { try { return localStorage.getItem(`${KEY}.${k}`); } catch { return null; } }, keep = (k, v) => { try { localStorage.setItem(`${KEY}.${k}`, v); } catch { /* private window */ } };
let live = null, tries = 0; const hung = new Set(), kept = new Set(), lost = new Set(); // your own picture: the file being watched, what is stored, what must stay stored, what couldn't be found
let held = {}, turned = {}, spun = 0; // the levers: where each stands, how far what spins has turned
let zone = 'whole', past = [], future = [], car, scene3, rails, open = 0, openTo = 0, bend = 0, bendTo = 0, work = 0, workTo = 0, beat = 0, ticked = 0, show = { open: false, bend: false, work: false, people: false, cargo: false, levers: false, wire: false, parts: false, lights: false, turn: false };

// ---- stage ----------------------------------------------------------------------------------------------------
const canvas = $('view'), fingers = new Map(), R = new THREE.WebGLRenderer({ canvas, antialias: true });
R.shadowMap.enabled = true; R.shadowMap.autoUpdate = false; /* only when something moved: see pose() and setting() */ R.shadowMap.type = THREE.PCFSoftShadowMap; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 0.95; R.setPixelRatio(Math.min(devicePixelRatio, 2));
const S = new THREE.Scene(); S.background = new THREE.Color('#aeb2b0'); S.fog = new THREE.Fog('#aeb2b0', 14, 34); S.environment = studio(R);
const sun = new THREE.DirectionalLight('#fff6e8', 2); sun.position.set(4, 7, 3); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.015; S.add(sun);
const ground = new THREE.Mesh(new THREE.CircleGeometry(40, 48), new THREE.MeshStandardMaterial({ color: '#868b88', roughness: 1 })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; S.add(ground);
const cam = new THREE.PerspectiveCamera(28, 1, 0.1, 80), orbit = { yaw: 0.7, pitch: 0.24, dist: 8.2 }, mats = {};
const VIEWS = { Front: [0.7, 0.24], Side: [Math.PI / 2, 0.06], Rear: [2.45, 0.28], 'Head on': [0, 0.08], Tail: [Math.PI, 0.08], Top: [Math.PI / 2, 1.5] };
const pulls = (c) => c?.nodes.some((n) => n.name === 'Barge' || (!c.vehicle && n.name === 'Trailer')), long = (c) => (pulls(c) ? c.bounds.max[2] - c.bounds.min[2] : c.design.length);
const tall = (c) => (c.joints || pulls(c) ? c.bounds.max[1] : c.design.height + (c.lift ?? 0)), middle = (c) => (c?.joints || pulls(c) ? (c.bounds.min[2] + c.bounds.max[2]) / 2 : 0); // a machine turns about its tracks, not about its middle
const size = (c, { design: d, vehicle } = c) => { const s = Math.max(long(c), tall(c) * 1.7, d.width * 1.4) / 5.3; return vehicle ? s * 1.05 : Math.max(1, s); }; // how much bigger than a car, for camera, sun and fog
const still = matchMedia('(prefers-reduced-motion:reduce)'); let goal = null; /** Where the camera is heading, the short way round. */
const flyTo = (yaw, pitch, dist = orbit.dist) => { const turn = Math.PI * 2; goal = { yaw: yaw + Math.round((orbit.yaw - yaw) / turn) * turn, pitch, dist }; if (still.matches) { Object.assign(orbit, goal); goal = null; } draw(); };
let queued = false; const draw = () => { if (!queued) { queued = true; requestAnimationFrame(frame); } };
function frame() {
  queued = false; if (show.turn && !fingers.size) { orbit.yaw += 0.006; draw(); }
  if (goal) { let left = 0; for (const k in goal) { const d = goal[k] - orbit[k]; orbit[k] += d * 0.16; left += Math.abs(d); } if (left < 0.01) goal = null; draw(); }
  if (open !== openTo) { open = still.matches || Math.abs(openTo - open) < 0.02 ? openTo : open + (openTo - open) * 0.16; pose(); draw(); }
  if (work !== workTo || workTo) { // digging: one beat a second or so, and back to rest when it stops
    const t = performance.now(), dt = Math.min(0.05, (t - ticked) / 1000); ticked = t; if (still.matches) { work = workTo; beat = car.vehicle?.dive ? 8 : car.vehicle?.on === 'water' ? 6 : 5; } else { work = Math.abs(workTo - work) < 0.01 ? workTo : work + (workTo - work) * 0.08; if (workTo) beat += dt * 0.9; }
    pose(); if (!still.matches || work !== workTo) draw();
  }
  if (show.levers && car.controls.some((c) => c.kind === 'spin' && held[c.id])) { const t = performance.now(), dt = Math.min(0.05, (t - spun) / 1000); spun = t; for (const c of car.controls) if (c.kind === 'spin') turned[c.id] = (turned[c.id] ?? 0) + (held[c.id] ?? 0) * dt * 6; pose(); draw(); }
  if (bend !== bendTo) { bend = still.matches || Math.abs(bendTo - bend) < 0.01 ? bendTo : bend + (bendTo - bend) * 0.1; pose(); draw(); }
  const h = car ? tall(car) * 0.45 : 0.6, c = Math.cos(orbit.pitch), k = orbit.dist * Math.max(1.1, 1.7 / cam.aspect) * (car ? size(car) : 1);
  cam.position.set(Math.sin(orbit.yaw) * c * k, h + Math.sin(orbit.pitch) * k, Math.cos(orbit.yaw) * c * k + middle(car)); cam.position.y = Math.max(0.12 + (car?.vehicle?.on === 'water' ? 0.3 : ground.position.y), cam.position.y); cam.lookAt(0, h, middle(car)); R.render(S, cam);
}
function pose() {
  if (!scene3) return; if (car.vehicle?.on === 'water') { const q = work * Math.min(1, 6 / long(car)); scene3.root.rotation.set(Math.sin(beat * 1.3) * 0.03 * q, 0, Math.sin(beat * 0.9 + 1) * 0.055 * q - (car.vehicle.heel ?? 0) * work * (0.8 + 0.2 * Math.sin(beat * 0.7))); scene3.root.position.y = Math.sin(beat * 1.1) * 0.05 * work; if (car.vehicle.dive) { const q = depth(beat); scene3.root.rotation.x += q.tip * 0.35 * work; scene3.root.rotation.z *= 1 - q.down; scene3.root.position.y -= q.down * car.vehicle.dive * work; } }
  if (car.vehicle?.on === 'cushion' || car.vehicle?.float) { const q = work * Math.min(1, 6 / long(car)); scene3.root.position.y = ((car.vehicle.float ?? 0.03) + 0.02 * Math.sin(beat * 2.1)) * work; scene3.root.rotation.set(Math.sin(beat * 1.7) * 0.012 * q, 0, Math.sin(beat * 1.1) * 0.018 * q); } // what hovers lifts off and wobbles
  R.shadowMap.needsUpdate = true; const a = new THREE.Vector3(), arm = show.levers ? poseArm(car, Object.assign({}, ...car.controls.map((c) => moved(c, (c.kind === 'spin' ? turned : held)[c.id] ?? 0)))) : car.joints && poseArm(car, cycle(car, beat, work)), more = (a = 0, b = 0) => (Math.abs(a) > Math.abs(b) ? a : b);
  for (const n of car.nodes) {
    const o = scene3.by[n.name], pp = car.nodes.find((q) => q.name === n.parent)?.pivot ?? [0, 0, 0];
    const q = arm?.[n.name]; if (q?.turn !== undefined) o.quaternion.setFromAxisAngle(a.set(...q.axis), q.turn); if (q?.stretch) o.scale.y = q.stretch;
    if (n.bend) o.quaternion.setFromAxisAngle(a.set(...n.bend.axis), n.bend.max * n.bend.share * bend);
    if (n.hinge) o.quaternion.setFromAxisAngle(a.set(...n.hinge.axis), more(n.hinge.max * open, q?.turn));
    o.position.set(n.pivot[0] - pp[0], n.pivot[1] - pp[1], n.pivot[2] - pp[2]); if (q?.move && !n.slide) o.position.addScaledVector(a.set(...q.axis), q.move); if (n.slide) o.position.addScaledVector(a.set(...n.slide.axis), more(n.slide.max * open, q?.move));
    if (show.parts && n.parent === 'Body' && !n.seat && !n.cargo) { // exploded: push each part away from the middle of the car
      const g = o.userData.mid ??= new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3()); const s = n.name.startsWith('Kit') ? [0, 0.5, 0] : /Engine|Battery|Hood|Seat|Steering|Windshield|Trunk|RearW/.test(n.name) ? [g.x * 0.3, /Hood|Trunk|Wind|RearW/.test(n.name) ? 0.55 : 0.95, g.z * 0.3] : [Math.sign(g.x) * (Math.abs(g.x) > 0.3 ? 0.55 : 0), 0, /Bumper|light|Grille|Spare/.test(n.name) ? Math.sign(g.z) * 0.55 : 0];
      o.position.x += s[0]; o.position.y += s[1]; o.position.z += s[2];
    }
  }
}
new ResizeObserver(() => { const b = $('stage').getBoundingClientRect(); R.setSize(b.width, b.height, false); cam.aspect = b.width / b.height; cam.updateProjectionMatrix(); draw(); }).observe($('stage'));
let pinch = 0, tap = null, looking = null;
/** What lies under the pointer, as a zone of the settings. */
const ray = new THREE.Raycaster(), under = ({ clientX, clientY }) => {
  if (!scene3) return null; const b = canvas.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2(((clientX - b.left) / b.width) * 2 - 1, 1 - ((clientY - b.top) / b.height) * 2), cam);
  const hit = ray.intersectObject(scene3.root, true).find((h) => h.object.isMesh), half = car.design.length / 2, [z0, z1] = pulls(car) ? [-half, half] : [car.bounds.min[2], car.bounds.max[2]]; return hit ? zoneOf(hit.object.parent.name, { along: (hit.point.z - z0) / (z1 - z0), y: hit.point.y - (car.lift ?? 0) }, car.design) : null;
};
/** The name of a part beside the mouse, looked up once per frame at most. */
const label = (e) => { if (!looking) requestAnimationFrame(() => { const at = looking; looking = null; if (!at || fingers.size) return; const z = under(at), b = canvas.getBoundingClientRect(); $('tag').hidden = !z; canvas.classList.toggle('over', !!z); if (z) { $('tag').textContent = ZONES[z].label; $('tag').style.translate = `${Math.min(at.clientX - b.left + 14, b.width - 90)}px ${at.clientY - b.top + 14}px`; } }); looking = e; };
canvas.onpointerdown = (e) => { canvas.setPointerCapture(e.pointerId); fingers.set(e.pointerId, [e.clientX, e.clientY]); pinch = 0; goal = null; $('tag').hidden = true; tap = fingers.size === 1 && e.button === 0 ? [e.clientX, e.clientY] : null; };
canvas.onpointerup = (e) => { fingers.delete(e.pointerId); pinch = 0; const z = tap && under(e); tap = null; if (z) { enter(z); $('hint').hidden = true; keep('clicked', 1); } };
canvas.onpointercancel = (e) => { fingers.delete(e.pointerId); pinch = 0; tap = null; }; canvas.onpointerleave = () => { looking = null; $('tag').hidden = true; };
canvas.onpointermove = (e) => {
  const p = fingers.get(e.pointerId); if (!p) { if (e.pointerType === 'mouse') label(e); return; }
  if (tap) { if (Math.hypot(e.clientX - tap[0], e.clientY - tap[1]) < 5) return; tap = null; } // a click may tremble a little
  if (fingers.size === 1) { orbit.yaw -= (e.clientX - p[0]) * 0.007; orbit.pitch = Math.max(-0.1, Math.min(1.5, orbit.pitch + (e.clientY - p[1]) * 0.006)); }
  fingers.set(e.pointerId, [e.clientX, e.clientY]);
  if (fingers.size === 2) { const [a, b] = [...fingers.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) zoom(pinch / d); pinch = d; } draw();
};
const zoom = (f) => { goal = null; orbit.dist = Math.max(2.5, Math.min(18, orbit.dist * f)); draw(); };
canvas.addEventListener('wheel', (e) => { e.preventDefault(); zoom(Math.exp(e.deltaY * 0.001)); }, { passive: false });

// ---- build ----------------------------------------------------------------------------------------------------
/**
 * Textures come from painter.js, a worker, and the vehicle wears its old ones until they arrive. Only the latest wish counts.
 * Without a worker (some places forbid them) the page paints by itself, as slowly as that goes.
 */
let painter = null, dressed = null, wish = null, painting = false, order = 0, valid = 0; const waiting = new Map(), told = new Set(); /* pictures the worker has */ // orders before `valid` were for another vehicle
try {
  const inline = $('painter')?.textContent; painter = inline ? new Worker(URL.createObjectURL(new Blob([inline], { type: 'text/javascript' }))) : new Worker(new URL('./painter.js', import.meta.url), { type: 'module' });
  painter.onmessage = ({ data: { id, paint, job, result, error } }) => { if (job) { const w = waiting.get(id); waiting.delete(id); error ? w?.no(new Error(error)) : w?.ok(result); return; } painting = false; $('stage').dataset.painter = 'worker'; if (id >= valid) dress(paint); if (wish) send(); };
  painter.onerror = (e) => { e.preventDefault(); painter = null; painting = false; wish = null; for (const w of waiting.values()) w.no(new Error('The painter stopped. Try again.')); waiting.clear(); if (car) dress(coats(car)); };
} catch { painter = null; }
const dress = (paint) => { materials(car, mats, 1, paint); dressed = recipe.type; draw(); }, send = () => { const id = wish.recipe.art; painting = true; painter.postMessage(id && !told.has(id) && gallery.files.has(id) ? { ...wish, art: gallery.files.get(id) } : wish); if (gallery.files.has(id)) told.add(id); wish = null; };
/** A longer job for the worker: 'template' or 'picture'. */
const ask = (job, q) => (painter ? new Promise((ok, no) => { const id = `${job}${++order}`; waiting.set(id, { ok, no }); painter.postMessage({ ...q, job, id }); }) : new Promise((r) => setTimeout(r, 30)).then(() => (job === 'template' ? template(buildCar(q.recipe)) : fromPicture(q.bytes, buildCar(q.recipe).design))));
/** `scale` 0 leaves the paint alone for now. */
function repaint(scale) {
  if (!painted(car)) { valid = order + 1; wish = null; dress(null); return; }
  if (dressed !== recipe.type) { valid = order + 1; dress(coats(car, 0.25)); } else materials(car, mats, 1, 'keep'); // never another vehicle's markings
  if (!scale) return; if (!painter) { dress(coats(car, scale)); return; }
  wish = { id: ++order, recipe: { ...recipe, lod: +$('lod').value }, scale }; if (!painting) send();
}
function build(paint = 1) {
  try { car = buildCar({ ...recipe, lod: +$('lod').value }); } catch (e) { console.error(e); say('This combination could not be built: ' + e.message); return; }
  if (recipe.art && !gallery.files.has(recipe.art)) fetchArt(recipe.art);
  if (scene3) { S.remove(scene3.root); scene3.root.traverse((o) => { o.geometry?.dispose(); if (o.isLineSegments) o.material.dispose(); }); }
  repaint(paint); lights(); scene3 = toScene(car, mats); S.add(scene3.root); if (show.wire) wires(); if (show.people) people(car, scene3.by); if (show.cargo) boxes(car, scene3.by); pose(); setting();
  const d = car.design; $('name').textContent = `${TYPES[recipe.type].label}${TYPES[recipe.type].build ? '' : ', ' + ERAS[recipe.era].label}`; $('stats').textContent = `${car.stats.tris.toLocaleString('en')} triangles, ${car.stats.nodes} parts, ${long(car).toFixed(2)} × ${d.width.toFixed(2)} × ${tall(car).toFixed(2)} m`; draw();
}
function setting() { // light, fog and ground follow the size; rail vehicles get a bit of track
  R.shadowMap.needsUpdate = true;
  if (rails) { S.remove(rails); rails.traverse((o) => { o.geometry?.dispose(); o.material?.normalMap?.dispose(); o.material?.dispose(); }); rails = null; } const s = Math.max(0.35, size(car)), e = 4 * s, far = Math.max(1, s), rail = car.vehicle?.on === 'rail';
  const wet = car.vehicle?.on === 'water'; if (rail) S.add(rails = track(car)); if (wet) S.add(rails = sea(40 * far, car.vehicle.dive ? 0.6 : 0.8)); backdrop(); ground.position.y = rail ? -0.3 : wet ? car.bounds.min[1] * 1.5 - 0.3 - (car.vehicle.dive ?? 0) : 0; ground.scale.setScalar(far); S.fog.near = 14 * far; S.fog.far = 34 * far; cam.near = Math.min(0.1, 0.08 * s) * Math.max(1, s / 6); cam.far = 80 * far; cam.updateProjectionMatrix();
  sun.position.set(4, 7, 3).multiplyScalar(far); Object.assign(sun.shadow.camera, { left: -e, right: e, top: e, bottom: -e, far: 30 * far }); sun.shadow.camera.updateProjectionMatrix();
}
const BACK = { workshop: ['#aeb2b0', '#868b88', '#fff6e8', 2, 1], desert: ['#d9b98c', '#b98a58', '#ffe2b0', 2.6, 0.85], night: ['#1b2229', '#2b3238', '#a9c0e6', 1.5, 0.6] };
let scenery = recall('backdrop'); if (!Object.hasOwn(BACK, scenery ?? '')) scenery = 'auto';
function backdrop() { const id = scenery !== 'auto' ? scenery : TYPES[recipe.type].group === 'Wasteland' || (recipe.purpose === 'wasteland' && !TYPES[recipe.type].build) ? 'desert' : 'workshop', [sky, floor, light, power, env] = BACK[id]; S.background.set(sky); S.fog.color.set(sky); ground.material.color.set(floor); sun.color.set(light); sun.intensity = power; S.environmentIntensity = env; $('stage').dataset.tone = id; }
const lights = () => { for (const k of ['LightHead', 'LightTail', 'LightIndicator', 'LightBeacon', 'LightGreen']) mats[k].emissiveIntensity = show.lights ? (k === 'LightHead' ? 2.4 : 1.6) : 0.12; mats.LightGlow.emissiveIntensity = show.lights ? 1.8 : 0.9; };
const wires = () => scene3.root.traverse((o) => { if (o.isMesh && !o.userData.w) { o.userData.w = 1; o.add(new THREE.LineSegments(new THREE.WireframeGeometry(o.geometry), new THREE.LineBasicMaterial({ color: '#000', transparent: true, opacity: 0.4 }))); } });
let timer, next = 0; const SURFACE = new Set(['condition', 'dirt', 'paint', 'ink', 'text', 'number', 'art']);
/** While a hand is on a slider: one build per frame at most. Paint is only redone, roughly, when paint is what changes; the full thing follows when the hand rests. */
const later = (tag) => { next ||= requestAnimationFrame(() => { next = 0; build(SURFACE.has(tag) ? 0.375 : 0); }); clearTimeout(timer); timer = setTimeout(build, 260); }, calm = () => { cancelAnimationFrame(next); next = 0; clearTimeout(timer); };
let hush; /** A line at the bottom, with one thing to do about it if there is one. */
const say = (t, label, act) => { $('msg').textContent = t; $('act').hidden = !label; $('act').textContent = label ?? ''; $('act').onclick = () => { $('toast').classList.remove('on'); act?.(); }; $('toast').classList.toggle('on', !!t); clearTimeout(hush); hush = setTimeout(() => $('toast').classList.remove('on'), label ? 9000 : 5000); };
let noted; const note = () => { clearTimeout(noted); try { localStorage.setItem(KEY, JSON.stringify(recipe)); } catch { /* private window */ } hang(recipe.art).then(() => host?.current(recipe)); }, store = (soon) => { if (!soon) note(); else { clearTimeout(noted); noted = setTimeout(note, 250); } }; // not on every step of a slider: the app writes a file
/** Every change goes through here. While a slider is dragged, only its first step lands in the undo list. */
const settle = () => { group = null; calm(); note(); build(); sync(); }; // the hand is off the slider
let group = null; function change(fn, tag = null) { if (!tag || tag !== group) { past.push(copy(recipe)); if (past.length > 200) past.shift(); future = []; } group = tag; recipe = copy(recipe); fn(recipe); store(tag); if (tag) { later(tag); sync(tag); } else { calm(); build(); sync(); } }
const step = (from, to) => { if (!from.length) return; to.push(copy(recipe)); recipe = from.pop(); group = null; store(); build(); sync(); };

// ---- controls -------------------------------------------------------------------------------------------------
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; }, press = (b, on) => { b.setAttribute('aria-pressed', !!on); return b; };
/** Arrow keys move along a row or column of tabs, past the hidden ones. */
const arrows = (tabs) => tabs.forEach((t) => { t.onkeydown = (e) => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key], on = tabs.filter((x) => !x.hidden); if (d) { e.preventDefault(); const n = on[(on.indexOf(t) + d + on.length) % on.length]; n.click(); n.focus(); } }; });
const SHELVES = ['t-types', 't-garage'].map(($id) => $($id)), left = (id) => { for (const t of SHELVES) { const on = t.id === id; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; $(t.getAttribute('aria-controls')).hidden = !on; } $('groups').hidden = $('find').hidden = id !== 't-types'; if ($('browse').classList.contains('folded')) fold(false); };
function fold(on) { $('browse').classList.toggle('folded', on); $('fold').textContent = on ? 'Show' : 'Hide'; $('fold').setAttribute('aria-label', on ? 'Show the shelf' : 'Hide the shelf'); $('fold').setAttribute('aria-expanded', !on); keep('folded', on ? 1 : 0); }
arrows(SHELVES); for (const t of SHELVES) t.onclick = () => left(t.id); $('fold').onclick = () => fold(!$('browse').classList.contains('folded')); { const was = recall('folded') === '1'; left('t-types'); fold(was); }
for (const id of ['picks', 'parked', 'groups']) $(id).addEventListener('wheel', (e) => { const x = $(id).scrollLeft; if (!e.deltaX) $(id).scrollLeft += e.deltaY; if ($(id).scrollLeft !== x) e.preventDefault(); }, { passive: false });

// Pictures on the cards are drawn when they come into view, one at a time, and only when nothing else is going on.
const queue = [], idle = window.requestIdleCallback ?? ((f) => setTimeout(f, 60)); let drawing = false;
const pump = () => { if (fingers.size || group) { setTimeout(pump, 300); return; } const [img, r] = queue.shift() ?? []; if (!img) { drawing = false; return; } if (img.isConnected) try { img.src = thumb(r); } catch (e) { console.warn(e); } idle(pump, { timeout: 1500 }); }; // not while a hand is on something
const seen = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { seen.unobserve(e.target); queue.push([e.target, e.target.recipe]); } if (queue.length && !drawing) { drawing = true; idle(pump, { timeout: 1500 }); } }, { rootMargin: '120px' });
const card = (name, r, onclick) => { const img = el('img', { alt: '', recipe: r }), b = el('button', { className: 'card', onclick }, img, el('span', { textContent: name })); seen.observe(img); return b; };

const cards = [], chips = []; let shelf = null, stocked = null;
const put = (o, r) => { live = null; for (const k in o) delete o[k]; Object.assign(o, copy(r)); }, homely = (k) => ({ type: k, era: TYPES[k].home ?? '80s', purpose: 'civilian', seed: 0, set: {} });
for (const [id, t] of Object.entries(TYPES)) { const b = card(t.label, homely(id), () => change((r) => { r.type = id; if (t.home) r.era = t.home; r.set = {}; delete r.paint; delete r.art; })); cards.push([b, id, `${t.label} ${t.group} ${id}`.toLowerCase()]); $('picks').append(b); }
const groupChips = ['All', ...new Set(['Wasteland', ...Object.values(TYPES).map((t) => t.group)])].map((g) => { const b = el('button', { textContent: g, onclick: () => { shelf = g; $('find').value = ''; stock(); $('picks').scrollLeft = 0; } }); $('groups').append(b); return [b, g]; });
/** One group on the shelf, or whatever the search finds in all of them. */
function stock() { const q = $('find').value.trim().toLowerCase(), words = q.split(/\s+/); let n = 0; for (const [b, id, about] of cards) { b.hidden = q ? !words.every((w) => about.includes(w)) : shelf !== 'All' && TYPES[id].group !== shelf; n += !b.hidden; } for (const [b, g] of groupChips) press(b, !q && g === shelf); $('nothing').hidden = n > 0; }
/** The shelf follows the vehicle, however it got on screen. */
function follow() { if (stocked === recipe.type) return; stocked = recipe.type; if (shelf !== 'All') shelf = TYPES[recipe.type].group; stock(); const b = cards.find((c) => c[1] === recipe.type)[0], s = $('picks'); if (b.offsetLeft < s.scrollLeft || b.offsetLeft + b.offsetWidth > s.scrollLeft + s.clientWidth) s.scrollLeft = b.offsetLeft - 14; const g = groupChips.find((c) => c[1] === shelf)[0]; $('groups').scrollLeft = g.offsetLeft - 60; }
$('find').oninput = stock;
$('find').onkeydown = (e) => { if (e.key === 'Enter') cards.find(([b]) => !b.hidden)?.[0].click(); if (e.key === 'Escape') { $('find').value = ''; $('find').oninput(); $('find').blur(); } };
const picker = (title, table, key, into, id) => { const box = el('div', { className: 'set' }); for (const [v, t] of Object.entries(table)) { const b = el('button', { textContent: t.label, onclick: () => change((r) => { r[key] = v; if (key === 'era') { r.set = {}; delete r.paint; } }) }); chips.push([b, key, v]); box.append(b); } $(into).append(el('fieldset', { id }, el('legend', { textContent: title }), box)); };
picker('Era', ERAS, 'era', 'eras', 'p-Era'); picker('Job', PURPOSES, 'purpose', 'jobs', 'p-Job');
const BARE = { tyres: 'road', shell: 'complete', armour: 'none', ram: 'none', spikes: 'none', blower: 'none', pipes: 'none', aerials: 'none', lift: 0, oversize: 1 };
$('weld').onclick = () => change((r) => { r.purpose = 'wasteland'; for (const k in BARE) delete r.set[k]; if (!r.set.topper || r.set.topper === 'none') delete r.set.topper; });
$('unweld').onclick = () => change((r) => { if (r.purpose === 'wasteland') r.purpose = 'civilian'; Object.assign(r.set, BARE); const d = TYPES[r.type]; if (d.aged) Object.assign(r.set, { condition: 100, dirt: 0 }); if (/harpoon|loot/.test(d.own?.topper ?? '') || /harpoon|loot/.test(r.set.topper ?? '')) r.set.topper = 'none'; });

/** A slider with its number. The `.on` class marks what was changed by hand. */
const rows = [], selects = [], UNIT = { condition: ' (%)', dirt: ' (%)', windows: '', oversize: '', archSquare: '' };
function slider(k) {
  const [group, , name, lo, hi, st] = CONTROLS.find((c) => c[1] === k), unit = UNIT[k] ?? ' (m)';
  const set = (v) => { if (Number.isFinite(v)) change((r) => { r.set[k] = v; }, k); }, back = () => k in recipe.set && change((r) => { delete r.set[k]; });
  const range = el('input', { type: 'range', min: lo, max: hi, step: st, id: 's-' + k, oninput: () => set(+range.value), onchange: settle }), num = el('input', { type: 'number', step: st, min: lo, max: hi, id: 'n-' + k, onchange: () => { set(Math.min(+range.max, Math.max(+range.min, parseFloat(num.value)))); settle(); } }); num.setAttribute('aria-label', name + unit);
  const undo = el('button', { className: 'back', textContent: 'Reset', onclick: back }); undo.setAttribute('aria-label', 'Reset ' + name);
  const row = el('div', { className: 's' }, el('label', { htmlFor: 's-' + k, textContent: name + unit, title: 'Double-click to reset', ondblclick: back }), undo, num, range); rows.push([k, row, range, num, `${name} ${group}`.toLowerCase()]); return row;
}
function option(k, name) { const s = el('select', { id: 'o-' + k, onchange: () => change((r) => { r.set[k] = s.value; }) }, ...Object.entries(OPTIONS[k]).map(([value, textContent]) => el('option', { value, textContent }))), row = el('label', { className: 'o' }, name, s); selects.push([k, row, s, `${name} ${Object.values(OPTIONS[k]).join(' ')}`.toLowerCase()]); return row; }

// One panel per zone, made once; what is on show follows the vehicle and the search.
const panels = {};
for (const [id, z] of Object.entries(ZONES)) {
  const count = el('b'), tab = el('button', { id: 't-' + id, onclick: () => enter(id, true) }, z.label, count), reset = el('button', { onclick: () => change((r) => { for (const k of keysOf(id)) delete r.set[k]; }) });
  const picks = el('div', { className: 'part' }, ...(id === 'paint' ? [el('h3', { textContent: 'Scheme' })] : []), ...Object.entries(z.options).map(([k, name]) => option(k, name))), shape = el('div', { className: 'part' }, el('h3', { textContent: z.title ?? '' }), ...z.main.map(slider)), more = el('details', { className: 'part' }, el('summary', { textContent: 'Fine tuning' }), ...z.more.map(slider));
  const extra = $('x-' + id), box = el('div', { id: 'zone-' + id, className: 'zone' }, el('h2', {}, z.label, reset), ...(extra ? [extra] : []), ...(id === 'paint' ? [shape, picks] : [picks, shape]), more); extra?.classList.add('extra');
  for (const [a, v] of Object.entries({ role: 'tab', 'aria-controls': box.id })) tab.setAttribute(a, v); box.setAttribute('role', 'tabpanel'); box.setAttribute('aria-labelledby', tab.id);
  $('zones').append(tab); $('sheet').insertBefore(box, $('noslider')); panels[id] = { tab, count, reset, box, more, parts: [picks, shape, more] };
}
arrows(Object.values(panels).map((p) => p.tab)); $('zone-whole').append(el('button', { id: 'reset', textContent: 'Reset all sliders and parts', onclick: () => change((r) => { r.set = {}; }) }));
/** Opens one zone, or 'out' for the export settings. `fly` turns the camera that way too. */
function enter(id, fly = false) { if (id !== 'out') zone = id; $('out').hidden = id !== 'out'; $('seek').value = ''; $('only').checked = false; sift(); $('sheet').scrollTop = 0; if (fly) flyTo(...ZONES[id].view); }
let asked = false; /** Shows the open zone, or everything that matches the search box. */
function sift() {
  const q = $('seek').value.trim().toLowerCase(), only = $('only').checked, asking = !!q || only, d = car?.design ?? {}, exporting = !$('out').hidden && !asking; let n = 0;
  for (const [k, row, , , words] of [...rows, ...selects.map(([k, row, s, words]) => [k, row, s, s, words])]) { row.hidden = !(k in d) || (asking && ((q && !words.includes(q)) || (only && !(k in recipe.set)))); n += !row.hidden; }
  if (!offers(zone, d)) zone = 'whole'; $('out').hidden = !exporting; $('glb').setAttribute('aria-expanded', exporting); $('sheet').classList.toggle('asking', asking);
  for (const [id, p] of Object.entries(panels)) {
    if (asking !== asked) { if (asking) { p.was = p.more.open; p.more.open = true; } else p.more.open = !!p.was; }
    for (const part of p.parts) part.hidden = [...part.children].every((x) => x.hidden || /^(H3|SUMMARY)$/.test(x.tagName));
    p.tab.hidden = !offers(id, d); const on = !asking && !exporting && id === zone; p.tab.setAttribute('aria-selected', on); p.tab.tabIndex = id === zone ? 0 : -1; p.box.hidden = asking ? p.parts.every((x) => x.hidden) : !on;
  }
  asked = asking; $('noslider').hidden = !asking || n > 0;
}
$('seek').oninput = $('only').onchange = sift; $('out-back').onclick = () => enter(zone); $('glb').onclick = () => enter($('out').hidden ? 'out' : zone);
const field = (id, name, max, hint) => { const i = el('input', { id, maxLength: max, placeholder: hint, autocomplete: 'off', oninput: () => change((r) => { const v = legible(i.value, max); if (v) r[id] = v; else delete r[id]; }, id), onchange: settle }); return [i, el('label', { textContent: name }, i)]; };
const [text, textRow] = field('text', 'Lettering', 18, 'your company'), [number, numberRow] = field('number', 'Number', 6, 'from the seed'), ink = el('input', { type: 'color', id: 'ink', oninput: () => change((r) => { r.ink = ink.value; }, 'ink'), onchange: settle }), noInk = el('button', { id: 'noink', textContent: 'Automatic', onclick: () => change((r) => { delete r.ink; }) });
$('lettering').append(textRow, numberRow, el('label', { textContent: 'Lettering colour' }, ink), noInk);
const seed = el('input', { id: 'seed', type: 'number', min: 0, step: 1, onchange: () => change((r) => { r.seed = Math.max(0, Math.floor(+seed.value || 0)); }) }); $('jobs').after(el('div', { id: 'seedrow' }, el('label', { htmlFor: 'seed', textContent: 'Variation (0 is the pure design)' }), seed, el('button', { id: 'next', textContent: 'Next', title: 'The next small variation of this one (V)', onclick: () => change((r) => { r.seed += 1; }) })));

function sync(skip) {
  for (const [b, id] of cards) press(b, recipe.type === id);
  for (const [b, k, id] of chips) press(b, recipe[k] === id);
  const d = car?.design ?? {}, rail = !!TYPES[recipe.type].build; toggles.bend.hidden = !car?.nodes.some((n) => n.bend); toggles.work.hidden = !car?.joints; toggles.people.hidden = !car?.places.length; toggles.cargo.hidden = !car?.spaces.length; toggles.levers.hidden = !car?.controls.length; levers(); toggles.work.textContent = d.work ?? (d.trolley ? 'Poles' : d.load === 'rockets' ? 'Aim' : d.load === 'slide' ? 'Unload' : 'Work'); for (const id of ['p-Era', 'p-Job']) $(id).hidden = rail; // a wagon has neither
  for (const [k, row, range, num] of rows) { if (k in d && k !== skip) { const [lo, hi] = limits(recipe.type, k); range.min = num.min = lo; range.max = num.max = hi; } row.classList.toggle('on', k in recipe.set); const v = k === skip ? recipe.set[k] : d[k]; if (v === undefined) continue; if (k !== skip) range.value = v; num.value = +v.toFixed(3); range.style.setProperty('--at', `${(100 * (range.value - range.min)) / (range.max - range.min)}%`); }
  for (const [k, , s] of selects) if (k in d) s.value = d[k];
  for (const [id, p] of Object.entries(panels)) { const n = keysOf(id).filter((k) => k in recipe.set && k in d).length; p.count.textContent = n || ''; p.count.title = `${n} changed`; p.reset.hidden = !n; p.reset.textContent = `Reset ${n} ${n === 1 ? 'change' : 'changes'}`; }
  if (!skip) { follow(); sift(); } $('compare').hidden = !Object.keys(recipe.set).length && !recipe.art && !mine; $('art').hidden = !car || !paintable(car); $('art-off').hidden = !recipe.art; $('art-note').textContent = recipe.art ? 'Rust and dirt go over your picture. Change it, save it and load it again.' : 'Save the template, paint on it in any program that writes PNG, and load it here. Grey parts take no paint. Get the shape right first: the template fits this shape.'; if (recipe.art && live && host) $('art-note').textContent = 'Watching your picture: every time you save it, it goes on by itself.'; seed.value = recipe.seed; if (!running) batchSync(); if (skip !== 'text') text.value = recipe.text ?? ''; if (skip !== 'number') number.value = recipe.number ?? ''; ink.value = recipe.ink ?? '#eae7dc'; noInk.setAttribute('aria-pressed', !recipe.ink); $('lettering').hidden = d.livery === 'plain'; $('undo').disabled = !past.length; $('redo').disabled = !future.length;
  if (skip) return; backdrop();
  const box = el('div', { className: 'set' }); for (const c of new Set(TYPES[recipe.type].paints ?? PAINTS[recipe.era])) { const b = el('button', { className: 'sw', title: c, onclick: () => change((r) => { r.paint = c; }) }); b.style.background = c; b.setAttribute('aria-label', 'Paint ' + c); b.setAttribute('aria-pressed', car?.colors.Paint === c); box.append(b); }
  const own = el('input', { type: 'color', id: 'own', value: car?.colors.Paint ?? '#888888', oninput: () => change((r) => { r.paint = own.value; }, 'paint'), onchange: settle });
  $('paint').replaceChildren(el('fieldset', {}, el('legend', { textContent: 'Paint' }), box, el('label', { className: 'o' }, 'Your own colour', own)));
}
$('dice').onclick = () => change((r) => { const any = (o) => { const k = Object.keys(o); return k[Math.floor(Math.random() * k.length)]; }; r.type = any(TYPES); r.era = TYPES[r.type].home && Math.random() < 0.6 ? TYPES[r.type].home : any(ERAS); r.purpose = Math.random() < 0.7 ? 'civilian' : any(PURPOSES); r.seed = 1 + Math.floor(Math.random() * 9999); r.set = {}; delete r.paint; delete r.art; });
$('undo').onclick = () => step(past, future); $('redo').onclick = () => step(future, past);
let mine = null; const peek = (on) => { if (on && !mine) { mine = recipe; const { type, era, purpose, seed: n } = recipe; recipe = { type, era, purpose, seed: n, set: {} }; calm(); build(); $('compare').setAttribute('aria-pressed', true); } else if (!on && mine) { recipe = mine; mine = null; build(); $('compare').setAttribute('aria-pressed', false); } };
$('compare').onpointerdown = () => peek(true); $('compare').onpointerup = $('compare').onpointerleave = $('compare').onpointercancel = $('compare').onblur = () => peek(false); $('compare').onkeydown = (e) => { if (/^( |Enter)$/.test(e.key)) { e.preventDefault(); peek(true); } }; $('compare').onkeyup = () => peek(false);
for (const [name, v] of Object.entries(VIEWS)) $('views').append(el('button', { textContent: name, onclick: () => flyTo(...v) })), $('camera').append(el('option', { textContent: name })); $('camera').onchange = () => flyTo(...VIEWS[$('camera').value]);
const toggles = {}; for (const [k, name] of Object.entries({ open: 'Doors', bend: 'Bend', work: 'Work', people: 'People', cargo: 'Cargo', levers: 'Controls', parts: 'Pull apart', wire: 'Wireframe', lights: 'Lights', turn: 'Turntable' })) { const b = toggles[k] = el('button', { textContent: name, onclick: () => { show[k] = !show[k]; b.setAttribute('aria-pressed', show[k]); if (show.levers && show.work && /levers|work/.test(k)) { const o = k === 'work' ? 'levers' : 'work'; show[o] = false; toggles[o].setAttribute('aria-pressed', false); if (o === 'work') work = workTo = 0; else levers(); } if (k === 'levers') { levers(); pose(); } else if (k === 'open') openTo = show.open ? 1 : 0; else if (k === 'bend') bendTo = show.bend ? 1 : 0; else if (k === 'work') { workTo = show.work ? 1 : 0; ticked = performance.now(); if (work === 0) beat = 0; } else if (k === 'lights') lights(); else if (k !== 'turn') build(); draw(); } }); b.setAttribute('aria-pressed', false); $('show').append(b); }
const drops = Object.entries({ auto: 'Automatic', workshop: 'Workshop', desert: 'Desert', night: 'Night' }).map(([k, name]) => { const b = press(el('button', { title: name + ' backdrop', onclick: () => { scenery = k; keep('backdrop', k); drops.forEach((x) => press(x, x === b)); backdrop(); draw(); } }), k === scenery); b.setAttribute('aria-label', name + ' backdrop'); b.style.background = BACK[k]?.[0] ?? `linear-gradient(90deg, ${BACK.workshop[0]} 50%, ${BACK.desert[0]} 50%)`; return b; }); $('backdrops').append(...drops); $('hint').hidden = !!recall('clicked');

// ---- keyboard -------------------------------------------------------------------------------------------------
/** One slider for each control, with who works it. They keep their place while the same things are there to work. */
function levers() {
  const L = $('levers'), list = car?.controls ?? [], key = list.map((c) => c.id + (c.by ?? '')).join(); L.hidden = !show.levers || !list.length; if (L.dataset.key === key) return; L.dataset.key = key; held = {}; turned = {};
  const name = (q) => q.replace(/_/g, ' '), who = (c) => (c.by ? name(c.by.length > 2 ? `${c.by.length} people` : c.by.map((p) => p.replace(/^Place_(?=\D)/, '')).join(', ')) : c.at ? 'by hand' : '');
  L.replaceChildren(...list.map((c) => { const i = el('input', { type: 'range', min: c.range?.[0] ?? -1, max: 1, step: 0.01, value: 0, oninput: () => { if (c.kind === 'spin') spun = performance.now(); held[c.id] = +i.value; fill(); pose(); draw(); }, ondblclick: () => { i.value = 0; i.oninput(); } }), l = el('label', { title: 'Double-click to let go' }), fill = () => i.style.setProperty('--at', `${(100 * (i.value - i.min)) / (i.max - i.min)}%`); i.value = 0; fill(); l.append(el('span', { textContent: name(c.id) }), el('small', { textContent: who(c) }), i); return l; })); if (show.levers) pose();
}
const KEYS = { r: ['R', 'Surprise me', () => $('dice').click()], v: ['V', 'Next variation', () => $('next').click()], d: ['D', 'Open doors', () => toggles.open.click()], b: ['B', 'Bend a long bus or anything with a trailer', () => toggles.bend.hidden || toggles.bend.click()], k: ['K', 'Put a machine to work, or its poles on their hooks', () => toggles.work.hidden || toggles.work.click()], n: ['N', 'Show who sits where and steps out where', () => toggles.people.hidden || toggles.people.click()], g: ['G', 'Show what fits where: every cargo space', () => toggles.cargo.hidden || toggles.cargo.click()], j: ['J', 'Work the controls by hand', () => toggles.levers.hidden || toggles.levers.click()], x: ['X', 'Pull apart', () => toggles.parts.click()], w: ['W', 'Wireframe', () => toggles.wire.click()], l: ['L', 'Lights', () => toggles.lights.click()], t: ['T', 'Turntable', () => toggles.turn.click()], p: ['P', 'Save a picture', () => $('shoot').click()], '/': ['/', 'Search vehicles', () => { left('t-types'); $('find').select(); }], '?': ['?', 'This list', () => $('d-help').showModal()] };
$('keys').append(...[['Ctrl+Z / Ctrl+Y', 'Undo, redo'], ['Ctrl+S', 'Save to the garage'], ['Ctrl+E', 'Export'], ['C', 'Hold to compare'], ['1 to 6', 'Camera'], ...Object.values(KEYS)].flatMap(([k, t]) => [el('dt', { textContent: k }), el('dd', { textContent: t })]));
addEventListener('keydown', (e) => {
  if (document.querySelector('dialog[open]')) return; const key = e.key.toLowerCase(), typing = /TEXTAREA|SELECT/.test(e.target.tagName) || (e.target.tagName === 'INPUT' && !/range|checkbox|color/.test(e.target.type));
  if (e.ctrlKey || e.metaKey) { const f = { z: () => (e.shiftKey ? step(future, past) : step(past, future)), y: () => step(future, past), s: () => $('park').click(), e: () => { enter('out'); if (!running) $('b-go').click(); } }[key]; if (f && !(typing && /[zy]/.test(key) && e.target.type !== 'number')) { e.preventDefault(); f(); } return; }
  if (typing || e.altKey) return; if (key === 'c') { if (!e.repeat) peek(true); return; } if (/^[1-6]$/.test(key)) { $('views').children[+key - 1]?.click(); return; } if (KEYS[key] && !e.repeat) { e.preventDefault(); KEYS[key][2](); }
});
addEventListener('keyup', (e) => { if (e.key.toLowerCase() === 'c') peek(false); }); addEventListener('blur', () => peek(false)); $('help-go').onclick = () => $('d-help').showModal();

// ---- garage ---------------------------------------------------------------------------------------------------
const SHED = KEY.replace('recipe', 'garage'), shed = () => { try { return JSON.parse(localStorage.getItem(SHED)) ?? []; } catch { return []; } }, shut = (list) => localStorage.setItem(SHED, JSON.stringify(list));
const garage = host?.garage ?? { list: async () => shed(), save: async (name, r) => shut([{ name, recipe: r }, ...shed().filter((g) => g.name !== name)]), remove: async (name) => shut(shed().filter((g) => g.name !== name)) };
let saved = [];
async function fillGarage() {
  try { saved = await garage.list(); await Promise.all(saved.map((g) => fetchArt(g.recipe.art, true))); } catch (e) { say('The garage could not be read: ' + e.message); return; } $('empty').hidden = saved.length > 0; $('t-garage').textContent = saved.length ? `Garage (${saved.length})` : 'Garage';
  $('parked').replaceChildren(...saved.map(({ name, recipe: r }) => { const bin = el('button', { className: 'bin', textContent: '×', title: 'Remove from the garage', onclick: async () => { try { await garage.remove(name); await fillGarage(); say(`${name} removed.`, 'Put it back', async () => { await garage.save(name, r); fillGarage(); }); } catch (e) { say('It could not be removed: ' + e.message); } } }); bin.setAttribute('aria-label', 'Remove ' + name); return el('div', { className: 'slot' }, card(name, r, () => change((o) => put(o, clean(r)))), bin); }));
}
const taken = () => { const n = $('n-name').value.trim(), hit = saved.find((g) => g.name.toLowerCase() === n.toLowerCase()); $('n-ok').disabled = !n; $('n-ok').textContent = hit ? 'Replace' : 'Save'; $('n-note').textContent = hit ? `${hit.name} is in the garage already. Replace puts this one in its place.` : ''; return hit; };
$('park').onclick = () => { const base = TYPES[recipe.type].label; let n = base; for (let i = 2; saved.some((g) => g.name === n); i++) n = `${base} ${i}`; $('n-name').value = n; taken(); $('d-name').showModal(); $('n-name').select(); }; $('n-name').oninput = taken; $('n-no').onclick = () => $('d-name').close();
$('d-name').querySelector('form').onsubmit = async (e) => { e.preventDefault(); const name = taken()?.name ?? $('n-name').value.trim(); if (!name) return; $('d-name').close(); try { await garage.save(name, copy(recipe)); await fillGarage(); say(`${name} is in the garage.`, 'Show', () => left('t-garage')); } catch (x) { say('It could not be saved: ' + x.message); } };

// ---- in and out -----------------------------------------------------------------------------------------------
$('lod').onchange = () => build();
$('recipe').onclick = async () => { const t = JSON.stringify(recipe); if (recipe.art) kept.add(recipe.art); try { await navigator.clipboard.writeText(t); say('Recipe copied.'); } catch { $('paste').hidden = false; $('json').value = t; $('json').select(); say('Copy the recipe from the box.'); } };
$('load').onclick = () => { $('paste').hidden = !$('paste').hidden; if (!$('paste').hidden) $('json').focus(); };
const take = (r, words) => { change((o) => put(o, r)); say(words); };
$('apply').onclick = () => { try { take(clean(JSON.parse($('json').value)), 'Built from the recipe.'); $('paste').hidden = true; } catch (e) { say(e instanceof SyntaxError ? 'That is not valid JSON.' : e.message); } };
/** Every GLB from here carries its recipe, so a file can be opened again. */
const read = async (file) => { const b = await file.arrayBuffer(), v = new DataView(b); if (b.byteLength > 20 && v.getUint32(0, true) === 0x46546c67) { const r = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 20, v.getUint32(12, true)))).asset?.extras?.recipe; if (!r) throw new Error('That GLB was not made here, so there is no recipe in it.'); return clean(r); } const j = JSON.parse(new TextDecoder().decode(b)); return clean(j.recipe ?? j); };
let over = 0; addEventListener('dragenter', (e) => { if (e.dataTransfer?.types.includes('Files')) { over++; $('drop').hidden = false; } }); addEventListener('dragleave', () => { if (--over <= 0) { over = 0; $('drop').hidden = true; } }); addEventListener('dragover', (e) => e.preventDefault());
addEventListener('drop', async (e) => { e.preventDefault(); over = 0; $('drop').hidden = true; const f = e.dataTransfer.files[0]; if (!f) return; if (/\.png$/i.test(f.name)) { live = null; wear(new Uint8Array(await f.arrayBuffer()), f.name); return; } try { take(await read(f), `Opened ${f.name}.`); } catch (x) { say(x instanceof SyntaxError ? `${f.name} is neither a recipe nor a GLB.` : x.message); } });
const inFrame = !!self.claude?.use;
async function save(filename, data) {
  if (host) { const [p] = await host.save([{ name: filename, data: new Uint8Array(await data.arrayBuffer()) }]); say(`${filename} saved.`, 'Show in folder', () => host.reveal(p)); return p; }
  if (inFrame) { const dl = await claude.use('downloads'); if (!dl) throw new Error('downloads are not available in this view.'); await dl.save({ filename, data }); say(`${filename}, ${size1(data.size)}.`); return; }
  const a = el('a', { href: URL.createObjectURL(data), download: filename }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); say(`${filename}, ${size1(data.size)}.`);
}
const size1 = (n) => (n > 1e6 ? (n / 1e6).toFixed(1) + ' MB' : (n / 1024).toFixed(0) + ' KB'), stamp = () => { const c = recipe; return `${c.type}_${c.era}_${c.seed}`; };
$('shoot').onclick = () => { R.render(S, cam); canvas.toBlob(async (b) => { try { await save(`${stamp()}.png`, b); } catch (e) { say('The picture was not saved: ' + e.message); } }, 'image/png'); };

// ---- a picture of your own ----------------------------------------------------------------------------------------
/** Where pictures live: the app's own folder, or the browser's database. */
const base = () => new Promise((ok, no) => { const q = indexedDB.open('badmotors', 1); q.onupgradeneeded = () => q.result.createObjectStore('art'); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); }), inBase = async (mode, f) => { const db = await base(); try { return await new Promise((ok, no) => { const q = f(db.transaction('art', mode).objectStore('art')); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); }); } finally { db.close(); } };
const pictures = host?.art ?? { save: (id, data) => inBase('readwrite', (s) => s.put(data, id)), load: (id) => inBase('readonly', (s) => s.get(id)), drop: (id) => inBase('readwrite', (s) => s.delete(id)) };
/** Puts a picture away, once. */
async function hang(id) { const data = gallery.files.get(id); if (!data || hung.has(id)) return; hung.add(id); try { await pictures.save(id, data); } catch (e) { hung.delete(id); console.warn(e); say('Your picture could not be stored: ' + e.message); } }
async function fetchArt(id, quiet) {
  if (!id || gallery.files.has(id) || lost.has(id)) return; lost.add(id); let data = null; try { data = await pictures.load(id); } catch (e) { console.warn(e); }
  if (data) { gallery.files.set(id, data); hung.add(id); lost.delete(id); if (!quiet && recipe.art === id) build(); } else if (!quiet && recipe.art === id) say("The picture painted on this one isn't on this computer.");
}
/** Puts a painted template on the vehicle. `again` means the same file was saved once more: one step in the undo list for all of it. */
async function wear(bytes, name, again = false) {
  const turn = ++tries, mould = live?.recipe ?? copy(recipe), session = live; if (!again) say(`Reading ${name}…`);
  try {
    const { id, data, flat } = await ask('picture', { bytes, recipe: { ...mould, lod: 0 } }); if (turn !== tries || session !== live || recipe.type !== mould.type) return; const before = recipe.art; if (id === before) { if (!again) say('That picture is on already.'); return; }
    const ours = again && before && before === session.art; gallery.files.set(id, data); group = ours ? 'art' : null; change((r) => { r.art = id; }, 'art'); if (session) session.art = id; settle();
    if (ours && !kept.has(before) && !saved.some((g) => g.recipe.art === before)) { hung.delete(before); pictures.drop(before).catch(() => {}); } // still in memory for undo, but not one file per save
    say(flat ? `${name} is on. It has no transparency, so its background colour counts as unpainted.` : again ? `${name} updated.` : `${name} is on.`);
  } catch (e) { say(e.message); }
}
$('art-save').onclick = async () => { const b = $('art-save'), r = copy(recipe); b.disabled = true; try { const t = await ask('template', { recipe: { ...r, lod: 0 } }), p = await save(`${stamp()}_template.png`, new Blob([t.data], { type: 'image/png' })); if (p && recipe.type === r.type) { live = { recipe: r }; await host.picture.watch(p); sync(); } } catch (e) { say('The template was not saved: ' + e.message); } b.disabled = false; };
$('art-load').onclick = async () => { if (!host) { $('art-file').click(); return; } try { const f = await host.picture.open(); if (!f) return; live = { recipe: copy(recipe) }; await wear(f.data, f.name); sync(); } catch (e) { say('It could not be opened: ' + e.message); } };
$('art-file').onchange = async () => { const f = $('art-file').files[0]; $('art-file').value = ''; if (f) wear(new Uint8Array(await f.arrayBuffer()), f.name); }; $('art-off').onclick = () => { live = null; change((r) => { delete r.art; }); };
host?.picture.on((f) => { if (live) wear(f.data, f.name, true); });

// ---- export ---------------------------------------------------------------------------------------------------
const what = $('b-what'), count = $('b-count'), LODBOX = [0, 1, 2].map((l) => $('b-lod' + l)); let running = null;
function batchJobs() {
  const w = what.value, T = TYPES[recipe.type], n = Math.min(50, Math.max(1, Math.floor(+count.value || 1))), lods = LODBOX.flatMap((b, l) => (b.checked ? [l] : [])), age = Object.fromEntries(['condition', 'dirt'].filter((k) => k in recipe.set).map((k) => [k, recipe.set[k]]));
  if (w === 'this' || w === 'garage') return plan((w === 'this' ? [recipe] : saved.map((g) => clean(g.recipe))).flatMap((r) => Array.from({ length: n }, (_, i) => ({ ...r, seed: r.seed + i }))), { lods });
  return plan(Object.keys(TYPES).filter((k) => w === 'all' || TYPES[k].group === T.group).map((type) => ({ ...homely(type), set: age })), { seeds: Array.from({ length: n }, (_, i) => i), lods });
}
function batchSync() { const jobs = batchJobs(), files = jobs.length * (jobs[0]?.lods.length ?? 0), no = !LODBOX.some((b) => b.checked) ? 'Pick at least one detail level.' : 'The garage is empty.'; $('b-group').textContent = `All of “${TYPES[recipe.type].group}”`; $('b-sum').textContent = files ? `${jobs.length} vehicle${jobs.length > 1 ? 's' : ''}, ${files} GLB file${files > 1 ? 's' : ''}${files > 1 ? ' and a parts list' : ''}` : no; $('b-go').disabled = !files && !running; $('b-go').textContent = files > 1 && !host ? 'Export as ZIP' : 'Export'; }
for (const e of [what, count, ...LODBOX]) e.oninput = batchSync;
$('b-go').onclick = async () => {
  if (running) { running.stop = true; return; } const me = running = { stop: false }, jobs = batchJobs(), out = [], entries = [], one = jobs.length === 1 && jobs[0].lods.length === 1; $('b-go').textContent = 'Stop'; $('glb').textContent = 'Exporting…'; $('b-bar').hidden = false; $('b-bar').max = jobs.length; let done = '', act;
  try {
    for (const [i, job] of jobs.entries()) {
      $('b-sum').textContent = `Building ${i + 1} of ${jobs.length}: ${job.name}`; $('b-bar').value = i; await new Promise((r) => setTimeout(r)); if (me.stop) throw new Error('stopped');
      if (job.recipe.art) kept.add(job.recipe.art); const { files, entry } = make(job); entries.push(entry); if (host && !one) act = (await host.save(files))[0]; else for (const f of files) { out.push(one ? f : squeeze(f)); await new Promise((r) => setTimeout(r)); }
    }
    if (one) { const f = out[0]; await save(f.name.split('/').pop().replace('_lod0.glb', '.glb'), new Blob([f.data], { type: 'model/gltf-binary' })); }
    else if (host) { const dir = jobs.length === 1 ? jobs[0].name : `batch_${new Date().toISOString().replace(/\D/g, '').slice(0, 14)}`, [p] = await host.save(partsList(entries).map((f) => ({ ...f, name: `${dir}/${f.name}` }))); say(`${jobs.length} vehicle${jobs.length > 1 ? 's' : ''} exported.`, 'Show in folder', () => host.reveal(p)); }
    else { const data = new Blob(zip([...out, ...partsList(entries).map(squeeze)]), { type: 'application/zip' }), name = `badmotors_${jobs.length === 1 ? jobs[0].name : jobs.length + '_vehicles'}.zip`; await save(name, data); }
  } catch (e) { done = me.stop ? (act ? 'Stopped. What was finished is in the folder.' : 'Stopped. Nothing was saved.') : 'The export did not go through: ' + (e?.message ?? e); }
  running = null; $('glb').textContent = 'Export'; $('b-bar').hidden = true; batchSync(); if (done) say(done);
};

// ---- the desktop app, and AI helpers -----------------------------------------------------------------------------
$('ai').onclick = () => $('d-ai').showModal();
const code = (t) => { const p = el('pre', { textContent: t }), b = el('button', { textContent: 'Copy', onclick: async () => { try { await navigator.clipboard.writeText(t); b.textContent = 'Copied'; } catch { getSelection().selectAllChildren(p); } } }); return el('div', { className: 'code' }, p, b); }, para = (t) => el('p', { textContent: t });
if (host) {
  document.documentElement.classList.add('app'); const where = (i) => { $('folder').textContent = i.folder; }; $('where').hidden = false; $('pick').onclick = async () => where(await host.pick()); $('open-folder').onclick = () => host.reveal(null);
  host.info().then((i) => { where(i); $('ai-text').append(para('An AI helper can build vehicles, look at them, export them and put them on this screen. For Claude Code, run this once in a terminal:'), code(i.claude), para('Any other program that speaks MCP takes this:'), code(JSON.stringify({ mcpServers: { badmotors: i.mcp } }, null, 2)), para('The same commands are there for scripts:'), code(i.cli)); });
  host.onGarage(fillGarage); host.onShow((r) => { try { take(clean(r), 'An AI helper put this on screen. Ctrl+Z brings yours back.'); } catch { /* not a recipe */ } });
} else $('ai-text').append(para('That needs the desktop app: it comes with a server for AI helpers and a command line. In this version, copy the recipe and paste it into a chat: a recipe is plain JSON, and an AI can change it for you to paste back.'));

build(); store(); sync(); fillGarage();
window.claude?.hot?.snapshot(() => ({ recipe })); window.claude?.hot?.ready?.((d) => { if (d?.recipe) { try { recipe = clean(d.recipe); build(); sync(); } catch { /* keep the saved one */ } } });
