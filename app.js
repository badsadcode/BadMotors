/** The workshop: a recipe goes in, a car comes out. All state is the recipe; everything on screen is derived from it. */
import { THREE, studio, materials, toScene, track } from './view.js';
import { buildCar } from './core/car.js'; import { toGLB } from './core/glb.js';
import { clean, plan, make, partsList, squeeze, zip } from './core/batch.js'; import { legible } from './core/lettering.js'; import { TYPES, ERAS, PURPOSES, PAINTS, CONTROLS, OPTIONS, limits } from './core/presets.js';
const $ = (id) => document.getElementById(id), copy = (x) => JSON.parse(JSON.stringify(x));
const KEY = 'badmotors.recipe'; const START = { type: 'sedan', era: '70s', purpose: 'civilian', seed: 0, set: {} };

let recipe = START; try { recipe = clean(JSON.parse(localStorage.getItem(KEY))); } catch { /* first visit */ }
let past = [], future = [], car, scene3, rails, open = 0, openTo = 0, show = { open: false, wire: false, parts: false, lights: false };

// ---- stage ----------------------------------------------------------------------------------------------------
const canvas = $('view'), R = new THREE.WebGLRenderer({ canvas, antialias: true });
R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 0.95; R.setPixelRatio(Math.min(devicePixelRatio, 2));
const S = new THREE.Scene(); S.background = new THREE.Color('#aeb2b0'); S.fog = new THREE.Fog('#aeb2b0', 14, 34); S.environment = studio(R);
const sun = new THREE.DirectionalLight('#fff6e8', 2); sun.position.set(4, 7, 3); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.015; S.add(sun);
const ground = new THREE.Mesh(new THREE.CircleGeometry(40, 48), new THREE.MeshStandardMaterial({ color: '#868b88', roughness: 1 })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; S.add(ground);
const cam = new THREE.PerspectiveCamera(28, 1, 0.1, 80), orbit = { yaw: 0.7, pitch: 0.24, dist: 8.2 }, mats = {};
const VIEWS = { Front: [0.7, 0.24], Side: [Math.PI / 2, 0.06], Rear: [2.45, 0.28], 'Head on': [0, 0.08], Tail: [Math.PI, 0.08], Top: [Math.PI / 2, 1.5] };
const size = ({ design: d, vehicle }) => { const s = Math.max(d.length, d.height * 1.7, d.width * 1.4) / 5.3; return vehicle ? s * 1.05 : Math.max(1, s); }; // how much bigger than a car, for camera, sun and fog
let queued = false; const draw = () => { if (!queued) { queued = true; requestAnimationFrame(frame); } };
function frame() {
  queued = false;
  if (open !== openTo) { const still = matchMedia('(prefers-reduced-motion:reduce)').matches; open = still || Math.abs(openTo - open) < 0.02 ? openTo : open + (openTo - open) * 0.16; pose(); draw(); }
  const h = car ? car.design.height * 0.45 : 0.6, c = Math.cos(orbit.pitch), k = orbit.dist * Math.max(1, 1.25 / cam.aspect) * (car ? size(car) : 1);
  cam.position.set(Math.sin(orbit.yaw) * c * k, h + Math.sin(orbit.pitch) * k, Math.cos(orbit.yaw) * c * k); cam.position.y = Math.max(0.12 + ground.position.y, cam.position.y); cam.lookAt(0, h, 0); R.render(S, cam);
}
function pose() {
  if (!scene3) return; const a = new THREE.Vector3();
  for (const n of car.nodes) {
    const o = scene3.by[n.name], pp = car.nodes.find((q) => q.name === n.parent)?.pivot ?? [0, 0, 0];
    if (n.hinge) o.quaternion.setFromAxisAngle(a.set(...n.hinge.axis), n.hinge.max * open);
    o.position.set(n.pivot[0] - pp[0], n.pivot[1] - pp[1], n.pivot[2] - pp[2]); if (n.slide) o.position.addScaledVector(a.set(...n.slide.axis), n.slide.max * open);
    if (show.parts && n.parent === 'Body') { // exploded: push each part away from the middle of the car
      const g = o.userData.mid ??= new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3()); const s = n.name.startsWith('Kit') ? [0, 0.5, 0] : /Engine|Battery|Hood|Seat|Steering|Windshield|Trunk|RearW/.test(n.name) ? [g.x * 0.3, /Hood|Trunk|Wind|RearW/.test(n.name) ? 0.55 : 0.95, g.z * 0.3] : [Math.sign(g.x) * (Math.abs(g.x) > 0.3 ? 0.55 : 0), 0, /Bumper|light|Grille|Spare/.test(n.name) ? Math.sign(g.z) * 0.55 : 0];
      o.position.x += s[0]; o.position.y += s[1]; o.position.z += s[2];
    }
  }
}
new ResizeObserver(() => { const b = $('stage').getBoundingClientRect(); R.setSize(b.width, b.height, false); cam.aspect = b.width / b.height; cam.updateProjectionMatrix(); draw(); }).observe($('stage'));
const fingers = new Map(); let pinch = 0;
canvas.onpointerdown = (e) => { canvas.setPointerCapture(e.pointerId); fingers.set(e.pointerId, [e.clientX, e.clientY]); pinch = 0; };
canvas.onpointerup = canvas.onpointercancel = (e) => { fingers.delete(e.pointerId); pinch = 0; };
canvas.onpointermove = (e) => {
  const p = fingers.get(e.pointerId); if (!p) return;
  if (fingers.size === 1) { orbit.yaw -= (e.clientX - p[0]) * 0.007; orbit.pitch = Math.max(-0.1, Math.min(1.5, orbit.pitch + (e.clientY - p[1]) * 0.006)); }
  fingers.set(e.pointerId, [e.clientX, e.clientY]);
  if (fingers.size === 2) { const [a, b] = [...fingers.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) zoom(pinch / d); pinch = d; } draw();
};
const zoom = (f) => { orbit.dist = Math.max(2.5, Math.min(18, orbit.dist * f)); draw(); };
canvas.addEventListener('wheel', (e) => { e.preventDefault(); zoom(Math.exp(e.deltaY * 0.001)); }, { passive: false });

// ---- build ----------------------------------------------------------------------------------------------------
function build(quick = false) {
  try { car = buildCar({ ...recipe, lod: +$('lod').value }); } catch (e) { console.error(e); say('This combination could not be built: ' + e.message); return; }
  if (scene3) { S.remove(scene3.root); scene3.root.traverse((o) => { o.geometry?.dispose(); if (o.isLineSegments) o.material.dispose(); }); }
  materials(car, mats, quick === true ? 0.375 : 1); lights(); scene3 = toScene(car, mats); S.add(scene3.root); if (show.wire) wires(); pose(); setting();
  const d = car.design; $('stats').textContent = `${car.stats.tris.toLocaleString('en')} triangles, ${car.stats.nodes} parts, ${d.length.toFixed(2)} × ${d.width.toFixed(2)} × ${d.height.toFixed(2)} m`; draw();
}
function setting() { // light, fog and ground follow the size; rail vehicles get a bit of track
  if (rails) { S.remove(rails); rails.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); rails = null; } const s = Math.max(0.35, size(car)), e = 4 * s, far = Math.max(1, s), rail = car.vehicle?.on === 'rail';
  if (rail) S.add(rails = track(car)); ground.position.y = rail ? -0.3 : 0; ground.scale.setScalar(far); S.fog.near = 14 * far; S.fog.far = 34 * far; cam.near = Math.min(0.1, 0.08 * s); cam.far = 80 * far; cam.updateProjectionMatrix();
  sun.position.set(4, 7, 3).multiplyScalar(far); Object.assign(sun.shadow.camera, { left: -e, right: e, top: e, bottom: -e, far: 30 * far }); sun.shadow.camera.updateProjectionMatrix();
}
const lights = () => { for (const k of ['LightHead', 'LightTail', 'LightIndicator', 'LightBeacon']) mats[k].emissiveIntensity = show.lights ? (k === 'LightHead' ? 2.4 : 1.6) : 0.12; };
const wires = () => scene3.root.traverse((o) => { if (o.isMesh && !o.userData.w) { o.userData.w = 1; o.add(new THREE.LineSegments(new THREE.WireframeGeometry(o.geometry), new THREE.LineBasicMaterial({ color: '#000', transparent: true, opacity: 0.4 }))); } });
let timer; const later = () => { clearTimeout(timer); timer = setTimeout(() => { build(true); timer = setTimeout(build, 260); }, 12); }; // rough paint while dragging, the full thing when the hand rests
const say = (t) => { $('msg').textContent = t; };
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(recipe)); } catch { /* private window */ } };
/** Every change goes through here. While a slider is dragged, only its first step lands in the undo list. */
const settle = () => { group = null; clearTimeout(timer); build(); sync(); }; // the hand is off the slider
let group = null; function change(fn, tag = null) { if (!tag || tag !== group) { past.push(copy(recipe)); if (past.length > 200) past.shift(); future = []; } group = tag; recipe = copy(recipe); fn(recipe); store(); if (tag) { later(); sync(tag); } else { clearTimeout(timer); build(); sync(); } }
const step = (from, to) => { if (!from.length) return; to.push(copy(recipe)); recipe = from.pop(); group = null; store(); build(); sync(); };

// ---- controls -------------------------------------------------------------------------------------------------
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const batch = $('batch'), chips = [], picker = (title, table, key) => { const box = el('div', { className: 'set' }); for (const [id, v] of Object.entries(table)) { const b = el('button', { textContent: v.label, onclick: () => change((r) => { r[key] = id; if (v.home) r.era = v.home; if (key !== 'purpose') { r.set = {}; delete r.paint; } }) }); chips.push([b, key, id]); box.append(b); } $('picks').append(el('fieldset', { id: 'p-' + title.replace(/\W/g, '') }, el('legend', { textContent: title }), box)); };
for (const g of new Set(Object.values(TYPES).map((t) => t.group))) picker(g, Object.fromEntries(Object.entries(TYPES).filter(([, t]) => t.group === g)), 'type'); picker('Era', ERAS, 'era'); picker('Job', PURPOSES, 'purpose');
const selects = Object.entries({ livery: 'Markings', lamps: 'Headlamps', grille: 'Grille', bumper: 'Bumpers', rim: 'Wheels', trim: 'Trim', mirror: 'Mirrors', top: 'Roof', duo: 'Second colour', stripes: 'Stripes', scoop: 'Hood scoop', wing: 'Spoiler', spare: 'Spare wheel', topper: 'On the roof', load: 'Truck body', cargo: 'Cargo', fuel: 'Fuel tanks', locker: 'Lockers', front: 'Cab front', visor: 'Sun visor', stack: 'Exhaust', gear: 'Behind the cab', current: 'Current from', under: 'Under the floor' }).map(([k, name]) => { const s = el('select', { id: 'o-' + k, onchange: () => change((r) => { r.set[k] = s.value; }) }, ...Object.entries(OPTIONS[k]).map(([v, t]) => el('option', { value: v, textContent: t }))); const l = el('label', { textContent: name }, s); $('options').append(l); return [k, s, l]; });
const rows = [], groups = {};
for (const [g, k, name, lo, hi, st] of CONTROLS) {
  const box = groups[g] ??= $('sliders').appendChild(el('details', { open: g === 'Size' || g === 'Condition' }, el('summary', { textContent: g })));
  const put = (v) => { if (Number.isFinite(v)) change((r) => { r.set[k] = v; }, k); };
  const range = el('input', { type: 'range', min: lo, max: hi, step: st, id: 's-' + k, oninput: () => put(+range.value), onchange: settle }), num = el('input', { type: 'number', step: st, min: lo, max: hi, id: 'n-' + k, onchange: () => { put(Math.min(+range.max, Math.max(+range.min, parseFloat(num.value)))); settle(); } });
  num.setAttribute('aria-label', name + (g === 'Condition' ? ' in percent' : k === 'windows' ? '' : ' in metres'));
  const label = el('label', { htmlFor: 's-' + k, textContent: name, title: 'Double-click to reset', ondblclick: () => k in recipe.set && change((r) => { delete r.set[k]; }) });
  const row = el('div', { className: 's' }, label, num, range); box.append(row); rows.push([k, row, range, num]);
}
$('sliders').append(el('button', { id: 'reset', textContent: 'Reset all sliders and parts', onclick: () => change((r) => { r.set = {}; }) }));
const field = (id, name, max, hint) => { const i = el('input', { id, maxLength: max, placeholder: hint, autocomplete: 'off', oninput: () => change((r) => { const v = legible(i.value, max); if (v) r[id] = v; else delete r[id]; }, id), onchange: settle }); return [i, el('label', { textContent: name }, i)]; };
const [text, textRow] = field('text', 'Lettering', 18, 'your company'), [number, numberRow] = field('number', 'Number', 6, 'from the seed'), ink = el('input', { type: 'color', id: 'ink', oninput: () => change((r) => { r.ink = ink.value; }, 'ink'), onchange: settle }), noInk = el('button', { id: 'noink', textContent: 'Automatic', onclick: () => change((r) => { delete r.ink; }) });
$('lettering').append(textRow, numberRow, el('label', { textContent: 'Lettering colour' }, ink), noInk);
function sync(skip) {
  for (const [b, k, id] of chips) b.setAttribute('aria-pressed', recipe[k] === id);
  const d = car?.design ?? {};
  for (const id of ['p-Era', 'p-Job']) $(id).hidden = !!TYPES[recipe.type].build; // a wagon has neither
  for (const [k, row, range, num] of rows) { row.hidden = !(k in d); if (!row.hidden && k !== skip) { const [lo, hi] = limits(recipe.type, k); range.min = num.min = lo; range.max = num.max = hi; } row.classList.toggle('on', k in recipe.set); const v = k === skip ? recipe.set[k] : d[k]; if (v === undefined) continue; if (k !== skip) range.value = v; num.value = +v.toFixed(3); }
  for (const [k, s, l] of selects) { l.hidden = !(k in d); if (k in d) s.value = d[k]; } for (const g of Object.values(groups)) g.hidden = [...g.querySelectorAll('.s')].every((q) => q.hidden); $('seed').value = recipe.seed; if (!running && batch.open) batchSync(); if (skip !== 'text') text.value = recipe.text ?? ''; if (skip !== 'number') number.value = recipe.number ?? ''; ink.value = recipe.ink ?? '#eae7dc'; noInk.setAttribute('aria-pressed', !recipe.ink); $('lettering').hidden = d.livery === 'plain'; $('undo').disabled = !past.length; $('redo').disabled = !future.length;
  if (skip) return;
  const box = el('div', { className: 'set' }); for (const c of new Set(TYPES[recipe.type].paints ?? PAINTS[recipe.era])) { const b = el('button', { className: 'sw', title: c, onclick: () => change((r) => { r.paint = c; }) }); b.style.background = c; b.setAttribute('aria-label', 'Paint ' + c); b.setAttribute('aria-pressed', car?.colors.Paint === c); box.append(b); }
  const own = el('input', { type: 'color', id: 'own', value: car?.colors.Paint ?? '#888888', oninput: () => change((r) => { r.paint = own.value; }, 'paint'), onchange: settle }); own.setAttribute('aria-label', 'Own colour'); box.append(own);
  $('paint').replaceChildren(el('fieldset', {}, el('legend', { textContent: 'Paint' }), box));
}
$('seed').onchange = () => change((r) => { r.seed = Math.max(0, Math.floor(+$('seed').value || 0)); });
$('dice').onclick = () => change((r) => { const any = (o) => { const k = Object.keys(o); return k[Math.floor(Math.random() * k.length)]; }; r.type = any(TYPES); r.era = TYPES[r.type].home && Math.random() < 0.6 ? TYPES[r.type].home : any(ERAS); r.purpose = Math.random() < 0.7 ? 'civilian' : any(PURPOSES); r.seed = 1 + Math.floor(Math.random() * 9999); r.set = {}; delete r.paint; });
$('undo').onclick = () => step(past, future); $('redo').onclick = () => step(future, past);
addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !/TEXTAREA/.test(e.target.tagName)) { e.preventDefault(); e.shiftKey ? step(future, past) : step(past, future); } });
for (const [name, v] of Object.entries(VIEWS)) $('views').append(el('button', { textContent: name, onclick: () => { [orbit.yaw, orbit.pitch] = v; draw(); } }));
for (const [k, name] of Object.entries({ open: 'Open doors', parts: 'Pull apart', wire: 'Wireframe', lights: 'Lights on' })) { const b = el('button', { textContent: name, onclick: () => { show[k] = !show[k]; b.setAttribute('aria-pressed', show[k]); if (k === 'open') openTo = show.open ? 1 : 0; else if (k === 'lights') lights(); else build(); draw(); } }); b.setAttribute('aria-pressed', false); $('show').append(b); }

// ---- in and out -----------------------------------------------------------------------------------------------
$('lod').onchange = build;
$('recipe').onclick = async () => { const t = JSON.stringify(recipe); try { await navigator.clipboard.writeText(t); say('Recipe copied.'); } catch { $('paste').hidden = false; $('json').value = t; $('json').select(); say('Copy the recipe from the box below.'); } };
$('load').onclick = () => { $('paste').hidden = !$('paste').hidden; if (!$('paste').hidden) $('json').focus(); };
$('apply').onclick = () => { try { const r = clean(JSON.parse($('json').value)); change((o) => { for (const k in o) delete o[k]; Object.assign(o, r); }); $('paste').hidden = true; say('Built from the recipe.'); } catch (e) { say(e instanceof SyntaxError ? 'That is not valid JSON.' : e.message); } };
const inFrame = !!self.claude?.use;
async function save(filename, data) {
  if (inFrame) { const dl = await claude.use('downloads'); if (!dl) throw new Error('downloads are not available in this view.'); await dl.save({ filename, data }); return; }
  const a = el('a', { href: URL.createObjectURL(data), download: filename }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
$('glb').onclick = async () => {
  const lod = +$('lod').value, filename = `${recipe.type}_${recipe.era}_${recipe.seed}${lod ? '_lod' + lod : ''}.glb`;
  try {
    const data = new Blob([toGLB(buildCar({ ...recipe, lod }))], { type: 'model/gltf-binary' });
    say('Preparing the file…'); await save(filename, data);
    say(`${filename}, ${(data.size / 1024).toFixed(0)} KB.`);
  } catch (e) { say('The export did not go through: ' + (e?.message ?? e)); }
};
// ---- many at once ---------------------------------------------------------------------------------------------
const what = $('b-what'), count = $('b-count'), LODBOX = [0, 1, 2].map((l) => $('b-lod' + l)); let running = null;
function batchJobs() {
  const mine = what.value === 'this', T = TYPES[recipe.type], n = Math.min(50, Math.max(1, Math.floor(+count.value || 1))), first = mine ? recipe.seed : 1;
  const list = mine ? [recipe] : Object.keys(TYPES).filter((k) => what.value === 'all' || TYPES[k].group === T.group).map((type) => ({ type, era: TYPES[type].home ?? recipe.era, purpose: 'civilian', seed: 1, set: { ...Object.fromEntries(['condition', 'dirt'].filter((k) => k in recipe.set).map((k) => [k, recipe.set[k]])) } }));
  return plan(list, { seeds: Array.from({ length: n }, (_, i) => first + i), lods: LODBOX.flatMap((b, l) => (b.checked ? [l] : [])) });
}
function batchSync() { const jobs = batchJobs(), files = jobs.length * (jobs[0]?.lods.length ?? 0); $('b-group').textContent = `All of “${TYPES[recipe.type].group}”`; $('b-sum').textContent = files ? `${jobs.length} vehicle${jobs.length > 1 ? 's' : ''}, ${files} GLB file${files > 1 ? 's' : ''}` : 'Pick at least one detail level.'; $('b-go').disabled = !files && !running; }
for (const e of [what, count, ...LODBOX]) e.oninput = batchSync; batch.ontoggle = batchSync;
$('b-go').onclick = async () => {
  if (running) { running.stop = true; return; } const me = running = { stop: false }, jobs = batchJobs(), packed = [], entries = []; $('b-go').textContent = 'Stop'; $('b-bar').hidden = false; $('b-bar').max = jobs.length; let done = '';
  try {
    for (const [i, job] of jobs.entries()) {
      $('b-sum').textContent = `Building ${i + 1} of ${jobs.length}: ${job.name}`; $('b-bar').value = i; await new Promise((r) => setTimeout(r)); if (me.stop) throw new Error('stopped');
      const { files, entry } = make(job); entries.push(entry); for (const f of files) { packed.push(squeeze(f)); await new Promise((r) => setTimeout(r)); }
    }
    const data = new Blob(zip([...packed, ...partsList(entries).map(squeeze)]), { type: 'application/zip' }), filename = `badmotors_${jobs.length === 1 ? jobs[0].name : jobs.length + '_vehicles'}.zip`; await save(filename, data); done = `${filename}, ${(data.size / 1e6).toFixed(1)} MB.`;
  } catch (e) { done = me.stop ? 'Stopped. Nothing was saved.' : 'The batch did not go through: ' + (e?.message ?? e); }
  running = null; $('b-go').textContent = 'Export batch'; $('b-bar').hidden = true; batchSync(); $('b-sum').textContent = done;
};
build(); sync();
window.claude?.hot?.snapshot(() => ({ recipe })); window.claude?.hot?.ready?.((d) => { if (d?.recipe) { try { recipe = clean(d.recipe); build(); sync(); } catch { /* keep the saved one */ } } });
