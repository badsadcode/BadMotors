/** The workshop: a recipe goes in, a car comes out. All state is the recipe; everything on screen is derived from it. */
import { THREE, studio, materials, toScene, track } from './view.js'; import { thumb } from './thumbs.js';
import { buildCar } from './core/car.js'; import { toGLB } from './core/glb.js'; // the desktop app adds window.badmotors (app/preload.cjs): a real garage folder, a real export folder
import { clean, plan, make, partsList, squeeze, zip } from './core/batch.js'; import { legible } from './core/lettering.js'; import { TYPES, ERAS, PURPOSES, PAINTS, CONTROLS, OPTIONS, limits } from './core/presets.js';
const $ = (id) => document.getElementById(id), copy = (x) => JSON.parse(JSON.stringify(x));
const KEY = 'badmotors.recipe'; const START = { type: 'sedan', era: '70s', purpose: 'civilian', seed: 0, set: {} };

let recipe = START; try { recipe = clean(JSON.parse(localStorage.getItem(KEY))); } catch { /* first visit */ }
const host = window.badmotors ?? null;
let past = [], future = [], car, scene3, rails, open = 0, openTo = 0, show = { open: false, wire: false, parts: false, lights: false, turn: false };

// ---- stage ----------------------------------------------------------------------------------------------------
const canvas = $('view'), fingers = new Map(), R = new THREE.WebGLRenderer({ canvas, antialias: true });
R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 0.95; R.setPixelRatio(Math.min(devicePixelRatio, 2));
const S = new THREE.Scene(); S.background = new THREE.Color('#aeb2b0'); S.fog = new THREE.Fog('#aeb2b0', 14, 34); S.environment = studio(R);
const sun = new THREE.DirectionalLight('#fff6e8', 2); sun.position.set(4, 7, 3); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.015; S.add(sun);
const ground = new THREE.Mesh(new THREE.CircleGeometry(40, 48), new THREE.MeshStandardMaterial({ color: '#868b88', roughness: 1 })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; S.add(ground);
const cam = new THREE.PerspectiveCamera(28, 1, 0.1, 80), orbit = { yaw: 0.7, pitch: 0.24, dist: 8.2 }, mats = {};
const VIEWS = { Front: [0.7, 0.24], Side: [Math.PI / 2, 0.06], Rear: [2.45, 0.28], 'Head on': [0, 0.08], Tail: [Math.PI, 0.08], Top: [Math.PI / 2, 1.5] };
const tall = (c) => c.design.height + (c.lift ?? 0);
const size = (c, { design: d, vehicle } = c) => { const s = Math.max(d.length, tall(c) * 1.7, d.width * 1.4) / 5.3; return vehicle ? s * 1.05 : Math.max(1, s); }; // how much bigger than a car, for camera, sun and fog
let queued = false; const draw = () => { if (!queued) { queued = true; requestAnimationFrame(frame); } };
function frame() {
  queued = false; if (show.turn && !fingers.size) { orbit.yaw += 0.006; draw(); }
  if (open !== openTo) { const still = matchMedia('(prefers-reduced-motion:reduce)').matches; open = still || Math.abs(openTo - open) < 0.02 ? openTo : open + (openTo - open) * 0.16; pose(); draw(); }
  const h = car ? tall(car) * 0.45 : 0.6, c = Math.cos(orbit.pitch), k = orbit.dist * Math.max(1.06, 1.6 / cam.aspect) * (car ? size(car) : 1);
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
let pinch = 0;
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
  const d = car.design; $('name').textContent = `${TYPES[recipe.type].label}${TYPES[recipe.type].build ? '' : ', ' + ERAS[recipe.era].label}`; $('stats').textContent = `${car.stats.tris.toLocaleString('en')} triangles, ${car.stats.nodes} parts, ${d.length.toFixed(2)} × ${d.width.toFixed(2)} × ${tall(car).toFixed(2)} m`; draw();
}
function setting() { // light, fog and ground follow the size; rail vehicles get a bit of track
  if (rails) { S.remove(rails); rails.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); rails = null; } const s = Math.max(0.35, size(car)), e = 4 * s, far = Math.max(1, s), rail = car.vehicle?.on === 'rail';
  if (rail) S.add(rails = track(car)); backdrop(); ground.position.y = rail ? -0.3 : 0; ground.scale.setScalar(far); S.fog.near = 14 * far; S.fog.far = 34 * far; cam.near = Math.min(0.1, 0.08 * s); cam.far = 80 * far; cam.updateProjectionMatrix();
  sun.position.set(4, 7, 3).multiplyScalar(far); Object.assign(sun.shadow.camera, { left: -e, right: e, top: e, bottom: -e, far: 30 * far }); sun.shadow.camera.updateProjectionMatrix();
}
const BACK = { workshop: ['#aeb2b0', '#868b88', '#fff6e8', 2, 1], desert: ['#d9b98c', '#b98a58', '#ffe2b0', 2.6, 0.85], night: ['#1b2229', '#2b3238', '#a9c0e6', 1.5, 0.6] };
function backdrop() { const pick = $('backdrop').value, id = pick !== 'auto' ? pick : TYPES[recipe.type].group === 'Wasteland' || recipe.purpose === 'wasteland' ? 'desert' : 'workshop', [sky, floor, light, power, env] = BACK[id]; S.background.set(sky); S.fog.color.set(sky); ground.material.color.set(floor); sun.color.set(light); sun.intensity = power; S.environmentIntensity = env; $('stage').dataset.tone = id; }
const lights = () => { for (const k of ['LightHead', 'LightTail', 'LightIndicator', 'LightBeacon']) mats[k].emissiveIntensity = show.lights ? (k === 'LightHead' ? 2.4 : 1.6) : 0.12; };
const wires = () => scene3.root.traverse((o) => { if (o.isMesh && !o.userData.w) { o.userData.w = 1; o.add(new THREE.LineSegments(new THREE.WireframeGeometry(o.geometry), new THREE.LineBasicMaterial({ color: '#000', transparent: true, opacity: 0.4 }))); } });
let timer; const later = () => { clearTimeout(timer); timer = setTimeout(() => { build(true); timer = setTimeout(build, 260); }, 12); }; // rough paint while dragging, the full thing when the hand rests
let hush; /** A line at the bottom, with one thing to do about it if there is one. */
const say = (t, label, act) => { $('msg').textContent = t; $('act').hidden = !label; $('act').textContent = label ?? ''; $('act').onclick = () => { $('toast').classList.remove('on'); act?.(); }; $('toast').classList.toggle('on', !!t); clearTimeout(hush); hush = setTimeout(() => $('toast').classList.remove('on'), label ? 9000 : 5000); };
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(recipe)); } catch { /* private window */ } host?.current(recipe); };
/** Every change goes through here. While a slider is dragged, only its first step lands in the undo list. */
const settle = () => { group = null; clearTimeout(timer); build(); sync(); }; // the hand is off the slider
let group = null; function change(fn, tag = null) { if (!tag || tag !== group) { past.push(copy(recipe)); if (past.length > 200) past.shift(); future = []; } group = tag; recipe = copy(recipe); fn(recipe); store(); if (tag) { later(); sync(tag); } else { clearTimeout(timer); build(); sync(); } }
const step = (from, to) => { if (!from.length) return; to.push(copy(recipe)); recipe = from.pop(); group = null; store(); build(); sync(); };

// ---- controls -------------------------------------------------------------------------------------------------
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
/** Tabs: click, or arrow keys while one has the focus. */
function tabs(ids) { const pairs = ids.map((id) => [$(id), $($(id).getAttribute('aria-controls'))]), go = (b, focus) => { for (const [t, p] of pairs) { t.setAttribute('aria-selected', t === b); t.tabIndex = t === b ? 0 : -1; p.hidden = t !== b; } if (focus) b.focus(); }; pairs.forEach(([t], i) => { t.onclick = () => go(t); t.onkeydown = (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); go(pairs[(i + d + pairs.length) % pairs.length][0], true); } }; }); go(pairs[0][0]); return (id) => go($(id)); }
const left = tabs(['t-types', 't-garage']), right = tabs(['t-style', 't-shape', 't-paint', 't-waste', 't-out']);

// Pictures on the cards are drawn when they come into view, one at a time, and only when nothing else is going on.
const queue = [], idle = window.requestIdleCallback ?? ((f) => setTimeout(f, 60)); let drawing = false;
const pump = () => { const [img, r] = queue.shift() ?? []; if (!img) { drawing = false; return; } if (img.isConnected) try { img.src = thumb(r); } catch (e) { console.warn(e); } idle(pump, { timeout: 1500 }); };
const seen = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { seen.unobserve(e.target); queue.push([e.target, e.target.recipe]); } if (queue.length && !drawing) { drawing = true; idle(pump, { timeout: 1500 }); } }, { rootMargin: '120px' });
const card = (name, r, onclick) => { const img = el('img', { alt: '', recipe: r }), b = el('button', { className: 'card', onclick }, img, el('span', { textContent: name })); seen.observe(img); return b; };

const cards = [], chips = [], sections = [];
const put = (o, r) => { for (const k in o) delete o[k]; Object.assign(o, copy(r)); }, homely = (k) => ({ type: k, era: TYPES[k].home ?? '80s', purpose: 'civilian', seed: 0, set: {} });
for (const g of ['Wasteland', ...new Set(Object.values(TYPES).map((t) => t.group).filter((x) => x !== 'Wasteland'))]) {
  const box = el('div', { className: 'cards' }); for (const [id, t] of Object.entries(TYPES)) if (t.group === g) { const b = card(t.label, homely(id), () => change((r) => { r.type = id; if (t.home) r.era = t.home; r.set = {}; delete r.paint; })); cards.push([b, id, (t.label + ' ' + g + ' ' + id).toLowerCase()]); box.append(b); }
  const s = el('details', { open: true }, el('summary', { textContent: g }), box); sections.push([s, box]); $('picks').append(s);
}
$('find').oninput = () => { const q = $('find').value.trim().toLowerCase().split(/\s+/); let n = 0; for (const [b, , words] of cards) { b.hidden = !q.every((w) => words.includes(w)); n += !b.hidden; } for (const [s, box] of sections) { s.hidden = [...box.children].every((b) => b.hidden); if (q[0]) s.open = true; } $('nothing').hidden = n > 0; };
$('find').onkeydown = (e) => { if (e.key === 'Enter') cards.find(([b]) => !b.hidden)?.[0].click(); if (e.key === 'Escape') { $('find').value = ''; $('find').oninput(); $('find').blur(); } };
const picker = (title, table, key, into, id) => { const box = el('div', { className: 'set' }); for (const [v, t] of Object.entries(table)) { const b = el('button', { textContent: t.label, onclick: () => change((r) => { r[key] = v; if (key === 'era') { r.set = {}; delete r.paint; } }) }); chips.push([b, key, v]); box.append(b); } $(into).append(el('fieldset', { id }, el('legend', { textContent: title }), box)); };
picker('Era', ERAS, 'era', 'eras', 'p-Era'); picker('Job', PURPOSES, 'purpose', 'jobs', 'p-Job');

const selects = [], choose = (into, title, names) => { const box = el('div', { className: 'two' }), f = el('fieldset', {}, el('legend', { textContent: title }), box); for (const [k, name] of Object.entries(names)) { const s = el('select', { id: 'o-' + k, onchange: () => change((r) => { r.set[k] = s.value; }) }, ...Object.entries(OPTIONS[k]).map(([v, t]) => el('option', { value: v, textContent: t }))), l = el('label', { textContent: name }, s); box.append(l); selects.push([k, s, l, f]); } $(into).append(f); };
choose('options', 'Face', { lamps: 'Headlamps', grille: 'Grille', bumper: 'Bumpers', trim: 'Trim' });
choose('options', 'Body', { rim: 'Wheels', mirror: 'Mirrors', top: 'Roof', topper: 'On the roof', scoop: 'Hood scoop', wing: 'Spoiler', spare: 'Spare wheel' });
choose('options', 'Truck', { load: 'Truck body', cargo: 'Cargo', front: 'Cab front', visor: 'Sun visor', stack: 'Exhaust', fuel: 'Fuel tanks', locker: 'Lockers', gear: 'Behind the cab' });
choose('options', 'Equipment', { current: 'Current from', under: 'Under the floor' });
choose('colours', 'Colour scheme', { livery: 'Markings', duo: 'Second colour', stripes: 'Stripes' });
const flags = []; for (const [k, name] of Object.entries({ tyres: 'Tyres', shell: 'Shell', armour: 'Armour', ram: 'Ram', spikes: 'Spikes', blower: 'Blower', pipes: 'Exhaust', aerials: 'Aerials' })) { // few choices each, so all of them in sight
  const box = el('div', { className: 'set' }); for (const [v, t] of Object.entries(OPTIONS[k])) { const b = el('button', { textContent: t, onclick: () => change((r) => { r.set[k] = v; }) }); flags.push([b, k, v]); box.append(b); } $('w-options').append(el('fieldset', { id: 'w-' + k }, el('legend', { textContent: name }), box)); }
const BARE = { tyres: 'road', shell: 'complete', armour: 'none', ram: 'none', spikes: 'none', blower: 'none', pipes: 'none', aerials: 'none', lift: 0, oversize: 1 };
$('weld').onclick = () => change((r) => { r.purpose = 'wasteland'; for (const k in BARE) delete r.set[k]; if (!r.set.topper || r.set.topper === 'none') delete r.set.topper; });
$('unweld').onclick = () => change((r) => { if (r.purpose === 'wasteland') r.purpose = 'civilian'; Object.assign(r.set, BARE); const d = TYPES[r.type]; if (d.aged) Object.assign(r.set, { condition: 100, dirt: 0 }); if (/harpoon|loot/.test(d.own?.topper ?? '') || /harpoon|loot/.test(r.set.topper ?? '')) r.set.topper = 'none'; });

const rows = [], groups = {}, PLACE = { Condition: 'age', lift: 'w-sliders', oversize: 'w-sliders' };
for (const [g, k, name, lo, hi, st] of CONTROLS) {
  const spot = PLACE[k] ?? PLACE[g], box = spot ? $(spot) : (groups[g] ??= $('sliders').appendChild(el('details', { open: g === 'Size' }, el('summary', { textContent: g }))));
  const set = (v) => { if (Number.isFinite(v)) change((r) => { r.set[k] = v; }, k); }, back = () => k in recipe.set && change((r) => { delete r.set[k]; });
  const range = el('input', { type: 'range', min: lo, max: hi, step: st, id: 's-' + k, oninput: () => set(+range.value), onchange: settle }), num = el('input', { type: 'number', step: st, min: lo, max: hi, id: 'n-' + k, onchange: () => { set(Math.min(+range.max, Math.max(+range.min, parseFloat(num.value)))); settle(); } });
  num.setAttribute('aria-label', name + (g === 'Condition' ? ' in percent' : k === 'windows' || k === 'oversize' ? '' : ' in metres'));
  const undo = el('button', { className: 'back', textContent: '↺', title: 'Reset', onclick: back }); undo.setAttribute('aria-label', 'Reset ' + name);
  const row = el('div', { className: 's' }, el('label', { htmlFor: 's-' + k, textContent: name, title: 'Double-click to reset', ondblclick: back }), undo, num, range); box.append(row); rows.push([k, row, range, num, (name + ' ' + g).toLowerCase(), !spot]);
}
$('reset').onclick = () => change((r) => { r.set = {}; });
function sift() { const q = $('seek').value.trim().toLowerCase(), only = $('only').checked, d = car?.design ?? {}; let n = 0; for (const [k, row, , , words, mine] of rows) { row.hidden = !(k in d) || (mine && ((q && !words.includes(q)) || (only && !(k in recipe.set)))); n += mine && !row.hidden; } for (const g of Object.values(groups)) { g.hidden = [...g.querySelectorAll('.s')].every((x) => x.hidden); if (q || only) g.open = true; } $('noslider').hidden = n > 0; }
$('seek').oninput = $('only').onchange = sift;
const field = (id, name, max, hint) => { const i = el('input', { id, maxLength: max, placeholder: hint, autocomplete: 'off', oninput: () => change((r) => { const v = legible(i.value, max); if (v) r[id] = v; else delete r[id]; }, id), onchange: settle }); return [i, el('label', { textContent: name }, i)]; };
const [text, textRow] = field('text', 'Lettering', 18, 'your company'), [number, numberRow] = field('number', 'Number', 6, 'from the seed'), ink = el('input', { type: 'color', id: 'ink', oninput: () => change((r) => { r.ink = ink.value; }, 'ink'), onchange: settle }), noInk = el('button', { id: 'noink', textContent: 'Automatic', onclick: () => change((r) => { delete r.ink; }) });
$('lettering').append(textRow, numberRow, el('label', { textContent: 'Lettering colour' }, ink), noInk);
const seed = el('input', { id: 'seed', type: 'number', min: 0, step: 1, onchange: () => change((r) => { r.seed = Math.max(0, Math.floor(+seed.value || 0)); }) }); $('jobs').append(el('label', { className: 'line', id: 'seedrow' }, 'Variation (0 is the pure design)', seed));

function sync(skip) {
  for (const [b, id] of cards) b.setAttribute('aria-pressed', recipe.type === id);
  for (const [b, k, id] of chips) b.setAttribute('aria-pressed', recipe[k] === id);
  const d = car?.design ?? {}, rail = !!TYPES[recipe.type].build; for (const id of ['p-Era', 'p-Job']) $(id).hidden = rail; // a wagon has neither
  $('w-none').hidden = !rail; $('w-all').hidden = rail; for (const [b, k, v] of flags) { b.setAttribute('aria-pressed', d[k] === v); b.closest('fieldset').hidden = !(k in d); }
  for (const [k, row, range, num] of rows) { if (k in d && k !== skip) { const [lo, hi] = limits(recipe.type, k); range.min = num.min = lo; range.max = num.max = hi; } row.classList.toggle('on', k in recipe.set); const v = k === skip ? recipe.set[k] : d[k]; if (v === undefined) continue; if (k !== skip) range.value = v; num.value = +v.toFixed(3); range.style.setProperty('--at', `${(100 * (range.value - range.min)) / (range.max - range.min)}%`); }
  for (const [k, s, l] of selects) { l.hidden = !(k in d); if (k in d) s.value = d[k]; } for (const f of new Set(selects.map((x) => x[3]))) f.hidden = [...f.querySelectorAll('label')].every((x) => x.hidden);
  if (!skip) sift(); seed.value = recipe.seed; if (!running) batchSync(); if (skip !== 'text') text.value = recipe.text ?? ''; if (skip !== 'number') number.value = recipe.number ?? ''; ink.value = recipe.ink ?? '#eae7dc'; noInk.setAttribute('aria-pressed', !recipe.ink); $('lettering').hidden = d.livery === 'plain'; $('undo').disabled = !past.length; $('redo').disabled = !future.length;
  if (skip) return; backdrop();
  const box = el('div', { className: 'set' }); for (const c of new Set(TYPES[recipe.type].paints ?? PAINTS[recipe.era])) { const b = el('button', { className: 'sw', title: c, onclick: () => change((r) => { r.paint = c; }) }); b.style.background = c; b.setAttribute('aria-label', 'Paint ' + c); b.setAttribute('aria-pressed', car?.colors.Paint === c); box.append(b); }
  const own = el('input', { type: 'color', id: 'own', value: car?.colors.Paint ?? '#888888', oninput: () => change((r) => { r.paint = own.value; }, 'paint'), onchange: settle }); own.setAttribute('aria-label', 'Own colour'); box.append(own);
  $('paint').replaceChildren(el('fieldset', {}, el('legend', { textContent: 'Paint' }), box));
}
$('dice').onclick = () => change((r) => { const any = (o) => { const k = Object.keys(o); return k[Math.floor(Math.random() * k.length)]; }; r.type = any(TYPES); r.era = TYPES[r.type].home && Math.random() < 0.6 ? TYPES[r.type].home : any(ERAS); r.purpose = Math.random() < 0.7 ? 'civilian' : any(PURPOSES); r.seed = 1 + Math.floor(Math.random() * 9999); r.set = {}; delete r.paint; });
$('next').onclick = () => change((r) => { r.seed += 1; }); $('undo').onclick = () => step(past, future); $('redo').onclick = () => step(future, past);
let mine = null; const peek = (on) => { if (on && !mine) { mine = recipe; const { type, era, purpose, seed: n } = recipe; recipe = { type, era, purpose, seed: n, set: {} }; clearTimeout(timer); build(); $('compare').setAttribute('aria-pressed', true); } else if (!on && mine) { recipe = mine; mine = null; build(); $('compare').setAttribute('aria-pressed', false); } };
$('compare').onpointerdown = () => peek(true); $('compare').onpointerup = $('compare').onpointerleave = $('compare').onpointercancel = $('compare').onblur = () => peek(false); $('compare').onkeydown = (e) => { if (/^( |Enter)$/.test(e.key)) { e.preventDefault(); peek(true); } }; $('compare').onkeyup = () => peek(false);
for (const [name, v] of Object.entries(VIEWS)) $('views').append(el('button', { textContent: name, onclick: () => { [orbit.yaw, orbit.pitch] = v; draw(); } }));
const toggles = {}; for (const [k, name] of Object.entries({ open: 'Open doors', parts: 'Pull apart', wire: 'Wireframe', lights: 'Lights on', turn: 'Turntable' })) { const b = toggles[k] = el('button', { textContent: name, onclick: () => { show[k] = !show[k]; b.setAttribute('aria-pressed', show[k]); if (k === 'open') openTo = show.open ? 1 : 0; else if (k === 'lights') lights(); else if (k !== 'turn') build(); draw(); } }); b.setAttribute('aria-pressed', false); $('show').append(b); }
try { $('backdrop').value = localStorage.getItem(KEY + '.backdrop') || 'auto'; } catch { /* private window */ } $('backdrop').onchange = () => { try { localStorage.setItem(KEY + '.backdrop', $('backdrop').value); } catch { /* private window */ } backdrop(); draw(); };

// ---- keyboard -------------------------------------------------------------------------------------------------
const KEYS = { r: ['R', 'Surprise me', () => $('dice').click()], v: ['V', 'Next variation', () => $('next').click()], d: ['D', 'Open doors', () => toggles.open.click()], x: ['X', 'Pull apart', () => toggles.parts.click()], w: ['W', 'Wireframe', () => toggles.wire.click()], l: ['L', 'Lights', () => toggles.lights.click()], t: ['T', 'Turntable', () => toggles.turn.click()], p: ['P', 'Save a picture', () => $('shoot').click()], '/': ['/', 'Search vehicles', () => { left('t-types'); $('find').select(); }], '?': ['?', 'This list', () => $('d-help').showModal()] };
$('keys').append(...[['Ctrl+Z / Ctrl+Y', 'Undo, redo'], ['Ctrl+S', 'Save to the garage'], ['Ctrl+E', 'Export'], ['C', 'Hold to compare'], ['1 to 6', 'Camera'], ...Object.values(KEYS)].flatMap(([k, t]) => [el('dt', { textContent: k }), el('dd', { textContent: t })]));
addEventListener('keydown', (e) => {
  if (document.querySelector('dialog[open]')) return; const key = e.key.toLowerCase(), typing = /TEXTAREA|SELECT/.test(e.target.tagName) || (e.target.tagName === 'INPUT' && !/range|checkbox|color/.test(e.target.type));
  if (e.ctrlKey || e.metaKey) { const f = { z: () => (e.shiftKey ? step(future, past) : step(past, future)), y: () => step(future, past), s: () => $('park').click(), e: () => $('glb').click() }[key]; if (f && !(typing && /[zy]/.test(key) && e.target.type !== 'number')) { e.preventDefault(); f(); } return; }
  if (typing || e.altKey) return; if (key === 'c') { if (!e.repeat) peek(true); return; } if (/^[1-6]$/.test(key)) { $('views').children[+key - 1]?.click(); return; } if (KEYS[key] && !e.repeat) { e.preventDefault(); KEYS[key][2](); }
});
addEventListener('keyup', (e) => { if (e.key.toLowerCase() === 'c') peek(false); }); addEventListener('blur', () => peek(false)); $('help-go').onclick = () => $('d-help').showModal();

// ---- garage ---------------------------------------------------------------------------------------------------
const SHED = KEY.replace('recipe', 'garage'), shed = () => { try { return JSON.parse(localStorage.getItem(SHED)) ?? []; } catch { return []; } }, shut = (list) => localStorage.setItem(SHED, JSON.stringify(list));
const garage = host?.garage ?? { list: async () => shed(), save: async (name, r) => shut([{ name, recipe: r }, ...shed().filter((g) => g.name !== name)]), remove: async (name) => shut(shed().filter((g) => g.name !== name)) };
let saved = [];
async function fillGarage() {
  try { saved = await garage.list(); } catch (e) { say('The garage could not be read: ' + e.message); return; } $('empty').hidden = saved.length > 0; $('t-garage').textContent = saved.length ? `Garage (${saved.length})` : 'Garage';
  $('parked').replaceChildren(...saved.map(({ name, recipe: r }) => { const bin = el('button', { className: 'bin', textContent: '×', title: 'Remove from the garage', onclick: async () => { try { await garage.remove(name); await fillGarage(); say(`${name} removed.`, 'Put it back', async () => { await garage.save(name, r); fillGarage(); }); } catch (e) { say('It could not be removed: ' + e.message); } } }); bin.setAttribute('aria-label', 'Remove ' + name); return el('div', { className: 'slot' }, card(name, r, () => change((o) => put(o, clean(r)))), bin); }));
}
const taken = () => { const n = $('n-name').value.trim(), hit = saved.find((g) => g.name.toLowerCase() === n.toLowerCase()); $('n-ok').disabled = !n; $('n-ok').textContent = hit ? 'Replace' : 'Save'; $('n-note').textContent = hit ? `${hit.name} is in the garage already. Replace puts this one in its place.` : ''; return hit; };
$('park').onclick = () => { const base = TYPES[recipe.type].label; let n = base; for (let i = 2; saved.some((g) => g.name === n); i++) n = `${base} ${i}`; $('n-name').value = n; taken(); $('d-name').showModal(); $('n-name').select(); }; $('n-name').oninput = taken; $('n-no').onclick = () => $('d-name').close();
$('d-name').querySelector('form').onsubmit = async (e) => { e.preventDefault(); const name = taken()?.name ?? $('n-name').value.trim(); if (!name) return; $('d-name').close(); try { await garage.save(name, copy(recipe)); await fillGarage(); say(`${name} is in the garage.`, 'Show', () => left('t-garage')); } catch (x) { say('It could not be saved: ' + x.message); } };

// ---- in and out -----------------------------------------------------------------------------------------------
$('lod').onchange = () => build();
$('recipe').onclick = async () => { const t = JSON.stringify(recipe); try { await navigator.clipboard.writeText(t); say('Recipe copied.'); } catch { $('paste').hidden = false; $('json').value = t; $('json').select(); say('Copy the recipe from the box.'); } };
$('load').onclick = () => { $('paste').hidden = !$('paste').hidden; if (!$('paste').hidden) $('json').focus(); };
const take = (r, words) => { change((o) => put(o, r)); say(words); };
$('apply').onclick = () => { try { take(clean(JSON.parse($('json').value)), 'Built from the recipe.'); $('paste').hidden = true; } catch (e) { say(e instanceof SyntaxError ? 'That is not valid JSON.' : e.message); } };
/** Every GLB from here carries its recipe, so a file can be opened again. */
const read = async (file) => { const b = await file.arrayBuffer(), v = new DataView(b); if (b.byteLength > 20 && v.getUint32(0, true) === 0x46546c67) { const r = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 20, v.getUint32(12, true)))).asset?.extras?.recipe; if (!r) throw new Error('That GLB was not made here, so there is no recipe in it.'); return clean(r); } const j = JSON.parse(new TextDecoder().decode(b)); return clean(j.recipe ?? j); };
let over = 0; addEventListener('dragenter', (e) => { if (e.dataTransfer?.types.includes('Files')) { over++; $('drop').hidden = false; } }); addEventListener('dragleave', () => { if (--over <= 0) { over = 0; $('drop').hidden = true; } }); addEventListener('dragover', (e) => e.preventDefault());
addEventListener('drop', async (e) => { e.preventDefault(); over = 0; $('drop').hidden = true; const f = e.dataTransfer.files[0]; if (!f) return; try { take(await read(f), `Opened ${f.name}.`); } catch (x) { say(x instanceof SyntaxError ? `${f.name} is neither a recipe nor a GLB.` : x.message); } });
const inFrame = !!self.claude?.use;
async function save(filename, data) {
  if (host) { const [p] = await host.save([{ name: filename, data: new Uint8Array(await data.arrayBuffer()) }]); say(`${filename} saved.`, 'Show in folder', () => host.reveal(p)); return; }
  if (inFrame) { const dl = await claude.use('downloads'); if (!dl) throw new Error('downloads are not available in this view.'); await dl.save({ filename, data }); say(`${filename}, ${size1(data.size)}.`); return; }
  const a = el('a', { href: URL.createObjectURL(data), download: filename }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); say(`${filename}, ${size1(data.size)}.`);
}
const size1 = (n) => (n > 1e6 ? (n / 1e6).toFixed(1) + ' MB' : (n / 1024).toFixed(0) + ' KB'), stamp = () => { const c = recipe; return `${c.type}_${c.era}_${c.seed}`; };
$('shoot').onclick = () => { R.render(S, cam); canvas.toBlob(async (b) => { try { await save(`${stamp()}.png`, b); } catch (e) { say('The picture was not saved: ' + e.message); } }, 'image/png'); };

// ---- export ---------------------------------------------------------------------------------------------------
const what = $('b-what'), count = $('b-count'), LODBOX = [0, 1, 2].map((l) => $('b-lod' + l)); let running = null;
function batchJobs() {
  const w = what.value, T = TYPES[recipe.type], n = Math.min(50, Math.max(1, Math.floor(+count.value || 1))), lods = LODBOX.flatMap((b, l) => (b.checked ? [l] : [])), age = Object.fromEntries(['condition', 'dirt'].filter((k) => k in recipe.set).map((k) => [k, recipe.set[k]]));
  if (w === 'this' || w === 'garage') return plan((w === 'this' ? [recipe] : saved.map((g) => clean(g.recipe))).flatMap((r) => Array.from({ length: n }, (_, i) => ({ ...r, seed: r.seed + i }))), { lods });
  return plan(Object.keys(TYPES).filter((k) => w === 'all' || TYPES[k].group === T.group).map((type) => ({ ...homely(type), set: age })), { seeds: Array.from({ length: n }, (_, i) => i), lods });
}
function batchSync() { const jobs = batchJobs(), files = jobs.length * (jobs[0]?.lods.length ?? 0), no = !LODBOX.some((b) => b.checked) ? 'Pick at least one detail level.' : 'The garage is empty.'; $('b-group').textContent = `All of “${TYPES[recipe.type].group}”`; $('b-sum').textContent = files ? `${jobs.length} vehicle${jobs.length > 1 ? 's' : ''}, ${files} GLB file${files > 1 ? 's' : ''}${files > 1 ? ' and a parts list' : ''}` : no; $('b-go').disabled = $('glb').disabled = !files && !running; $('b-go').textContent = files > 1 && !host ? 'Export as ZIP' : 'Export'; }
for (const e of [what, count, ...LODBOX]) e.oninput = batchSync;
$('glb').onclick = $('b-go').onclick = async () => {
  if (running) { running.stop = true; return; } const me = running = { stop: false }, jobs = batchJobs(), out = [], entries = [], one = jobs.length === 1 && jobs[0].lods.length === 1; for (const b of ['b-go', 'glb']) $(b).textContent = 'Stop'; $('b-bar').hidden = false; $('b-bar').max = jobs.length; let done = '', act;
  try {
    for (const [i, job] of jobs.entries()) {
      $('b-sum').textContent = `Building ${i + 1} of ${jobs.length}: ${job.name}`; $('b-bar').value = i; await new Promise((r) => setTimeout(r)); if (me.stop) throw new Error('stopped');
      const { files, entry } = make(job); entries.push(entry); if (host && !one) act = (await host.save(files))[0]; else for (const f of files) { out.push(one ? f : squeeze(f)); await new Promise((r) => setTimeout(r)); }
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
