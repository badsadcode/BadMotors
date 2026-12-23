/** What age does to the parts themselves: lost hubcaps and mirrors, a dead lamp, a door from another car, flat tyres. Paint is skin.js. */
import { rng } from './presets.js';
const OTHER = ['#7a1f22', '#23395a', '#c9b98f', '#4a4d50', '#5b6b4d', '#d8d4c6', '#2f5a6a'];

/** Everything has its own breaking point, so turning the slider only ever adds damage. */
export function damage(d, seed = 0) {
  const w = 1 - (d.condition ?? 100) / 100, r = rng(seed * 7 + 9001), at = (lo, hi) => w > lo + r() * (hi - lo), side = r() < 0.5 ? 'L' : 'R', other = side === 'L' ? 'R' : 'L';
  const caps = ['FL', 'FR', 'RL', 'RR', 'ML', 'MR'].filter(() => at(0.22, 0.85)), out = { caps, drop: [], dark: [], odd: [], flat: [], glass: [] };
  if (at(0.4, 0.6)) out.odd.push([`Door_F${side}`, OTHER[Math.floor(r() * OTHER.length)]]); else r();
  if (at(0.62, 0.85)) out.odd.push(['Hood', '#5d5a55']); if (at(0.38, 0.65)) out.drop.push(`Mirror_${other}`); if (at(0.5, 0.75)) out.dark.push(`Headlight_${side}`); if (at(0.55, 0.85)) out.dark.push(`Taillight_${other}`);
  if (at(0.72, 0.92)) out.drop.push(r() < 0.5 ? 'Bumper_Front' : 'Bumper_Rear'); else r(); if (at(0.8, 0.95)) out.glass.push(`Window_F${other}`); if (at(0.7, 0.9)) out.flat.push(`Wheel_R${side}`); if (at(0.85, 0.98)) out.flat.push(`Wheel_F${other}`);
  return out;
}

export function batter({ M, nodes, d, lod }, hit, lift = 0) {
  const wrapped = d.bumper === 'body' || d.bumper === 'plastic', gone = new Set(hit.drop.filter((n) => !(wrapped && n.startsWith('Bumper')))); if (lod.open) hit.glass.forEach((n) => gone.add(n)); // a moulded bumper is part of the skin: take it off and there's a hole
  if (gone.size) M.f = M.f.filter((f) => !gone.has(f.part)); for (const f of M.f) if (/^Light/.test(f.mat) && hit.dark.includes(f.part)) f.mat = 'LensDead';
  if (!hit.flat.length) return;
  // a flat tyre: the bottom spreads, and that corner of the car comes down with it
  const drop = {}, corner = (id) => nodes.get(`Wheel_${id}`)?.pivot, F = corner('FL')[2], R = corner('RL')[2], half = Math.abs(corner('FL')[0]);
  for (const id of ['FL', 'FR', 'RL', 'RR']) drop[id] = hit.flat.includes(`Wheel_${id}`) ? d.wheelRadius * 0.13 : 0;
  const sink = (x, z) => { const t = Math.max(-0.4, Math.min(1.4, (z - R) / (F - R))), s = Math.max(-0.2, Math.min(1.2, (x / half + 1) / 2)); return (drop.FL * s + drop.FR * (1 - s)) * t + (drop.RL * s + drop.RR * (1 - s)) * (1 - t); }, own = new Map();
  for (const f of M.f) for (const v of f.v) if (/^Wheel_/.test(f.part ?? '')) own.set(v, [f.part, f.mat]); const alone = new Set(); for (const f of M.f) if (nodes.get(f.part)?.stands) for (const v of f.v) alone.add(v); // a bin behind the truck keeps its feet on the ground
  M.p.forEach((p, v) => { if (alone.has(v)) return; const o = own.get(v); if (!o) { p[1] -= sink(p[0], p[2]); return; } const q = nodes.get(o[0]).pivot, dy = drop[o[0].slice(6)] ?? sink(q[0], q[2]); if (o[1] === 'Rubber' && dy && p[1] < q[1]) { const floor = dy - lift, y = Math.max(floor, p[1]), k = Math.max(0, 1 - (y - floor) / (d.wheelRadius * 0.45)); p[0] += (p[0] - q[0]) * 0.22 * k; p[2] += (p[2] - q[2]) * 0.05 * k; p[1] = y; } p[1] -= dy; });
  for (const n of hit.flat) if (nodes.get(n)?.wheel) nodes.get(n).wheel.flat = true; // a game must not spin these
  for (const n of nodes.values()) if (n.name !== 'Body' && !n.stands) { const id = n.name.startsWith('Wheel_') ? n.name.slice(6) : null; n.pivot = [n.pivot[0], n.pivot[1] - (drop[id] ?? sink(n.pivot[0], n.pivot[2])), n.pivot[2]]; }
}
