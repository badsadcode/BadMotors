// Contact sheets. node tools/sheet.mjs out.png "view:type:era[:purpose[:seed]] ..." [cols] [w] [h] [wire] [extra recipe json]   (LABEL=1 writes names on it)
import { createRequire } from 'node:module'; import { serve } from './serve.mjs'; import { mkdirSync } from 'node:fs'; import { TYPES } from '../core/presets.js';
const { chromium } = createRequire(import.meta.url)(process.env.PW ?? 'playwright');
mkdirSync('tools/out', { recursive: true });
const [out = 'tools/out/sheet.png', list = 'q:sedan:70s', cols = 3, w = 620, h = 380, wire = '', extra = '{}'] = process.argv.slice(2);
const port = 5200 + (process.pid % 700), srv = await serve(port), b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage();
p.on('pageerror', (e) => console.log('ERR', e.message)); p.on('console', (m) => m.type() === 'error' && console.log(m.text()));
await p.goto(`http://127.0.0.1:${port}/tools/sheet.html`); await p.waitForFunction('window.ready', null, { timeout: 15000 });
const items = list.split(' '), shots = [];
for (const it of items) {
  const [v, type, era, purpose, seed] = it.split(':');
  const st = await p.evaluate(([r, v, w, h, wire]) => { const s = shot(r, v, w, h, wire); return [s, R.domElement.toDataURL('image/jpeg', 0.92)]; }, [{ type, era, purpose: purpose || 'civilian', seed: +seed || 0, ...JSON.parse(extra) }, v, +w, +h, !!wire]);
  shots.push(st[1]); console.log(it, JSON.stringify(st[0]));
}
await p.setViewportSize({ width: cols * w, height: Math.ceil(items.length / cols) * h });
await p.setContent(`<style>body{margin:0;display:grid;grid-template-columns:repeat(${cols},${w}px)}img{display:block}div{position:relative}b{position:absolute;left:12px;top:9px;font:600 17px sans-serif;color:#1c1e1d}</style>` + shots.map((s, i) => { const [, t, e, p] = items[i].split(':'); return `<div><img src="${s}">${process.env.LABEL ? `<b>${TYPES[t].label}, ${e}${p ? ', ' + p : ''}</b>` : ''}</div>`; }).join(''));
await p.screenshot({ path: out }); await b.close(); srv.close();
