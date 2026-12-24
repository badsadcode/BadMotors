/**
 * How a machine moves. Nodes with `joint` move along or about their own pivot, between `min` and `max` from the pose they were built in:
 *   joint { axis, min, max }               turns, in radians: booms, buckets, a steering fork
 *   joint { axis, min, max, slide: true }  slides, in metres: forks up a mast, a hook on its rope
 * The rest follows by itself, so nobody has to steer it:
 *   aim: 'Rod_Arm'     one half of a ram (or of a stay rope); the two halves always point at each other
 *   hang: true         stays upright whatever carries it: what hangs from a crane
 *   stretch: 'Hook'    a rope that reaches down to that node
 * Pure numbers: the page, the tests and whoever writes this for a game can all read it here. Side views are [z, y].
 */
const X = [1, 0, 0];
export const turn = ([z, y], a) => [y * Math.sin(a) + z * Math.cos(a), y * Math.cos(a) - z * Math.sin(a)];
const within = (n, moves) => Math.min(n.joint.max, Math.max(n.joint.min, moves[n.name] ?? 0));

/** Where every node ends up beside the arm: `p` its pivot, `from` how far its parent has turned, `own` how far it turns itself. Turns to the left or right don't show from the side. */
export function place(car, moves = {}) {
  const by = Object.fromEntries(car.nodes.map((n) => [n.name, n])), out = {};
  const at = (n) => (out[n.name] ??= (() => {
    const up = by[n.parent]; if (!up) return { p: [n.pivot[2], n.pivot[1]], from: 0, own: 0 };
    const q = at(up), from = q.from + q.own, j = n.joint, s = j?.slide ? within(n, moves) : 0, [z, y] = turn([n.pivot[2] - up.pivot[2] + s * (j?.axis[2] ?? 0), n.pivot[1] - up.pivot[1] + s * (j?.axis[1] ?? 0)], from);
    return { p: [q.p[0] + z, q.p[1] + y], from, own: n.hang ? -from : j && !j.slide && j.axis[0] ? within(n, moves) : 0 };
  })());
  car.nodes.forEach(at); return out;
}
/** moves: { Boom: 0.2, … }. Returns what to do with each node that isn't at rest: { turn } about `axis`, { move } metres along it, or { stretch } as a scale along Y. */
export function pose(car, moves) {
  const rest = place(car), now = place(car, moves), out = {}, way = (q, a, b) => Math.atan2(q[b].p[0] - q[a].p[0], q[b].p[1] - q[a].p[1]), far = (q, a, b) => Math.hypot(q[b].p[0] - q[a].p[0], q[b].p[1] - q[a].p[1]);
  for (const n of car.nodes) {
    if (n.joint) out[n.name] = { [n.joint.slide ? 'move' : 'turn']: within(n, moves), axis: n.joint.axis };
    else if (n.aim) out[n.name] = { turn: way(now, n.name, n.aim) - way(rest, n.name, n.aim) - now[n.name].from, axis: X };
    else if (n.hang) out[n.name] = { turn: now[n.name].own, axis: X };
    else if (n.stretch) out[n.name] = { stretch: far(now, n.name, n.stretch) / far(rest, n.name, n.stretch) };
    else if (moves[n.name] !== undefined) out[n.name] = { [n.slide ? 'move' : 'turn']: moves[n.name], axis: (n.spin ?? n.hinge ?? n.slide)?.axis ?? X }; // a house, a roller, a wheel
  }
  return out;
}
/** A smooth loop through all the keys (Catmull-Rom). */
const glide = ({ beats, keys }, beat) => { const N = keys.length, u = (((beat / beats) % 1) + 1) % 1 * N, i = Math.floor(u), t = u - i, [a, b, c, d] = [-1, 0, 1, 2].map((q) => keys[(i + q + N) % N]); return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a))); };
/**
 * The working day of a machine. A node with `cycle` has as many key positions as all the others, one a beat, and the last leads back to the first;
 * one with `run` just keeps turning, that many radians a beat; one with `stride` { beats, keys } glides through its keys without stopping at any of them, again and again: legs. `amount` 0…1 blends between rest and work.
 */
export function cycle(car, beat, amount = 1) {
  const out = {}; for (const n of car.nodes) if (n.stride) out[n.name] = glide(n.stride, beat) * amount; else if (n.cycle) { const c = n.cycle, i = Math.floor(beat) % c.length, t = beat % 1, s = t * t * (3 - 2 * t); out[n.name] = (c[i] + (c[(i + 1) % c.length] - c[i]) * s) * amount; } else if (n.run) { const a = beat * n.run; out[n.name] = amount === 1 ? a : (a - Math.round(a / Math.PI / 2) * Math.PI * 2) * amount; } return out; // stopping takes the shortest way back
}
/** How deep a submarine is at this beat, from 0 on the surface to 1 at periscope depth, and which way she tips: 1 is nose down. Sixteen beats, like everything that moves on her. */
const DEPTH = [0, 0, 0.05, 0.3, 0.65, 0.92, 1, 1, 1, 1, 1, 0.9, 0.55, 0.2, 0, 0];
export function depth(beat) { const at = (b) => { const i = Math.floor(b) % 16, t = b % 1; return DEPTH[i] + (DEPTH[(i + 1) % 16] - DEPTH[i]) * t * t * (3 - 2 * t); }; return { down: at(beat), tip: at(beat + 0.25) - at(beat + 15.75) }; }
