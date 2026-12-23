/** PNG writer and reader without dependencies, so pictures work the same way in the browser and in Node. Writes 8-bit RGB, or RGBA with `ch` 4. */
const CRC = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
export const crc = (b) => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const LEN = [], DIST = []; // [base, extra bits] per code
{ let b = 3; for (let i = 0; i < 28; i++) { const e = i < 8 ? 0 : (i >> 2) - 1; LEN.push([b, e]); b += 1 << e; } LEN.push([258, 0]); b = 1; for (let i = 0; i < 30; i++) { const e = i < 4 ? 0 : (i >> 1) - 1; DIST.push([b, e]); b += 1 << e; } }
const lenCode = new Uint8Array(259), distCode = (d) => { let i = 0; while (i < 29 && DIST[i + 1][0] <= d) i++; return i; }; for (let l = 3; l < 259; l++) { let i = 0; while (i < 28 && LEN[i + 1][0] <= l) i++; lenCode[l] = i; }

/** Huffman code lengths, none longer than `max`. */
function lengths(freq, max) {
  for (let f = Array.from(freq); ; f = f.map((x) => (x ? (x >> 1) | 1 : 0))) {
    const L = new Uint8Array(f.length); let q = f.map((w, i) => ({ w, i })).filter((n) => n.w).sort((a, b) => a.w - b.w || a.i - b.i); if (!q.length) { L[0] = 1; return L; } if (q.length === 1) { L[q[0].i] = 1; return L; }
    const made = []; let a = 0, b = 0; const take = () => (b >= made.length || (a < q.length && q[a].w <= made[b].w) ? q[a++] : made[b++]);
    for (let n = q.length - 1; n > 0; n--) { const x = take(), y = take(); made.push({ w: x.w + y.w, x, y }); }
    let deep = 0; const walk = [[made.at(-1), 0]]; while (walk.length) { const [n, d] = walk.pop(); if (n.x) walk.push([n.x, d + 1], [n.y, d + 1]); else { L[n.i] = d; deep = Math.max(deep, d); } } if (deep <= max) return L;
  }
}
function codes(L) { const n = new Uint16Array(17), next = new Uint16Array(17), out = new Uint16Array(L.length); for (const l of L) if (l) n[l]++; for (let i = 1, c = 0; i < 17; i++) { c = (c + n[i - 1]) << 1; next[i] = c; } L.forEach((l, i) => { if (!l) return; let c = next[l]++, r = 0; for (let k = 0; k < l; k++) { r = (r << 1) | (c & 1); c >>= 1; } out[i] = r; }); return out; }

export function deflate(src) {
  let out = new Uint8Array(src.length + 1024), at = 0, acc = 0, bits = 0; const put = (v, n) => { acc |= v << bits; bits += n; while (bits >= 8) { out[at++] = acc & 255; acc >>>= 8; bits -= 8; } };
  const head = new Int32Array(1 << 15).fill(-1), prev = new Int32Array(src.length), N = src.length, key = (i) => ((src[i] * 0x9e5f + src[i + 1] * 0x6b43 + src[i + 2] * 0x2f1d + src[i + 3] * 0x51c7) >>> 3) & 32767;
  out[at++] = 0x78; out[at++] = 0x9c; let i = 0;
  do {
    const sym = [], lf = new Uint32Array(286), df = new Uint32Array(30); lf[256] = 1;
    while (i < N && sym.length < 120000) {
      let best = 0, from = 0; if (i + 4 < N) { const h = key(i), top = Math.min(258, N - i); for (let j = head[h], tries = 12; j >= 0 && i - j <= 32768 && tries--; j = prev[j]) { if (src[j + best] !== src[i + best]) continue; let l = 0; while (l < top && src[j + l] === src[i + l]) l++; if (l > best) { best = l; from = i - j; if (l === top) break; } } prev[i] = head[h]; head[h] = i; }
      if (best > 3) { sym.push(best | (from << 9)); lf[257 + lenCode[best]]++; df[distCode(from)]++; const end = i + best; for (i++; i < end; i++) if (best < 64 && i + 4 < N) { const h = key(i); prev[i] = head[h]; head[h] = i; } } else { sym.push(-1 - src[i]); lf[src[i]]++; i++; }
    }
    if (at + sym.length * 6 + 2000 > out.length) { const b = new Uint8Array(out.length * 2 + sym.length * 6); b.set(out); out = b; }
    const LL = lengths(lf, 15), DL = lengths(df, 15), lc = codes(LL), dc = codes(DL), cf = new Uint32Array(19); for (const l of LL) cf[l]++; for (const l of DL) cf[l]++; const CL = lengths(cf, 7), cc = codes(CL);
    put(i >= N ? 1 : 0, 1); put(2, 2); put(29, 5); put(29, 5); put(15, 4); for (const k of [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15]) put(CL[k], 3); for (const l of LL) put(cc[l], CL[l]); for (const l of DL) put(cc[l], CL[l]);
    for (const s of sym) if (s < 0) put(lc[-1 - s], LL[-1 - s]); else { const l = s & 511, d = s >>> 9, a = lenCode[l], b = distCode(d); put(lc[257 + a], LL[257 + a]); put(l - LEN[a][0], LEN[a][1]); put(dc[b], DL[b]); put(d - DIST[b][0], DIST[b][1]); }
    put(lc[256], LL[256]);
  } while (i < N);
  if (bits) put(0, 8 - bits); let a = 1, b = 0; for (let k = 0; k < N; k++) { a += src[k]; b += a; if ((k & 2047) === 2047) { a %= 65521; b %= 65521; } } a %= 65521; b %= 65521; for (const x of [b >> 8, b & 255, a >> 8, a & 255]) out[at++] = x; return out.subarray(0, at);
}

export function png(w, h, rgb, ch = 3) {
  const row = w * ch, raw = new Uint8Array((row + 1) * h), tmp = [0, 1, 2].map(() => new Uint8Array(row)); // each row takes whichever of three filters leaves the smallest numbers
  for (let y = 0; y < h; y++) {
    const o = y * row; let best = 0, low = Infinity; for (let f = 0; f < 3; f++) { let s = 0; const t = tmp[f]; for (let x = 0; x < row; x++) { const v = rgb[o + x], a = x >= ch ? rgb[o + x - ch] : 0, b = y ? rgb[o + x - row] : 0, q = (v - (f === 0 ? 0 : f === 1 ? a : b)) & 255; t[x] = q; s += q < 128 ? q : 256 - q; } if (s < low) { low = s; best = f; } }
    raw[y * (row + 1)] = best; raw.set(tmp[best], y * (row + 1) + 1);
  }
  const parts = [Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10)], chunk = (name, data) => { const b = new Uint8Array(12 + data.length), v = new DataView(b.buffer); v.setUint32(0, data.length); for (let i = 0; i < 4; i++) b[4 + i] = name.charCodeAt(i); b.set(data, 8); v.setUint32(8 + data.length, crc(b.subarray(4, 8 + data.length))); parts.push(b); };
  const ih = new Uint8Array(13), v = new DataView(ih.buffer); v.setUint32(0, w); v.setUint32(4, h); ih[8] = 8; ih[9] = ch === 4 ? 6 : 2; chunk('IHDR', ih); chunk('IDAT', deflate(raw)); chunk('IEND', new Uint8Array(0));
  const out = new Uint8Array(parts.reduce((s, p) => s + p.length, 0)); let p = 0; for (const q of parts) { out.set(q, p); p += q.length; } return out;
}

/** Unpacks a zlib stream. `size` is what must come out: more is an error, not more memory. */
export function inflate(src, size) {
  const out = new Uint8Array(size), bad = () => { throw new Error('This PNG is damaged.'); }; let at = 2, acc = 0, bits = 0, p = 0;
  const get = (n) => { while (bits < n) { if (at >= src.length) bad(); acc |= src[at++] << bits; bits += 8; } const v = acc & ((1 << n) - 1); acc >>>= n; bits -= n; return v; };
  const table = (L) => { const t = new Int32Array(1 << 15).fill(-1), c = codes(L); L.forEach((l, i) => { if (l) for (let k = c[i]; k < 32768; k += 1 << l) t[k] = (i << 4) | l; }); return t; }; // every 15 bits that can follow, and what they mean
  const sym = (t) => { while (bits < 15 && at < src.length) { acc |= src[at++] << bits; bits += 8; } const v = t[acc & 32767]; if (v < 0 || (v & 15) > bits) bad(); acc >>>= v & 15; bits -= v & 15; return v >> 4; };
  for (let last = 0; !last; ) {
    last = get(1); const kind = get(2); if (kind === 3) bad();
    if (!kind) { get(bits & 7); const n = get(16); get(16); for (let i = 0; i < n; i++) { if (p >= size) bad(); out[p++] = get(8); } continue; }
    let LL = new Uint8Array(288).fill(8, 0, 144).fill(9, 144, 256).fill(7, 256, 280).fill(8, 280), DL = new Uint8Array(30).fill(5);
    if (kind === 2) { const nl = get(5) + 257, nd = get(5) + 1, nc = get(4) + 4, CL = new Uint8Array(19), all = new Uint8Array(nl + nd); for (let i = 0; i < nc; i++) CL[[16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15][i]] = get(3); const ct = table(CL);
      for (let i = 0; i < all.length; ) { const s = sym(ct); if (s < 16) all[i++] = s; else { if (s === 16 && !i) bad(); const v = s === 16 ? all[i - 1] : 0, n = s === 16 ? 3 + get(2) : s === 17 ? 3 + get(3) : 11 + get(7); if (i + n > all.length) bad(); all.fill(v, i, i += n); } } LL = all.slice(0, nl); DL = all.slice(nl); }
    const lt = table(LL), dt = table(DL);
    for (;;) { const s = sym(lt); if (s < 256) { if (p >= size) bad(); out[p++] = s; continue; } if (s === 256) break; if (s > 285) bad(); const n = LEN[s - 257][0] + get(LEN[s - 257][1]), k = sym(dt); if (k > 29) bad(); const d = DIST[k][0] + get(DIST[k][1]); if (d > p || p + n > size) bad(); for (let i = 0; i < n; i++, p++) out[p] = out[p - d]; }
  }
  if (p < size) bad(); return out;
}

/** Any PNG a paint program writes -> { w, h, rgba }, eight bits each. Not the interlaced kind, which hardly anything still writes. */
export function unpng(b) {
  if (b.length < 45 || [137, 80, 78, 71, 13, 10, 26, 10].some((x, i) => b[i] !== x)) throw new Error('That is not a PNG picture.');
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength), w = v.getUint32(16), h = v.getUint32(20), deep = b[24], type = b[25], ch = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[type]; if (!w || !h || !ch || ![1, 2, 4, 8, 16].includes(deep)) throw new Error('This PNG is damaged.');
  if (b[28]) throw new Error('This PNG is interlaced. Save it without interlacing, please.'); if (w * h > 7e7) throw new Error(`This picture is too large: ${w} × ${h}.`);
  const idat = []; let pal = null, clear = null; for (let at = 8; at + 12 <= b.length; ) { const n = v.getUint32(at), k = String.fromCharCode(...b.subarray(at + 4, at + 8)), d = b.subarray(at + 8, at + 8 + n); if (k === 'IDAT') idat.push(d); if (k === 'PLTE') pal = d; if (k === 'tRNS') clear = d; if (k === 'IEND') break; at += 12 + n; }
  const z = new Uint8Array(idat.reduce((s, d) => s + d.length, 0)); let o = 0; for (const d of idat) { z.set(d, o); o += d.length; }
  const bpp = Math.max(1, (ch * deep) >> 3), row = Math.ceil((w * ch * deep) / 8), raw = inflate(z, (row + 1) * h), rgba = new Uint8Array(w * h * 4), cv = clear && type !== 3 ? new DataView(clear.buffer, clear.byteOffset, clear.byteLength) : null;
  let up = new Uint8Array(row); for (let y = 0; y < h; y++) {
    const f = raw[y * (row + 1)], q = raw.subarray(y * (row + 1) + 1, (y + 1) * (row + 1)); // undo the filter
    if (f) for (let x = 0; x < row; x++) { const l = x >= bpp ? q[x - bpp] : 0, u = up[x]; let s = l; if (f === 2) s = u; else if (f === 3) s = (l + u) >> 1; else if (f === 4) { const c = x >= bpp ? up[x - bpp] : 0, e = l + u - c, a = Math.abs(e - l), g = Math.abs(e - u), k = Math.abs(e - c); s = a <= g && a <= k ? l : g <= k ? u : c; } q[x] += s; } up = q;
    const one = (i) => (deep === 8 ? q[i] : deep === 16 ? (q[i * 2] << 8) | q[i * 2 + 1] : (q[(i * deep) >> 3] >> (8 - deep - ((i * deep) & 7))) & ((1 << deep) - 1)), eight = (x) => (deep === 16 ? x >> 8 : deep === 8 ? x : (x * 255) / ((1 << deep) - 1));
    for (let x = 0, t = y * w * 4; x < w; x++, t += 4) {
      if (type === 6 && deep === 8) { rgba[t] = q[x * 4]; rgba[t + 1] = q[x * 4 + 1]; rgba[t + 2] = q[x * 4 + 2]; rgba[t + 3] = q[x * 4 + 3]; continue; }
      const s = one(x * ch); if (type === 3) { rgba[t] = pal?.[s * 3] ?? 0; rgba[t + 1] = pal?.[s * 3 + 1] ?? 0; rgba[t + 2] = pal?.[s * 3 + 2] ?? 0; rgba[t + 3] = clear?.[s] ?? 255; continue; }
      const g = ch > 2 ? one(x * ch + 1) : s, c = ch > 2 ? one(x * ch + 2) : s; rgba[t] = eight(s); rgba[t + 1] = eight(g); rgba[t + 2] = eight(c); rgba[t + 3] = type >= 4 ? eight(one(x * ch + ch - 1)) : cv && s === cv.getUint16(0) && (ch === 1 || (g === cv.getUint16(2) && c === cv.getUint16(4))) ? 0 : 255;
    }
  }
  return { w, h, rgba };
}
