/** PNG writer without dependencies, so textures go into a GLB the same way in the browser and in Node. 8-bit RGB. */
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

export function png(w, h, rgb) {
  const row = w * 3, raw = new Uint8Array((row + 1) * h), tmp = [0, 1, 2].map(() => new Uint8Array(row)); // each row takes whichever of three filters leaves the smallest numbers
  for (let y = 0; y < h; y++) {
    const o = y * row; let best = 0, low = Infinity; for (let f = 0; f < 3; f++) { let s = 0; const t = tmp[f]; for (let x = 0; x < row; x++) { const v = rgb[o + x], a = x > 2 ? rgb[o + x - 3] : 0, b = y ? rgb[o + x - row] : 0, q = (v - (f === 0 ? 0 : f === 1 ? a : b)) & 255; t[x] = q; s += q < 128 ? q : 256 - q; } if (s < low) { low = s; best = f; } }
    raw[y * (row + 1)] = best; raw.set(tmp[best], y * (row + 1) + 1);
  }
  const parts = [Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10)], chunk = (name, data) => { const b = new Uint8Array(12 + data.length), v = new DataView(b.buffer); v.setUint32(0, data.length); for (let i = 0; i < 4; i++) b[4 + i] = name.charCodeAt(i); b.set(data, 8); v.setUint32(8 + data.length, crc(b.subarray(4, 8 + data.length))); parts.push(b); };
  const ih = new Uint8Array(13), v = new DataView(ih.buffer); v.setUint32(0, w); v.setUint32(4, h); ih[8] = 8; ih[9] = 2; chunk('IHDR', ih); chunk('IDAT', deflate(raw)); chunk('IEND', new Uint8Array(0));
  const out = new Uint8Array(parts.reduce((s, p) => s + p.length, 0)); let p = 0; for (const q of parts) { out.set(q, p); p += q.length; } return out;
}
