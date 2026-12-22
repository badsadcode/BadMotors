// The whole builder as one HTML file that works from a double-click, with no network and no server. npm run standalone
import { build } from 'esbuild'; import { readFile, writeFile, mkdir } from 'node:fs/promises'; import { fileURLToPath } from 'node:url'; import path from 'node:path';
const root = fileURLToPath(new URL('..', import.meta.url)), at = (p) => path.join(root, p), read = (p) => readFile(at(p), 'utf8');
const js = (await build({ entryPoints: [at('app.js')], bundle: true, minify: true, write: false, format: 'esm', target: 'es2022', charset: 'utf8', legalComments: 'none', alias: { three: at('node_modules/three/build/three.module.js') } })).outputFiles[0].text;

/** The weights index.html asks Google for, in the two alphabets the page uses (Polish is in latin-ext). */
async function fonts() {
  let css = '';
  for (const [name, weights] of [['barlow', [400, 500]], ['barlow-semi-condensed', [500, 600]]]) for (const w of weights) {
    const dir = `node_modules/@fontsource/${name}/`, faces = (await read(`${dir}${w}.css`)).match(/@font-face\s*{[^}]*}/g);
    for (const face of faces) { const f = face.match(/files\/([\w-]+-latin(?:-ext)?-\d+-normal\.woff2)/)?.[1]; if (f) css += face.replace(/src:[^;]*;/, `src:url(data:font/woff2;base64,${(await readFile(at(dir + 'files/' + f))).toString('base64')}) format('woff2');`).replace(/\/\*.*?\*\//g, '') + '\n'; }
  }
  return css;
}
const swap = (s, from, to) => { if (s.split(from).length !== 2) throw new Error(`index.html changed: expected exactly one ${from}`); return s.replace(from, () => to); };
const licences = (await Promise.all([['three.js', 'three'], ['Barlow', '@fontsource/barlow'], ['Barlow Semi Condensed', '@fontsource/barlow-semi-condensed']].map(async ([n, p]) => `${n}\n\n${(await read(`node_modules/${p}/LICENSE`)).trim()}`))).join('\n\n----\n\n').replaceAll('--', '- -');
let html = await read('index.html'); const one = (re) => { const m = html.match(re); if (!m) throw new Error(`index.html changed: ${re} not found`); return m[0]; };
html = swap(html, one(/<link href="https:\/\/fonts[^>]*>\n/), '');
html = swap(html, one(/<script type="importmap">.*?<\/script>\n/), '');
html = swap(html, '<link rel="stylesheet" href="app.css">', `<style>\n${await fonts()}${await read('app.css')}</style>`);
html = swap(html, '<script type="module" src="app.js"></script>', `<script type="module">${js.replace(/<\/(script)/gi, '<\\/$1').replaceAll('<!--', '<\\!--')}</script>`);
html = swap(html, '</body></html>', `</body></html>\n<!-- Contains, with thanks:\n\n${licences}\n-->`);
await mkdir(at('dist'), { recursive: true }); await writeFile(at('dist/BadMotors.html'), html); console.log(`dist/BadMotors.html, ${(Buffer.byteLength(html) / 1e6).toFixed(2)} MB`);
