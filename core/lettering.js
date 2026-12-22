/** A small sign-painter's alphabet: strokes on a 4 x 6 grid, "xy xy xy" per line, "/" lifts the brush, "_" is one below the line. */
const G = {
  A: '00 05 16 36 45 40/03 43', B: '00 06 36 45 44 33 42 41 30 00/03 33', C: '45 36 16 05 01 10 30 41', D: '00 06 26 44 42 20 00', E: '40 00 06 46/03 33', F: '00 06 46/03 33', G: '45 36 16 05 01 10 30 41 43 23', H: '00 06/40 46/03 43', I: '00 06', J: '46 41 30 10 01',
  K: '00 06/46 03 40', L: '06 00 40', M: '00 06 23 46 40', N: '00 06 40 46', O: '10 30 41 45 36 16 05 01 10', P: '00 06 36 45 44 33 03', Q: '10 30 41 45 36 16 05 01 10/22 40', R: '00 06 36 45 44 33 03/23 40', S: '45 36 16 05 04 13 33 42 41 30 10 01', T: '06 46/26 20',
  U: '06 01 10 30 41 46', V: '06 20 46', W: '06 10 23 30 46', X: '00 46/06 40', Y: '06 23 46/23 20', Z: '06 46 00 40', 0: '10 30 41 45 36 16 05 01 10', 1: '04 26 20', 2: '05 16 36 45 44 00 40', 3: '05 16 36 45 44 33 13/33 42 41 30 10 01', 4: '30 36 02 42', 5: '46 06 03 33 42 41 30 10 01',
  6: '45 36 16 05 01 10 30 41 42 33 03', 7: '06 46 10', 8: '13 04 05 16 36 45 44 33 13 02 01 10 30 41 42 33', 9: '01 10 30 41 45 36 16 05 04 13 43', '-': '13 33', '.': '00 00', '&': '40 04 05 16 26 35 34 01 10 20 42', '/': '00 46', "'": '06 05', '!': '06 02/00 00', '+': '13 33/24 22',
};
for (const [k, base, more] of [['Ą', 'A', '40 3_ 4_'], ['Ć', 'C', '27 38'], ['Ę', 'E', '40 3_ 4_'], ['Ł', 'L', '02 24'], ['Ń', 'N', '27 38'], ['Ó', 'O', '27 38'], ['Ś', 'S', '27 38'], ['Ź', 'Z', '27 38'], ['Ż', 'Z', '27 27']]) G[k] = G[base] + '/' + more;
const GLYPHS = Object.fromEntries(Object.entries(G).map(([c, s]) => { const lines = s.split('/').map((l) => l.split(' ').map((q) => [+q[0], q[1] === '_' ? -1 : +q[1]])), seg = lines.flatMap((l) => l.slice(1).map((b, i) => [...l[i], ...b])); return [c, { seg, w: Math.max(...seg.flatMap((q) => [q[0], q[2]])) }]; }));
const GAP = 1.75, FAT = 0.56;

/** Only what the brush can paint. */
export const legible = (s, max = 18) => [...String(s ?? '').toUpperCase()].filter((c) => c === ' ' || Object.hasOwn(GLYPHS, c)).join('').replace(/\s+/g, ' ').trim().slice(0, max);
/** Text of cap height 1: { w, at(x, y) -> distance to the paint's edge, negative inside }. x from the left, y from the foot. */
export function lettering(text, fat = FAT) {
  let x = fat; const list = [], u = 1 / (6 + fat * 2); for (const c of legible(text, 40)) { if (c === ' ') { x += 2.6; continue; } const g = GLYPHS[c]; list.push([x - fat, x + g.w + fat, x, g.seg]); x += g.w + GAP; }
  const w = Math.max(0, x - GAP + fat) * u;
  return { w, at(px, py) { const X = px / u, Y = py / u - fat; let best = 9; for (const [a, b, o, seg] of list) { if (X < a - 1 || X > b + 1) continue; for (const [x0, y0, x1, y1] of seg) { const dx = x1 - x0, dy = y1 - y0, q = dx * dx + dy * dy, t = q ? Math.max(0, Math.min(1, ((X - o - x0) * dx + (Y - y0) * dy) / q)) : 0, e = Math.hypot(X - o - x0 - dx * t, Y - y0 - dy * t) - fat; if (e < best) best = e; } } return best * u; } };
}
