import test from 'node:test'; import { deflateSync } from 'node:zlib'; import validator from 'gltf-validator';
import { assert, buildCar, toGLB, TYPES, types, others, rng, share } from './helpers.mjs';
import { png, unpng, crc } from '../core/png.js'; import { skin } from '../core/skin.js'; import { template, fromPicture, blueprint, paintable, gallery, RECT, SIZE } from '../core/art.js'; import { clean } from '../core/batch.js';
const at = (type, more) => ({ type, era: TYPES[type].home ?? '70s', seed: 0, set: {}, ...more }), same = (a, b) => Buffer.compare(Buffer.from(a), Buffer.from(b)) === 0;
/** Somebody else's PNG: any type and depth, any filter, packed by zlib. */
function foreign(w, h, type, deep, raw, { level = 6, strategy, extra = [] } = {}) {
  const chunk = (k, d) => { const b = Buffer.alloc(12 + d.length); b.writeUInt32BE(d.length); b.write(k, 4, 'latin1'); Buffer.from(d).copy(b, 8); b.writeUInt32BE(crc(b.subarray(4, 8 + d.length)), 8 + d.length); return b; }, ih = Buffer.alloc(13); ih.writeUInt32BE(w); ih.writeUInt32BE(h, 4); ih[8] = deep; ih[9] = type; const z = deflateSync(raw, { level, strategy });
  return new Uint8Array(Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), ...extra.map(([k, d]) => chunk(k, d)), chunk('IDAT', z.subarray(0, 40)), chunk('IDAT', z.subarray(40)), chunk('IEND', Buffer.alloc(0))]));
}
test('PNGs from anywhere are read right', () => {
  const r = rng(3), w = 61, h = 40, px = Uint8Array.from({ length: w * h * 4 }, (_, i) => ((i >> 2) % w < 30 ? (i * 3) & 255 : Math.floor(r() * 256))); assert.ok(same(unpng(png(w, h, px, 4)).rgba, px), 'our own');
  for (const o of [{ level: 0 }, { level: 9 }, { strategy: 4 }]) for (const f of [0, 1, 2, 3, 4]) { // stored, best, fixed tables; every filter
    const row = w * 4, raw = Buffer.alloc((row + 1) * h); for (let y = 0; y < h; y++) { raw[y * (row + 1)] = f; for (let x = 0; x < row; x++) { const a = x > 3 ? px[y * row + x - 4] : 0, b = y ? px[(y - 1) * row + x] : 0, c = x > 3 && y ? px[(y - 1) * row + x - 4] : 0, e = a + b - c, [q, s, t] = [a, b, c].map((v) => Math.abs(e - v)); raw[y * (row + 1) + 1 + x] = px[y * row + x] - [0, a, b, (a + b) >> 1, q <= s && q <= t ? a : s <= t ? b : c][f]; } }
    assert.ok(same(unpng(foreign(w, h, 6, 8, raw, o)).rgba, px), `filter ${f}, ${JSON.stringify(o)}`);
  }
  const one = (type, deep, bytes, extra) => [...unpng(foreign(2, 1, type, deep, Buffer.from([0, ...bytes]), { extra })).rgba];
  assert.deepEqual(one(3, 1, [0b01000000], [['PLTE', [9, 8, 7, 1, 2, 3]], ['tRNS', [0]]]), [9, 8, 7, 0, 1, 2, 3, 255]); assert.deepEqual(one(0, 4, [0x0f]), [0, 0, 0, 255, 255, 255, 255, 255]); assert.deepEqual(one(4, 8, [5, 6, 7, 8]), [5, 5, 5, 6, 7, 7, 7, 8]); assert.deepEqual(one(2, 16, [1, 0, 2, 0, 3, 0, 4, 0, 5, 0, 6, 0]), [1, 2, 3, 255, 4, 5, 6, 255]);
  const good = png(w, h, px, 4); for (const b of [new Uint8Array(3), good.slice(0, 900), new TextEncoder().encode('x'.repeat(99))]) assert.throws(() => unpng(b), /PNG/); for (let i = 0; i < 60; i++) { const b = good.slice(); b[50 + Math.floor(r() * (b.length - 60))] ^= 1 << (i % 8); try { unpng(b); } catch (e) { assert.match(e.message, /PNG|large/); } }
});

/** A different colour in every corner of every view, painted under the lines somebody forgot to hide. */
const COLOUR = (v, x, y) => [40 + v * 45, x < 0.5 ? 60 : 200, y < 0.5 ? 60 : 200];
function painted(car, { lines = true, back } = {}) {
  const t = unpng(template(car).data), B = blueprint(car.design), px = lines ? t.rgba : new Uint8Array(t.rgba.length); Object.keys(RECT).forEach((k, v) => { const [bx, by, bw, bh] = B[k]; for (let y = by; y < by + bh; y++) for (let x = bx; x < bx + bw; x++) { const o = (y * t.w + x) * 4; if (!px[o + 3]) px.set([...COLOUR(v, (x + 0.5 - bx) / bw, (y + 0.5 - by) / bh), 255], o); } });
  if (back) for (let o = 0; o < px.length; o += 4) if (!px[o + 3]) px.set([...back, 255], o); return png(t.w, t.h, px, 4);
}
const hang = (car, bytes) => { const p = fromPicture(bytes, car.design); gallery.files.set(p.id, p.data); return p; };
test('paint lands where it was painted, on every side and every detail level', () => {
  for (const type of ['gazik', 'van', 'tram', 'propplane', 'excavator', 'submarine']) {
    const base = buildCar(at(type)), { id } = hang(base, painted(base, { lines: false })); for (const lod of [0, 1, 2]) {
      const car = buildCar(at(type, { art: id, lod })), S = skin(car); let seen = 0, off = 0;
      for (const n of car.nodes) { if (/^(Wheel|Axle|Bogie|Coupler|Seat|Engine|Battery|Steering|Kit_)/.test(n.name)) continue; for (const m of ['Paint', 'Paint2']) { const g = n.prims[m]; if (g) for (let t = 0; t < g.idx.length; t += 3) {
        const [u, v] = [0, 1].map((a) => (g.uv[g.idx[t] * 2 + a] + g.uv[g.idx[t + 1] * 2 + a] + g.uv[g.idx[t + 2] * 2 + a]) / 3), k = Object.values(RECT).findIndex(([x, y, w, h]) => u > x && u < x + w && v > y && v < y + h); if (k < 0) continue; const [x, y, w, h] = Object.values(RECT)[k], a = (u - x) / w, b = (v - y) / h; if (Math.abs(a - 0.5) < 0.02 || Math.abs(b - 0.5) < 0.02) continue;
        const T = S[m], o = (Math.floor(v * T.h) * T.w + Math.floor(u * T.w)) * 3, want = COLOUR(k, a, b); seen++; if (want.some((c, i) => Math.abs(c - T.rgb[o + i]) > 6)) off++; } } }
      assert.ok(seen > 20 && off <= seen * (lod === 2 ? 0.03 : 0.02), `${type} LOD${lod}: ${off} of ${seen} faces have the wrong paint`);
    }
  }
});
test('lines left in the picture disappear, and a picture without transparency works too', () => {
  const car = buildCar(at('van')), clear = unpng(fromPicture(painted(car, { lines: false }), car.design).data).rgba; for (const [name, bytes] of [['lines', painted(car)], ['white behind', painted(car, { back: [255, 255, 255] })]]) { const p = fromPicture(bytes, car.design), q = unpng(p.data).rgba; assert.equal(p.flat, name !== 'lines'); let teal = 0, both = 0, off = 0; for (let i = 0; i < q.length; i += 4) { if (q[i + 3] && Math.abs(q[i] - 23) < 8 && Math.abs(q[i + 1] - 211) < 8) teal++; if (q[i + 3] && clear[i + 3]) { both++; if (Math.abs(q[i] - clear[i]) > 12) off++; } } assert.equal(teal, 0, name); assert.ok(both > 2e5 && off < both * 0.001, `${name}: ${off} of ${both}`); }
  { const t = unpng(template(car).data), px = t.rgba; for (let i = 0; i < px.length; i += 4) if (!px[i + 3]) px.set([200, 30, 30, 255], i); const p = fromPicture(png(t.w, t.h, px, 4), car.design); assert.ok(!p.flat); } // one colour poured over everything is paint
  assert.throws(() => fromPicture(template(car).data, car.design), /no paint/); assert.throws(() => fromPicture(png(300, 100, new Uint8Array(120000).fill(200), 4), car.design), /new template/);
});
test('rust goes over your paint, and a missing picture hurts nobody', () => {
  const base = buildCar(at('gazik')), { id } = hang(base, painted(base)), sum = (set) => { const t = skin(buildCar(at('gazik', { art: id, set }))).Paint; let n = 0; for (let i = 0; i < t.rgb.length; i += 3) if (t.rgb[i] > 60 && t.rgb[i + 1] < t.rgb[i] * 0.7 && t.rgb[i + 2] < t.rgb[i + 1]) n++; return n; }; assert.ok(sum({ condition: 10, dirt: 0 }) > sum({ condition: 100, dirt: 0 }) + 5000);
  assert.equal(clean(at('gazik', { art: id })).art, id); for (const bad of ['../../x', 'ABC', 5, id + '0']) assert.equal(clean(at('gazik', { art: bad })).art, undefined);
  const c = buildCar(at('gazik', { art: '0123456789abcdef' })); assert.deepEqual(toGLB(c).length, toGLB(c).length); skin(c);
});
test('painted vehicles export clean', async () => { const base = buildCar(at('gazik')), { id } = hang(base, painted(base)); for (const lod of [0, 2]) { const { issues, info } = await validator.validateBytes(toGLB(buildCar(at('gazik', { art: id, lod })))); assert.equal(issues.numErrors + issues.numWarnings, 0, JSON.stringify(issues.messages[0])); assert.ok(info.resources.some((r) => r.image?.width === SIZE >> lod)); } });
test('every vehicle that takes paint has room for it on its template', () => { for (const type of share([...types, ...others])) { const car = buildCar(at(type)); if (!paintable(car)) continue; const t = template(car), px = unpng(t.data).rgba; assert.ok(Math.max(t.w, t.h) <= 4100 && t.data.length < 1.5e6, `${type} ${t.w} ${t.h}`); let line = 0; for (let i = 0; i < px.length; i += 4) if (px[i + 3] && px[i] === 23) line++; assert.ok(line > 2000, `${type}: ${line}`); } });
