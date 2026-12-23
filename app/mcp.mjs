/**
 * BadMotors for AI helpers: a Model Context Protocol server over stdin and stdout, one JSON message per line.
 * The tools do what the app does, on the same files, and `preview` sends back a picture.
 */
import { createInterface } from 'node:readline'; import { join, resolve, isAbsolute } from 'node:path';
import { buildCar } from '../core/car.js'; import { vehicleData } from '../core/glb.js'; import { clean, plan, make, partsList } from '../core/batch.js'; import { shot, VIEWS } from '../core/shot.js'; import { TYPES, ERAS, PURPOSES, CONTROLS, OPTIONS, limits } from '../core/presets.js';
import { garage, park, exportsDir, put, desk } from './home.mjs';

const RECIPE = { type: 'object', description: 'A vehicle. `set` overrides sliders and options; ask describe_vehicle what a type accepts. Anything left out comes from the type, era and job.', required: ['type', 'era'], properties: {
  type: { type: 'string', description: 'from list_vehicles' }, era: { type: 'string', enum: Object.keys(ERAS) }, purpose: { type: 'string', enum: Object.keys(PURPOSES), description: 'the job; default civilian' }, seed: { type: 'integer', minimum: 0, description: '0 is the pure design, any other number a small variation' },
  paint: { type: 'string', description: '#rrggbb' }, text: { type: 'string', description: 'lettering on the flanks, 18 characters' }, number: { type: 'string', description: 'number on the flanks, 6 characters' }, ink: { type: 'string', description: 'lettering colour, #rrggbb' }, art: { type: 'string', description: 'id of a picture somebody painted on it; keep it as it is' }, set: { type: 'object', description: 'for example {"length": 4.9, "lift": 0.4, "armour": "full", "condition": 35}', additionalProperties: { type: ['number', 'string'] } } } };
const LODS = { type: 'array', items: { type: 'integer', minimum: 0, maximum: 2 }, description: '0 = everything opens, 1 = closed, 2 = far away; default all three' }, FOLDER = { type: 'string', description: 'where to write; default the BadMotors exports folder' };
const facts = (car) => ({ triangles: car.stats.tris, parts: car.nodes.map((n) => n.name), vehicle: vehicleData(car), colour: car.colors.Paint });
/** Tell a caller what was wrong instead of quietly dropping it. */
function check(r) {
  if (!r || typeof r !== 'object') throw new Error('recipe must be an object with a type and an era.'); if (!Object.hasOwn(TYPES, r.type ?? '')) throw new Error(`There is no type called ${r.type}. list_vehicles has them all.`); if (!Object.hasOwn(ERAS, r.era ?? '')) throw new Error(`era must be one of ${Object.keys(ERAS).join(', ')}.`);
  const c = clean(r), bad = []; for (const k of Object.keys(r.set ?? {})) if (!(k in c.set)) { const o = OPTIONS[k], n = CONTROLS.some((q) => q[1] === k); bad.push(o ? `${k} must be one of ${Object.keys(o).join(', ')}` : n ? `${k} must be a number` : `there is no setting called ${k}`); }
  if (r.purpose && r.purpose !== c.purpose) bad.push(`purpose must be one of ${Object.keys(PURPOSES).join(', ')}`); if (r.paint && !c.paint) bad.push('paint must look like #aabbcc'); if (bad.length) throw new Error(bad.join('; ') + '.'); return c;
}
const levels = (l) => { const s = [...new Set(l ?? [0, 1, 2])]; if (!s.length || s.some((x) => ![0, 1, 2].includes(x))) throw new Error('lods must be some of 0, 1 and 2.'); return s; }, target = (f) => { if (!f) return exportsDir(); if (!isAbsolute(f)) throw new Error('folder must be an absolute path.'); return resolve(f); };

const TOOLS = {
  list_vehicles: { description: 'Every vehicle type by group, with the eras and jobs that can be combined with them.', read: true, input: {}, run: () => { const groups = {}; for (const [k, t] of Object.entries(TYPES)) (groups[t.group] ??= []).push({ type: k, name: t.label, home_era: t.home, ...(t.build && { note: 'era and job do not apply' }) }); return { groups, eras: Object.fromEntries(Object.entries(ERAS).map(([k, e]) => [k, e.label])), jobs: Object.keys(PURPOSES) }; } },
  describe_vehicle: { description: 'All sliders and options of one vehicle, with their range and present value.', read: true, input: { recipe: RECIPE }, need: ['recipe'], run: ({ recipe }) => { const r = check(recipe), car = buildCar(r), d = car.design; return { ...facts(car), sliders: Object.fromEntries(CONTROLS.filter(([, k]) => k in d).map(([g, k, name]) => { const [min, max] = limits(r.type, k); return [k, { name, group: g, min, max, value: +d[k].toFixed(3) }]; })), options: Object.fromEntries(Object.entries(OPTIONS).filter(([k]) => k in d).map(([k, o]) => [k, { value: d[k], choices: o }])) }; } },
  preview: { description: 'Builds a vehicle and returns a picture of it with its triangle count and parts. Look before you export.', read: true, input: { recipe: RECIPE, view: { type: 'string', enum: Object.keys(VIEWS), description: 'default front, a three-quarter view' }, lod: { type: 'integer', minimum: 0, maximum: 2 } }, need: ['recipe'], run: ({ recipe, view, lod = 0 }) => { const car = buildCar({ ...check(recipe), lod: levels([lod])[0] }); return { ...facts(car), image: shot(car, { view }) }; } },
  export_vehicle: { description: 'Writes game-ready GLB files, one per detail level, plus parts.csv and batch.json.', input: { recipe: RECIPE, lods: LODS, folder: FOLDER, seeds: { type: 'array', items: { type: 'integer', minimum: 0 }, maxItems: 200, description: 'one variation per seed; default just the seed in the recipe' } }, need: ['recipe'], run: ({ recipe, lods, folder, seeds }) => batch([recipe], lods, folder, seeds) },
  export_batch: { description: 'The same for many recipes at once, with one parts list for all of them.', input: { recipes: { type: 'array', items: RECIPE, minItems: 1, maxItems: 200 }, lods: LODS, folder: FOLDER }, need: ['recipes'], run: ({ recipes, lods, folder }) => batch(recipes, lods, folder) },
  list_garage: { description: 'The vehicles saved in the app, with their recipes.', read: true, input: {}, run: () => ({ garage: garage().map(({ name, recipe }) => ({ name, recipe })) }) },
  save_to_garage: { description: 'Saves a vehicle under a name; it appears in the app at once. A name already in use is refused unless replace is true.', input: { name: { type: 'string' }, recipe: RECIPE, replace: { type: 'boolean' } }, need: ['name', 'recipe'], run: ({ name, recipe, replace }) => { if (!replace && garage().some((g) => g.name.toLowerCase() === String(name).trim().toLowerCase())) throw new Error(`The garage already has a ${name}. Choose another name, or pass replace: true if the user wants it replaced.`); return { saved: park(name, check(recipe)) }; } },
  current_vehicle: { description: 'The vehicle on the screen of the app right now.', read: true, input: {}, run: () => desk.read('current') ?? { note: 'The app has not been opened yet.' } },
  show_in_app: { description: 'Puts a vehicle on the screen of the running app. The user can undo it.', input: { recipe: RECIPE }, need: ['recipe'], run: ({ recipe }) => { desk.write('show', check(recipe)); return { shown: true, note: 'It appears if the app is open.' }; } },
};
function batch(recipes, lods, folder, seeds) {
  const dir = target(folder), entries = [], jobs = plan(recipes.map(check), { seeds: seeds?.length ? [...new Set(seeds)] : undefined, lods: levels(lods) }); if (jobs.length > 200) throw new Error('At most 200 vehicles at a time.');
  const files = []; for (const j of jobs) { const m = make(j); entries.push(m.entry); files.push(...put(dir, m.files)); } const label = jobs.length === 1 ? join(jobs[0].name) : `batch_${new Date().toISOString().replace(/\D/g, '').slice(0, 14)}`; files.push(...put(dir, partsList(entries).map((f) => ({ ...f, name: join(label, f.name) }))));
  return { folder: dir, files, vehicles: entries.map((e) => ({ name: e.name, triangles: e.lods.map((l) => l.triangles) })) };
}

export function handle(q) {
  const { id, method, params = {} } = q, ok = (result) => ({ jsonrpc: '2.0', id, result }), no = (code, message) => ({ jsonrpc: '2.0', id, error: { code, message } });
  if (id === undefined || id === null) return null; // a notification
  if (method === 'initialize') return ok({ protocolVersion: ['2024-11-05', '2025-03-26', '2025-06-18'].includes(params.protocolVersion) ? params.protocolVersion : '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: 'badmotors', version: '0.2.0' }, instructions: 'Builds low-poly, game-ready vehicles from recipes. Start with list_vehicles, use describe_vehicle for the settings of a type, look at the result with preview, then export or save it to the garage. Lengths are metres.' });
  if (method === 'ping') return ok({}); if (method === 'tools/list') return ok({ tools: Object.entries(TOOLS).map(([name, t]) => ({ name, description: t.description, inputSchema: { type: 'object', properties: t.input, required: t.need ?? [], additionalProperties: false }, annotations: { readOnlyHint: !!t.read, destructiveHint: false, openWorldHint: false } })) });
  if (method !== 'tools/call') return no(-32601, 'Unknown method: ' + method); if (!Object.hasOwn(TOOLS, params.name)) return no(-32602, 'Unknown tool: ' + params.name);
  try { const args = params.arguments ?? {}, t = TOOLS[params.name]; for (const k of t.need ?? []) if (args[k] === undefined) throw new Error(`${k} is missing.`); const { image, ...rest } = t.run(args); return ok({ content: [...(image ? [{ type: 'image', data: Buffer.from(image).toString('base64'), mimeType: 'image/png' }] : []), { type: 'text', text: JSON.stringify(rest) }] }); }
  catch (e) { return ok({ content: [{ type: 'text', text: e.message }], isError: true }); }
}
export function serve() {
  const say = (o) => o && process.stdout.write(JSON.stringify(o) + '\n');
  createInterface({ input: process.stdin }).on('line', (l) => { if (!l.trim()) return; let q; try { q = JSON.parse(l); } catch { say({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Not JSON' } }); return; } if (!q || typeof q !== 'object' || Array.isArray(q)) { say({ jsonrpc: '2.0', id: null, error: { code: -32600, message: 'One request per line, please' } }); return; } say(handle(q)); });
}
