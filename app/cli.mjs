/** The command line: `badmotors …` next to the app, or `node app/cli.mjs …` in the repository. */
import { readFileSync, writeFileSync } from 'node:fs'; import { parseArgs } from 'node:util';
import { batch } from './batch.mjs'; import { serve } from './mcp.mjs'; import { garage, home, art } from './home.mjs'; import { buildCar } from '../core/car.js'; import { clean } from '../core/batch.js'; import { shot, VIEWS } from '../core/shot.js'; import { template, fromPicture } from '../core/art.js'; import { TYPES } from '../core/presets.js';
const HELP = `BadMotors

  badmotors batch --types tipper,crawler --seeds 1-5 --lods 0,1,2 --out trucks     many vehicles; batch --help shows the rest
  badmotors preview --type crawler --out crawler.png [--view side] [--job wasteland] [--era 70s] [--seed 3]
  badmotors preview --recipe car.json --out car.png     views: ${Object.keys(VIEWS).join(', ')}
  badmotors template --type gazik --out gazik.png        a blueprint to paint on, in any program that writes PNG
  badmotors paint --type gazik --picture gazik.png --out gazik.json     the painted one as a recipe, for preview and batch
  badmotors list       types and groups
  badmotors garage     what's saved in the app
  badmotors mcp        a server for AI helpers (Model Context Protocol over stdin and stdout)`;
const [cmd, ...args] = process.argv.slice(2);
try {
  if (cmd === 'mcp') serve(); else if (cmd === 'batch') batch(args); else if (cmd === 'list') batch(['--list']);
  else if (cmd === 'garage') { console.log(home()); for (const g of garage()) console.log(`  ${g.name}: ${TYPES[g.recipe.type].label}, ${g.recipe.era}`); }
  else if (/^(preview|template|paint)$/.test(cmd)) {
    const { values: o } = parseArgs({ args, options: Object.fromEntries(['type', 'era', 'job', 'seed', 'recipe', 'view', 'out', 'picture'].map((k) => [k, { type: 'string' }])) }); if (o.view && !VIEWS[o.view]) throw new Error('Unknown view: ' + o.view); if (!o.recipe && !Object.hasOwn(TYPES, o.type ?? '')) throw new Error('Which type? See: badmotors list');
    const j = o.recipe ? JSON.parse(readFileSync(o.recipe, 'utf8')) : { type: o.type, era: o.era ?? TYPES[o.type].home ?? '80s', purpose: o.job, seed: +o.seed || 0 }, car = buildCar(clean(j.recipe ?? j)), out = o.out ?? `${car.recipe.type}${{ template: '_template.png', paint: '.json' }[cmd] ?? '.png'}`;
    if (cmd === 'template') { const t = template(car); writeFileSync(out, t.data); console.log(`${out}: ${t.w} × ${t.h}`); }
    else if (cmd === 'paint') { if (!o.picture) throw new Error('Which picture? --picture painted.png'); const p = fromPicture(new Uint8Array(readFileSync(o.picture)), car.design); art.save(p.id, p.data); writeFileSync(out, JSON.stringify({ ...clean(j.recipe ?? j), art: p.id }, null, 1)); console.log(`${out}: wears ${o.picture}`); }
    else { writeFileSync(out, shot(car, { view: o.view })); console.log(`${out}: ${car.stats.tris} triangles, ${car.stats.nodes} parts`); }
  } else { console.log(HELP); if (cmd && !/^(-h|--help|help)$/.test(cmd)) process.exitCode = 1; }
} catch (e) { console.error(e.message); process.exitCode = 1; }
