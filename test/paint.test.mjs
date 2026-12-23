import test from 'node:test'; import { inflateSync } from 'node:zlib'; import validator from 'gltf-validator';
import { assert, buildCar, toGLB, TYPES, types, others, sound, rng, share } from './helpers.mjs';
import { png } from '../core/png.js'; import { skin } from '../core/skin.js'; import { lettering, legible } from '../core/lettering.js'; import { markings } from '../core/livery.js'; import { damage } from '../core/wear.js';
const at = (type, more) => ({ type, era: TYPES[type].home ?? '70s', ...more }), INK = [255, 0, 255], isInk = (t, i) => t.rgb[i * 3] > 200 && t.rgb[i * 3 + 1] < 90 && t.rgb[i * 3 + 2] > 200;

test('our PNG files unpack to the same pixels', () => {
  const r = rng(4); for (const [w, h, f] of [[64, 48, () => 7], [257, 130, () => Math.floor(r() * 256)], [300, 300, (i) => (i * 7) >> 5 & 255], [1024, 512, (i) => (r() < 0.02 ? 200 : (i >> 9) & 255)], [1, 1, () => 9]]) {
    const src = Uint8Array.from({ length: w * h * 3 }, (_, i) => f(i)), b = Buffer.from(png(w, h, src)); let at = 8; const idat = []; while (at < b.length) { const n = b.readUInt32BE(at), k = b.toString('latin1', at + 4, at + 8); if (k === 'IDAT') idat.push(b.subarray(at + 8, at + 8 + n)); at += 12 + n; }
    const raw = inflateSync(Buffer.concat(idat)), out = new Uint8Array(src.length), row = w * 3; for (let y = 0; y < h; y++) for (let x = 0; x < row; x++) { const t = raw[y * (row + 1)], v = raw[y * (row + 1) + 1 + x]; out[y * row + x] = v + (t === 1 ? (x > 2 ? out[y * row + x - 3] : 0) : t === 2 ? (y ? out[(y - 1) * row + x] : 0) : 0); }
    assert.ok(Buffer.compare(Buffer.from(out), Buffer.from(src)) === 0, `${w}x${h}`);
  }
});
test('a clean plain car carries no texture', () => { const c = buildCar(at('sedan')); assert.ok(!skin(c)); assert.ok(toGLB(c).length < 700e3); });
test('signs read the right way round on both flanks', () => {
  for (const type of ['van', 'sedan', 'tram', 'boxtruck']) {
    const t = skin(buildCar(at(type, { text: 'LF7', ink: '#ff00ff', set: { livery: 'company' } }))).Paint, L = lettering('LF7');
    for (const [name, v0, v1] of [['left', 0.69, 0.98], ['right', 0.38, 0.67]]) {
      let x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1; const rows = {}; for (let y = Math.floor(v0 * t.h); y < v1 * t.h; y++) for (let x = 0; x < t.w; x++) if (isInk(t, y * t.w + x)) (rows[y] ??= []).push(x);
      const ys = Object.keys(rows).map(Number), gap = ys.findIndex((y, i) => i && y - ys[i - 1] > 1); for (const y of gap > 0 ? ys.slice(0, gap) : ys) { y0 = Math.min(y0, y); y1 = Math.max(y1, y); x0 = Math.min(x0, ...rows[y]); x1 = Math.max(x1, ...rows[y]); } // the line under the name comes after a gap
      const fit = (flip) => { let ok = 0; for (let j = 0; j < 20; j++) for (let i = 0; i < 40; i++) { const u = (i + 0.5) / 40, v = (j + 0.5) / 20, k = Math.floor(y0 + v * (y1 - y0 + 1)) * t.w + Math.floor(x0 + u * (x1 - x0 + 1)); ok += isInk(t, k) === L.at((flip ? 1 - u : u) * L.w, 1 - v) < 0; } return ok / 800; };
      assert.ok(fit(false) > 0.88 && fit(false) > fit(true) + 0.1, `${type} ${name}: ${fit(false).toFixed(2)} against ${fit(true).toFixed(2)} mirrored`);
    }
  }
  for (const n of buildCar(at('sedan')).nodes) if (n.prims.Paint && n.name === 'Door_FL') { const g = n.prims.Paint; let a = null; for (let i = 0; i < g.pos.length / 3; i++) if (g.uv[i * 2 + 1] > 0.69) { a ??= i; if (Math.abs(g.pos[i * 3 + 2] - g.pos[a * 3 + 2]) > 0.2) assert.ok((g.uv[i * 2] - g.uv[a * 2]) * (g.pos[i * 3 + 2] - g.pos[a * 3 + 2]) < 0, 'from the left you see the nose on the left'); } }
});
test('nothing hidden shares its paint with the outside', () => {
  for (const type of ['pickup', 'tipper', 'gondola', 'boxtruck', 'boxcar', 'sedan']) { const tris = []; for (const n of buildCar(at(type)).nodes) for (const m of ['Paint', 'Paint2']) { const g = n.prims[m]; if (g) for (let t = 0; t < g.idx.length; t += 3) { const c = [0, 0, 0]; for (let k = 0; k < 3; k++) { const i = g.idx[t + k]; c[0] += g.uv[i * 2] / 3; c[1] += g.uv[i * 2 + 1] / 3; c[2] += (g.pos[i * 3] + n.pivot[0]) / 3; } if (c[1] > 0.69) tris.push(c); } }
    const bad = tris.filter(([, , x]) => x < 0.1); assert.equal(bad.length, 0, `${type}: ${bad.length} faces of the far side on the left flank`); }
});
test('only letters we can paint get through', () => { assert.equal(legible('żółw <b>'), 'ŻÓŁW B'); assert.equal(legible('constructor{}'), 'CONSTRUCTOR'); assert.equal(legible(undefined), ''); assert.ok(lettering('').w === 0); });
test('damage only ever adds up', () => { for (let seed = 0; seed < 60; seed++) { let last = []; for (let q = 100; q >= 0; q -= 4) { const now = Object.entries(damage({ condition: q }, seed)).flatMap(([k, v]) => v.map((x) => k + x)); for (const x of last) assert.ok(now.includes(x), `${x} healed at ${q}, seed ${seed}`); if (q === 100) assert.equal(now.length, 0); last = now; } } });
test('wrecks are whole, stand on the ground and export clean', async () => {
  for (const [i, type] of share([...types, ...others].map((t, i) => [i, t]))) { const c = buildCar(at(type, { seed: i, lod: i % 3, text: 'Wrak', set: { condition: 0, dirt: 60 } })); sound(c, type); const low = c.bounds.min[1] + (c.design.draught ?? 0); assert.ok(low > -0.05 && low < (TYPES[type].build ? (i % 3 === 2 ? 0.045 : 0.04) : 0.02), `${type} stands at ${low}`);
    const { issues } = await validator.validateBytes(toGLB(c)); assert.equal(issues.numErrors + issues.numWarnings, 0, `${type}: ${JSON.stringify(issues.messages[0])}`); }
});
test('Polish accents are painted, not cut off', () => {
  const tall = (text) => { const c = buildCar(at('van')), all = markings({ design: { ...c.design, livery: 'company', text }, recipe: { ...c.recipe, text }, at: () => null, roofZ: 0 }, () => ({ a: 0, b: 1, w: 3, h: 0.5 })).filter((q) => q.chart === 'side'); assert.ok(all.length); return Math.max(...all.map((q) => q.box[3] - q.box[2])); };
  for (const [a, b] of [['Ś', 'S'], ['Ę', 'E'], ['Ż', 'Z']]) assert.ok(tall(a) > tall(b) * 1.3, `${a} ${tall(a)} ${tall(b)}`);
});
test('a name is painted on the vehicle, not above it, also when some of its paint lies below zero', () => {
  for (const lod of [0, 1, 2]) { const t = skin(buildCar(at('submarine', { lod }))), a = t?.Paint?.rgb ?? []; let light = 0; for (let i = 0; i < a.length; i += 3) if (a[i] + a[i + 1] + a[i + 2] > 540) light++; assert.ok(light > 60 / 4 ** lod, `LOD${lod}: ${light} light pixels on a dark boat`); }
});
