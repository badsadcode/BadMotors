/**
 * What an ordinary car needs to pull something: a ball behind the bumper, and one of the small trailers from hitched.js on it.
 * The trailer is drawn on a mesh of its own, exactly as it stands alone, then moved here: its body becomes the node `Trailer`,
 * which turns about the ball, and every other part gets `_T` behind its name, so nothing mixes with the car's own wheels and lamps.
 */
import { Mesh } from './mesh.js';
import { plainDesign, TYPES } from './presets.js';
import { tools } from './bodies.js';
import { BALL, utility, caravan, boat, hauler } from './hitched.js';

const PULLS = { trailer: ['cartrailer', utility], caravan: ['caravan', caravan], boat: ['boattrailer', boat], hauler: ['carhauler', hauler] };
const Y = [0, 1, 0], boxOn = ({ M, claim }) => (c, s, mat, part = 'Body', o) => claim(M.box(c, s, mat, {}, o), part);
const luma = (c) => { const n = parseInt(c.slice(1), 16); return (n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11; };

/** Does this part belong to the trailer and not to the car? */
export const isTowed = (name) => name === 'Trailer' || name === 'Barge' || name.endsWith('_T');

/** Call it last: the ball goes behind whatever sticks out of the tail. Cars are built standing on their own wheels and lifted later, so everything here is `lift` lower. */
export function hitch(k0, colors, floorY) {
  const { M, d, lod, node } = k0, lift = d.lift ?? 0, fine = lod.detail > 1, k = tools(k0, boxOn(k0), fine), y = BALL - lift;
  let tail = Infinity; for (const f of M.f) for (const v of f.v) if (M.p[v][1] < 0.95 - lift) tail = Math.min(tail, M.p[v][2]);
  const z = tail - 0.13, low = Math.min(floorY - 0.02, y - 0.1), ball = node('TowBall', 'Body', [0, y, z], { part: 'coupling', couple: 'tow ball' });
  if (lod.detail) { // a swan neck from under the floor; on a tall car it drops first
    k.tube([[0, floorY + 0.03, k0.Z.tail + 0.42], [0, low, k0.Z.tail + 0.2], [0, low, z + 0.07], [0, low + 0.05, z], [0, y - 0.01, z]], [0.028, 0.028, 0.026, 0.022, 0.017], 'Mechanical', ball, 7);
    if (fine) k.box([0.1, low + 0.03, tail + 0.05], [0.07, 0.07, 0.05], 'Plastic', ball); // the socket for the lights
  } k.tube([[0, y - 0.028, z], [0, y - 0.014, z], [0, y + 0.014, z], [0, y + 0.028, z]], [0.012, 0.03, 0.03, 0.012], 'Chrome', ball, 10);
  if (d.tow !== 'ball') pull(k0, colors, [0, -lift, z], ball);
  return { type: 'tow ball', at: [0, BALL, +z.toFixed(3)] };
}

/** A wide car's corners meet the front of a caravan sooner, so it may not turn as far. */
function pull({ M, d, lod, nodes, claim }, colors, [, dy, zb]) {
  const [type, draw] = PULLS[d.tow], own = new Map([['Body', { name: 'Body', parent: null, pivot: [0, 0, 0] }]]), T = new Mesh();
  const t = { M: T, d: plainDesign({ type, era: TYPES[type].home }), lod, nodes: own, claim, node: (name, parent, pivot, more = {}) => { if (!own.has(name)) own.set(name, { name, parent, pivot, ...more }); return name; } };
  const k = tools(t, boxOn(t), lod.detail > 1); draw(k);
  const dz = zb - k.couple.at[2], name = (p) => (!p || p === 'Body' ? 'Trailer' : p + '_T'), up = (p) => (/^(Jockey|Leg_.)$/.test(p) ? 0.2 : 0), move = (p, h) => [p[0], p[1] + dy + h, p[2] + dz]; // on the move the jockey wheel and the steadies are wound up
  for (const { joint, cycle, ...n } of own.values()) nodes.set(name(n.name), n.name === 'Body' ? { name: 'Trailer', parent: 'Body', pivot: [0, BALL + dy, zb], part: 'trailer', bend: { axis: Y, share: 1, max: d.width > 2 ? 0.9 : 1.1 } } : { ...n, name: name(n.name), parent: name(n.parent), pivot: move(n.pivot, up(n.name)) }); // nothing on it works while it is towed
  const light = luma(colors.Paint2) > 110, at = new Map(); // a caravan in a black second colour looks like a hearse
  for (const f of T.f) {
    const h = up(f.part), v = f.v.map((i) => { const id = i * 2 + (h ? 1 : 0); if (!at.has(id)) at.set(id, M.loose(move(T.p[i], h))); return at.get(id); });
    M.f.push({ ...f, v, part: name(f.part), mat: f.mat === 'Paint2' && !light ? 'Plate' : f.mat });
  }
}
