/** Batch export from the command line: `npm run batch -- --help`, or `badmotors batch --help` with the app. */
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs'; import { join, dirname } from 'node:path'; import { parseArgs } from 'node:util';
import './home.mjs'; /* finds the pictures painted on vehicles */ import { clean, plan, make, partsList } from '../core/batch.js'; import { TYPES, ERAS, PURPOSES } from '../core/presets.js';
export const HELP = `Builds many vehicles: one folder each, plus parts.csv and batch.json.

  npm run batch -- --types tipper,mixer --seeds 1-5 --lods 0,1,2 --out trucks
  npm run batch -- --group Construction --eras 70s,80s --condition 40
  npm run batch -- --recipes my-cars.json        a recipe, a list of them, or an earlier batch.json

  --types     names, separated by commas, or "all"
  --group     every type of a group, such as "Construction" or "On rails"
  --eras      default: each type's own era
  --purposes  ${Object.keys(PURPOSES).join(', ')}
  --seeds     3 or 1-5 or 1,4,9       --lods  0,1,2     --condition, --dirt  0 to 100
  --text, --number, --out (default: export)      --list  shows types and groups`;
const fail = (m) => { console.error(m); process.exit(1); }, names = (s, table, what) => s.split(',').map((x) => x.trim()).map((x) => (Object.hasOwn(table, x) ? x : fail(`Unknown ${what}: ${x}. Known: ${Object.keys(table).join(', ')}`)));
const num = (s, what, lo, hi) => { const n = Number(s); return s.trim() !== '' && Number.isInteger(n) && n >= lo && n <= hi ? n : fail(`${what} must be a whole number from ${lo} to ${hi}, not "${s}"`); };
const range = (s, what, hi) => [...new Set(s.split(',').flatMap((x) => { const m = x.match(/^\s*(\d+)-(\d+)\s*$/); if (!m) return [num(x, what, 0, hi)]; const a = num(m[1], what, 0, hi), b = num(m[2], what, a, Math.min(hi, a + 9999)); return Array.from({ length: b - a + 1 }, (_, i) => a + i); }))];
export function batch(argv) {
  let o; try { o = parseArgs({ args: argv, options: { ...Object.fromEntries(['types', 'group', 'eras', 'purposes', 'seeds', 'lods', 'condition', 'dirt', 'text', 'number', 'out', 'recipes'].map((k) => [k, { type: 'string' }])), help: { type: 'boolean', short: 'h' }, list: { type: 'boolean' } } }).values; } catch (e) { fail(e.message + '\n\n' + HELP); }
  if (o.list) { for (const g of new Set(Object.values(TYPES).map((t) => t.group))) console.log(`${g}: ${Object.entries(TYPES).filter(([, t]) => t.group === g).map(([k]) => k).join(', ')}`); process.exit(); }
  if (o.help || !(o.types || o.group || o.recipes)) { console.log(HELP); process.exit(o.help ? 0 : 1); }
  let recipes = [];
  if (o.recipes) { let j; try { j = JSON.parse(readFileSync(o.recipes, 'utf8')); recipes = (j.vehicles?.map((v) => v.recipe) ?? [j].flat()).map(clean); } catch (e) { fail(`${o.recipes}: ${e.message}`); } }
  const types = o.types === 'all' ? Object.keys(TYPES) : o.types ? names(o.types, TYPES, 'type') : []; if (o.group) { const g = Object.keys(TYPES).filter((k) => TYPES[k].group.toLowerCase() === o.group.toLowerCase()); if (!g.length) fail(`Unknown group: ${o.group}. See --list`); types.push(...g); }
  for (const type of new Set(types)) for (const era of o.eras && !TYPES[type].build ? names(o.eras, ERAS, 'era') : [TYPES[type].home ?? '80s']) for (const purpose of o.purposes && !TYPES[type].build ? names(o.purposes, PURPOSES, 'purpose') : ['civilian']) recipes.push(clean({ type, era, purpose }));
  for (const r of recipes) { for (const k of ['condition', 'dirt']) if (o[k] !== undefined) r.set[k] = num(o[k], k, 0, 100); Object.assign(r, clean({ ...r, text: o.text ?? r.text, number: o.number ?? r.number })); }
  const jobs = plan(recipes, { seeds: o.seeds && range(o.seeds, 'seeds', 1e9), lods: o.lods ? range(o.lods, 'lods', 2) : [0] }), out = o.out ?? 'export', entries = []; let size = 0;
  for (const [i, job] of jobs.entries()) { const { files, entry } = make(job); entries.push(entry); for (const f of files) { const p = join(out, f.name); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, f.data); size += f.data.length; } console.log(`${i + 1}/${jobs.length} ${job.name}: ${entry.lods.map((l) => l.triangles).join(' / ')} triangles`); }
  for (const f of partsList(entries)) writeFileSync(join(out, f.name), f.data);
  console.log(`${jobs.length} vehicles, ${(size / 1e6).toFixed(1)} MB in ${out}/`);
}
