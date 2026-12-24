/**
 * What's painted on: a list of layers { chart, box: [a0, a1, b0, b1], at(a, b, side) -> distance (m, negative = paint), ink }.
 * a is z on the flanks and on top, x on nose and tail; b is y (x on top). `find` looks for flat metal big enough for a sign.
 */
import { lettering, legible } from './lettering.js'; import { rng } from './presets.js';

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const rect = (chart, a0, a1, b0, b1, ink, side) => ({ chart, side, box: [a0, a1, b0, b1], ink, at: (a, b) => Math.max(a0 - a, a - a1, b0 - b, b - b1) });
const disc = (chart, a0, b0, r, ink, side) => ({ chart, side, box: [a0 - r, a0 + r, b0 - r, b0 + r], ink, at: (a, b) => Math.hypot(a - a0, b - b0) - r });
/** Text centred on (a0, b0). It reads the right way round on both flanks, on the nose and on the tail; on top you read it from behind the car. */
function sign(chart, text, a0, b0, h, ink, side) {
  const t = lettering(text), w = t.w * h, over = /[ĄĆĘŃÓŚŹŻ]/i.test(text) ? h * 0.4 : 0, dir = (s) => (chart === 'side' ? -s : chart === 'rear' ? -1 : 1);
  if (chart === 'top') return { chart, box: [a0 - h / 2, a0 + h / 2, b0 - w / 2, b0 + w / 2], ink, at: (a, b) => t.at((b0 + w / 2 - b) / h, (a - a0 + h / 2) / h) * h };
  return { chart, side, box: [a0 - w / 2, a0 + w / 2, b0 - h / 2 - over, b0 + h / 2 + over], ink, at: (a, b, s) => t.at(((a - a0) * dir(s) + w / 2) / h, (b - b0 + h / 2) / h) * h };
}

const TRIO = { '20s': ['#e2d6b4', '#7a2a1c'], '30s': ['#e2d6b4', '#24476e'], '40s': ['#e2d6b4', '#7a2a1c'], '50s': ['#efe6cf', '#2f8f8c'], '60s': ['#e9e3d2', '#b3321f'], '70s': ['#e9d9a8', '#d98a1f', '#8c3a1c'], '80s': ['#1d1f22', '#c4252a', '#d98a1f'], '90s': ['#2fa3a0', '#d8406a', '#e4c23a'], '2000s': ['#c9ccce', '#1d1f22'], modern: ['#1d1f22', '#d5d8d9'] };

/** What 'From the job' means for this vehicle. */
export function schemeOf({ design: d, vehicle }) {
  if (d.livery !== 'auto') return d.livery; const text = legible(d.text), number = legible(d.number, 6);
  return vehicle ? vehicle.on === 'water' ? 'boat' : text || d.sign ? 'company' : vehicle.on === 'rail' ? 'railway' : vehicle.on === 'air' ? 'registration' : number ? 'number' : 'plain' : { taxi: 'checks', police: 'police', rescue: 'rescue', rally: 'racing', military: 'army' }[d.purpose] ?? (text ? 'company' : number ? 'number' : 'plain');
}

export function markings(car, find) {
  const d = car.design, isCar = !car.vehicle, r = rng((car.recipe.seed ?? 0) + 401), out = [], L = d.length;
  const digits = (n) => String(Math.floor(10 ** (n - 1) + r() * 9 * 10 ** (n - 1))), number = legible(d.number, 6), text = legible(d.text), ink = d.ink ?? 'auto';
  const kind = schemeOf(car);
  const add = (...q) => out.push(...q.filter(Boolean)), door = isCar ? ((n) => n && [n.min[2], n.max[2], n.min[1], n.max[1]])(car.at('Door_FL')) : null;
  const body = isCar && d.load && car.at('Box'), onDoor = body ? { range: [body.min[2], body.max[2]], bias: (body.min[2] + body.max[2]) / 2 / L, mid: (body.min[1] + body.max[1]) / 2 + 0.1 } : door && !d.panelVan && !d.load ? { whole: true, range: [door[0], door[1]], bias: (door[0] + door[1]) / 2 / L } : {}; // cars carry it on the front door, vans across the side, box trucks on the box
  /** A sign on the largest free metal; returns where it went. */
  const place = (s, max, o = {}) => { const t = lettering(s), look = (x) => find('side', t.w + 0.35, max * 1.28, { ...o, ...x }); let q = t.w && look(onDoor); if (t.w && (!q || q.h < 0.1)) q = look({}) ?? q; if (!q) return null; add(sign('side', s, q.a, q.b, q.h / 1.28, o.ink ?? ink)); return { ...q, w: t.w * q.h / 1.28 }; };
  const belt = isCar ? { y: Math.min(d.charY, d.cowlY - 0.1), rise: d.charRise } : ((q) => q && { y: q.b + q.h * 0.1, rise: 0 })(find('side', 6, 1.2));
  const line = (y0, y1, c) => belt && { chart: 'side', box: [-L, L, y0 - 0.15, y1 + 0.15], ink: c, at: (a, b) => { const q = b - belt.rise * (a / L); return Math.max(y0 - q, q - y1); } };
  const checks = (y, s = 0.075) => { if (belt) add(line(y - s, y + s, '#eceae2'), { chart: 'side', box: [-L, L, y - s * 1.5, y + s * 1.5], ink: '#17181a', at: (a, b) => { const q = b - belt.rise * (a / L) - y, u = a / s, k = Math.floor(u) + (q > 0 ? 1 : 0), e = Math.min(u - Math.floor(u), 1 - u + Math.floor(u)) * s; return Math.max(Math.abs(q) - s, (k & 1 ? -1 : 1) * Math.min(e, Math.abs(q))); } }); };

  if (kind === 'company') { const s = text || d.sign || 'TRANSPORT', p = place(s, isCar && !d.load && !d.panelVan ? 0.24 : 0.62, d.shape === 'school' ? { range: [-0.42 * L, 0.1 * L] } : {}); // clear of the STOP sign
    if (p) { add(rect('side', p.a - p.w / 2, p.a + p.w / 2, p.b - p.h * 0.62, p.b - p.h * 0.54, ink)); } if (number) { const q = find('rear', lettering(number).w + 0.4, 0.3); if (q) add(sign('rear', number, q.a, q.b, q.h * 0.75, ink)); } }
  if (kind === 'stripes' && belt) { const c = d.ink ? [d.ink] : TRIO[d.era] ?? TRIO['70s'], h = isCar ? 0.045 : 0.09; c.forEach((q, i) => add(line(belt.y - (i + 1) * h * 1.25, belt.y - i * h * 1.25 - h * 0.25, q))); if (text) place(text, 0.2); }
  if (kind === 'checks') { if (belt) checks(isCar ? belt.y - 0.06 : belt.y); const s = text || (isCar ? 'TAXI' : ''); if (s) place(s, isCar ? 0.2 : 0.4, { clear: belt && [belt.y - 0.22, belt.y + 0.1] }); if (number) add(sign('top', number, 0, 0, 0.5, ink)); }
  if (kind === 'blocks' && belt) { const h = isCar ? 0.15 : 0.3, s = h * 1.7, c = d.ink ?? '#1c4fa0'; add(line(belt.y - h * 2, belt.y, '#e8e337'), { chart: 'side', box: [-L, L, belt.y - h * 2.6, belt.y + h * 0.6], ink: c, at: (a, b) => { const q = b - belt.rise * (a / L) - (belt.y - h), u = a / s, k = Math.floor(u) + (q > 0 ? 1 : 0), e = Math.min(u - Math.floor(u), 1 - u + Math.floor(u)) * s; return Math.max(Math.abs(q) - h, (k & 1 ? -1 : 1) * Math.min(e, Math.abs(q))); } }); }
  if (kind === 'police') {
    const big = d.kind === 'fullsize' && /20s|30s|40|50|60|70/.test(d.era); if (!big && /90|2000|modern/.test(d.era)) add(line(belt.y - 0.27, belt.y - 0.21, d.ink ?? '#2c5fb0'));
    if (door) { const w = (door[1] - door[0]) * 0.8, s = text || 'POLICE', t = lettering(s), h = Math.min(0.17, w / t.w); add(sign('side', s, (door[0] + door[1]) / 2 - 0.02, Math.min(belt.y - 0.02, d.cowlY - 0.24), h, ink)); }
    add(sign('top', number || digits(2), car.roofZ - 0.3, 0, 0.42, ink));
  }
  if (kind === 'rescue') { place(text || 'RESCUE', d.panelVan || d.load ? 0.36 : 0.2); add(sign('top', number || digits(2), car.roofZ - 0.35, 0, 0.42, ink)); }
  if (kind === 'registration') { // behind the cabin, along the fuselage even when the tail rests on the ground
    const first = out.length; if (d.sign) place(d.sign, 0.42, { range: [-0.3 * L, 0.3 * L] }); if (number || d.numbered !== false) place(number || (d.matte ? digits(3) : `BIW-${digits(3)}`), 0.045 * L, { range: [-0.62 * L, -0.12 * L] });
    if (d.tilt) for (const q of out.slice(first)) { const [a0, a1, b0, b1] = q.box, a = (a0 + a1) / 2, b = (b0 + b1) / 2, c = Math.cos(d.tilt), s = Math.sin(d.tilt), e = (a1 - a0) / 2 * s, at = q.at; q.box = [a0, a1, b0 - e, b1 + e]; q.at = (x, y, side) => at(a + (x - a) * c + (y - b) * s, b - (x - a) * s + (y - b) * c, side); }
  } // nobody's real prefix: Bad Ideas Works
  if (kind === 'boat') { // her number on both bows, her name on the stern, or beside it where the stern is round
    const name = text || d.sign, no = number || (d.numbered === false ? '' : `BIW-${digits(2)}`); if (no) place(no, clamp(0.036 * L, 0.2, 0.7), { range: [0.08 * L, 0.47 * L], clear: [d.height * 0.3, 99], step: 0.35, bias: 0.3, mid: d.height * 0.16 }); if (name && d.tower) place(name, 0.6, { range: [-0.045 * L, 0.125 * L], clear: [0, d.height * 0.24], step: 0.35, bias: 0.04, mid: d.height * 0.38 }); else if (name && d.banner) place(name, 0.021 * L, { range: [-0.3 * L, 0.24 * L], clear: [-99, 0.02 * d.height], step: 0.35, bias: -0.02, mid: d.height * 0.09 }); else if (name && d.broadside) place(name, 0.026 * L, { range: [-0.18 * L, 0.18 * L], clear: [0, d.height * 0.2], mid: d.height * 0.34, ink: d.paint }); else if (name) { const q = find('rear', lettering(name).w + 0.5, 0.026 * L, { mid: d.height * 0.1 }); if (q) add(sign('rear', name, q.a, q.b, q.h * 0.75, ink)); else place(name, 0.026 * L, { range: [-0.47 * L, -0.12 * L], clear: [d.height * 0.3, 99], step: 0.35, bias: -0.32, mid: d.height * 0.08 }); }
  }
  if (kind === 'racing') { const n = number || digits(2), R0 = door && Math.min(0.24, (door[1] - door[0]) * 0.36), q = door ? { a: (door[0] + door[1]) / 2 + 0.03, b: d.cowlY - 0.05 - R0, h: R0 / 0.48 } : find('side', 1.05, 0.9); if (q) { const R = q.h * 0.48; add(disc('side', q.a, q.b, R, '#17181a'), disc('side', q.a, q.b, R * 0.93, '#efede4'), sign('side', n, q.a, q.b, Math.min(R * 1.05, (R * 1.5) / lettering(n).w), '#17181a')); } if (isCar) add(disc('top', car.roofZ - 0.35, 0, 0.36, '#efede4'), sign('top', n, car.roofZ - 0.35, 0, Math.min(0.4, 0.5 / lettering(n).w), '#17181a')); if (text) place(text, 0.13, { clear: q && [q.b - q.h / 2, q.b + q.h / 2] }); }
  if (kind === 'army') { if (door) add(sign('side', number || digits(5), (door[0] + door[1]) / 2, Math.min(d.cowlY - 0.2, d.charY + 0.02), 0.1, ink)); }
  if (kind === 'number') { const n = number || digits(3); place(n, 0.42); for (const c of ['front', 'rear']) { const q = find(c, lettering(n).w + 0.5, 0.3); if (q) add(sign(c, n, q.a, q.b, q.h * 0.72, ink)); } }
  if (kind === 'railway') {
    if (/tram|railbus/.test(d.shape)) { const n = number || digits(3); place(n, 0.26); for (const c of ['front', 'rear']) { const q = find(c, lettering(n).w + 0.4, 0.3); if (q) add(sign(c, n, q.a, q.b, q.h * 0.72, ink)); } }
    else if (/electric|diesel|steam|coach/.test(d.shape)) { const n = number || `${{ electric: 'E', diesel: 'D', steam: 'T', coach: 'B' }[d.shape]} ${digits(3)}`; place(n, d.shape === 'coach' ? 0.22 : 0.34); if (d.shape !== 'coach') for (const c of ['front', 'rear']) { const q = find(c, lettering(n).w + 0.4, 0.22); if (q) add(sign(c, n, q.a, q.b, q.h * 0.72, ink)); } }
    else if (!/handcar|minecart/.test(d.shape)) { // a wagon's papers, painted on its side
      const q = find('side', 2.6, 0.62, { bias: 0.3 }); if (q) { const h = q.h / 4, n = number || `${digits(2)} ${digits(4)}-${digits(1)}`, m = [n, `${(L * 1.15).toFixed(1)} T`, `${L.toFixed(1)} M`]; m.forEach((s, i) => { const t = lettering(s).w * h * 0.8, a0 = q.a, off = q.w * 0.46 - t / 2; add({ ...sign('side', s, 0, 0, h * 0.8, ink), box: [a0 - q.w / 2, a0 + q.w / 2, q.b + (1 - i) * h * 1.25 - h, q.b + (1 - i) * h * 1.25 + h], at: ((g) => (a, b, S) => g.at(a - a0 - S * off, b - q.b - (1 - i) * h * 1.25, S))(sign('side', s, 0, 0, h * 0.8, ink)) }); }); } }
    else if (number) place(number, 0.3);
  }
  return out;
}
