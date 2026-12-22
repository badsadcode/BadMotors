// Drives the real page: clicks, sliders, undo, export. node tools/ui.mjs
import { createRequire } from 'node:module'; import { serve } from './serve.mjs'; import { readFile } from 'node:fs/promises'; import validator from 'gltf-validator';
const { chromium } = createRequire(import.meta.url)(process.env.PW ?? 'playwright'), srv = await serve(5192);
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 1280, height: 800 } }), errs = [];
p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
await p.route('**/three@0.170.0/build/*', async (r) => r.fulfill({ contentType: 'text/javascript', body: await readFile('node_modules/three/build/' + r.request().url().split('/').pop()) })); await p.route('**/fonts.g*', (r) => r.abort());
await p.goto('http://127.0.0.1:5192/'); const stats = () => p.textContent('#stats'); await p.waitForFunction(() => /triangles/.test(document.querySelector('#stats').textContent), null, { timeout: 20000 });
const log = (n, v) => console.log(n + ':', v); log('start', await stats()); await p.screenshot({ path: 'tools/out/ui1.png' });
await p.fill('#n-length', '5.2'); await p.press('#n-length', 'Enter'); await p.waitForTimeout(200); log('longer', await stats()); await p.click('#undo'); log('undo', await stats());
await p.click('text="Pickup"'); await p.click('text=1980s'); await p.click('text=Expedition'); await p.click('text=Open doors'); await p.waitForTimeout(2500); log('pickup', await stats());
const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#glb')]); const f = await dl.path(), rep = await validator.validateBytes(new Uint8Array(await readFile(f))); log('export', dl.suggestedFilename() + ' errors ' + rep.issues.numErrors);
await p.screenshot({ path: 'tools/out/ui2.png' }); await p.click('text=Open doors'); await p.click('text=Hatchback'); await p.click('text=Pull apart'); await p.waitForTimeout(1500); await p.screenshot({ path: 'tools/out/ui3.png' });
await p.click('text=Pull apart'); for (const [n, f] of [['Army truck 6×6', 'ui5'], ['Open 4×4', 'ui6'], ['Muscle car', 'ui7']]) { await p.click(`text="${n}"`); await p.waitForTimeout(500); log(n, await stats() + ' | era ' + await p.textContent('fieldset button[aria-pressed=true]:text-matches("^(19|20|Mod)")')); await p.screenshot({ path: `tools/out/${f}.png` }); }
await p.setViewportSize({ width: 400, height: 800 }); await p.waitForTimeout(600); await p.screenshot({ path: 'tools/out/ui4.png' }); log('phone overflow', await p.evaluate(() => document.documentElement.scrollWidth));
log('page errors', JSON.stringify(errs.filter((e) => !/ERR_FAILED/.test(e)))); await b.close(); srv.close();
