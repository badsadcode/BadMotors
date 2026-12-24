/** Material slots: the same table feeds the preview and the GLB. A game repaints a car by changing `Paint`. */
export const MATS = {
  Paint: { color: '#888888', metalness: 0.25, roughness: 0.38, clearcoat: 1, clearcoatRoughness: 0.06 },
  Paint2: { color: '#eeeeea', metalness: 0.1, roughness: 0.4, clearcoat: 1, clearcoatRoughness: 0.08 },
  Glass: { color: '#10171a', metalness: 0, roughness: 0.04, transparent: true, opacity: 0.72 },
  GlassDark: { color: '#0c1113', metalness: 0, roughness: 0.05 },
  Chrome: { color: '#d3d6d8', metalness: 1, roughness: 0.16 }, Trim: { color: '#17181a', metalness: 0, roughness: 0.55 },
  Plastic: { color: '#2a2c2e', metalness: 0, roughness: 0.75 }, Rubber: { color: '#141414', metalness: 0, roughness: 0.9 },
  Rim: { color: '#b4b8bb', metalness: 0.85, roughness: 0.32 }, Interior: { color: '#2b2725', metalness: 0, roughness: 0.9 }, Leather: { color: '#8a4f2c', metalness: 0, roughness: 0.55 },
  Underbody: { color: '#0d0e0f', metalness: 0, roughness: 0.95 }, Mechanical: { color: '#5a5d60', metalness: 0.6, roughness: 0.55 },
  LightHead: { color: '#e9f0f2', metalness: 0.1, roughness: 0.08, emissive: '#ffffff', emissiveIntensity: 0.12 },
  LightTail: { color: '#a01212', metalness: 0, roughness: 0.15, emissive: '#ff1a10', emissiveIntensity: 0.12 },
  LightIndicator: { color: '#e07a12', metalness: 0, roughness: 0.15, emissive: '#ff8a10', emissiveIntensity: 0.12 },
  LightGreen: { color: '#128a3a', metalness: 0, roughness: 0.15, emissive: '#18e060', emissiveIntensity: 0.12 }, // an aircraft's right wing tip
  LightGlow: { color: '#2fb4e8', metalness: 0, roughness: 0.2, emissive: '#38c8ff', emissiveIntensity: 0.9 }, SolarBlue: { color: '#14264d', metalness: 0.4, roughness: 0.25 }, // things that hover, things that live off the sun
  LightReverse: { color: '#e6e8e6', metalness: 0, roughness: 0.15 }, LightBeacon: { color: '#1c48d8', metalness: 0, roughness: 0.1, emissive: '#2050ff', emissiveIntensity: 0.35 },
  Canvas: { color: '#2b2b2c', metalness: 0, roughness: 0.95 }, Wood: { color: '#6a4527', metalness: 0, roughness: 0.6 },
  WoodPale: { color: '#a5824f', metalness: 0, roughness: 0.75 }, Cargo: { color: '#8a3a24', metalness: 0.1, roughness: 0.6 }, Gravel: { color: '#857f72', metalness: 0, roughness: 1 }, Sand: { color: '#b89a63', metalness: 0, roughness: 1 },
  Scrap: { color: '#6d5240', metalness: 0.45, roughness: 0.78 }, // bare plate and pipe, long since brown
  Roof: { color: '#54585a', metalness: 0.1, roughness: 0.75 }, Coal: { color: '#131314', metalness: 0.1, roughness: 0.7 }, Hay: { color: '#b3984a', metalness: 0, roughness: 1 },
  Lining: { color: '#a79f8b', metalness: 0, roughness: 0.8 }, // walls of trams and coaches
  Seat: { color: '#6b3a2a', metalness: 0, roughness: 0.7 }, // brown leatherette, the only colour there was
  Fabric: { color: '#b4562a', metalness: 0, roughness: 0.95 }, // awnings and the sides of a pop-up roof
  Frame: { color: '#888888', metalness: 0.2, roughness: 0.45 }, // painted steel that needs no template: lattice, rims. It takes the machine's colour
  Bin: { color: '#2f4a38', metalness: 0, roughness: 0.7 }, // household green plastic
  LensDead: { color: '#1b1c1c', metalness: 0, roughness: 0.6 }, Plate: { color: '#e9e6da', metalness: 0, roughness: 0.6 },
  // boats
  Antifoul: { color: '#6b2620', metalness: 0, roughness: 0.75 }, DeckGreen: { color: '#3f5a4c', metalness: 0, roughness: 0.85 }, Tarred: { color: '#35261b', metalness: 0, roughness: 0.7 }, Tallow: { color: '#8f8468', metalness: 0, roughness: 0.85 }, Gilt: { color: '#c08f34', metalness: 0.55, roughness: 0.42 },
  BoxBlue: { color: '#1f4e79', metalness: 0.1, roughness: 0.6 }, BoxGreen: { color: '#2f6b4f', metalness: 0.1, roughness: 0.6 }, BoxGrey: { color: '#a3a8a6', metalness: 0.1, roughness: 0.6 }, BoxYellow: { color: '#c8921c', metalness: 0.1, roughness: 0.6 }, // containers, with Cargo
  Sailcloth: { color: '#ddd3b8', metalness: 0, roughness: 0.95 }, FlagBlack: { color: '#17171a', metalness: 0, roughness: 0.95 }, DeckGrey: { color: '#565e61', metalness: 0, roughness: 0.9 }, LifeOrange: { color: '#d9591c', metalness: 0, roughness: 0.5 }, Lantern: { color: '#f2d58c', metalness: 0, roughness: 0.35 }, Bronze: { color: '#a8813c', metalness: 0.9, roughness: 0.38 },
  Net: { color: '#2f6a58', metalness: 0, roughness: 1 }, Rope: { color: '#c2b189', metalness: 0, roughness: 1 }, LifeRed: { color: '#c8371c', metalness: 0, roughness: 0.5 }, Crate: { color: '#2d6f95', metalness: 0, roughness: 0.7 },
};

const hex = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16)), blend = (a, b, t) => '#' + hex(a).map((v, i) => Math.round(v + (hex(b)[i] - v) * t).toString(16).padStart(2, '0')).join('');
/** What age and dirt do to everything that isn't painted sheet metal: [colour, how far, extra roughness, loss of shine], once for age and once for dirt. */
const AGE = { Chrome: ['#8a6a4c', 0.55, 0.4, 0.35], Rim: ['#6d4429', 0.7, 0.5, 0.6], Mechanical: ['#5c3a24', 0.7, 0.3, 0.5], Trim: ['#5b5a56', 0.4, 0.3, 0], Plastic: ['#6a6862', 0.45, 0.2, 0], Rubber: ['#55524c', 0.35, 0.1, 0], Glass: ['#565a50', 0.3, 0.15, 0], GlassDark: ['#454840', 0.3, 0.2, 0], LightHead: ['#b9ab7a', 0.5, 0.3, 0], Canvas: ['#8c8468', 0.4, 0, 0], Wood: ['#6f675c', 0.55, 0.3, 0], WoodPale: ['#7d7568', 0.4, 0.2, 0], Cargo: ['#6e3f28', 0.5, 0.3, 0], Scrap: ['#5a3523', 0.5, 0.15, 0.5], Roof: ['#6b4b37', 0.45, 0.2, 0], Frame: ['#6b4b37', 0.45, 0.35, 0.3], Interior: ['#4c443a', 0.35, 0, 0], Lining: ['#7d6f55', 0.5, 0, 0], Plate: ['#9c927a', 0.4, 0.2, 0] };
const DUST = { Chrome: 0.35, Rim: 0.55, Mechanical: 0.5, Trim: 0.4, Plastic: 0.4, Rubber: 0.6, Glass: 0.45, GlassDark: 0.4, LightHead: 0.3, LightTail: 0.25, LightIndicator: 0.25, Canvas: 0.35, Fabric: 0.35, Wood: 0.3, Cargo: 0.35, BoxBlue: 0.35, BoxGreen: 0.35, BoxGrey: 0.35, BoxYellow: 0.35, Scrap: 0.35, Roof: 0.35, Frame: 0.4, Plate: 0.45, Underbody: 0.3, DeckGreen: 0.35, Net: 0.3, Rope: 0.35, LifeRed: 0.25, Sailcloth: 0.3, DeckGrey: 0.35, LifeOrange: 0.25, Tarred: 0.3, Gilt: 0.3, Crate: 0.35 };
/** A slot as this vehicle wears it: its own colour, its age, its dirt. Preview and export both ask here. */
export function worn(car, k) {
  const m = { ...matOf(car, k) }, d = car.design, w = 1 - (d.condition ?? 100) / 100, q = (d.dirt ?? 0) / 100; m.color = car.colors[k] ?? m.color; if (m.emissive && car.colors[k]) m.emissive = car.colors[k];
  if (w && AGE[k]) { const [c, t, r, s] = AGE[k]; m.color = blend(m.color, c, t * w); m.roughness = Math.min(1, m.roughness + r * w); m.metalness *= 1 - s * w; } if (q && DUST[k]) { m.color = blend(m.color, '#73624c', DUST[k] * q); m.roughness = Math.min(1, m.roughness + 0.5 * q); m.metalness *= 1 - 0.6 * q; }
  if (m.transparent) m.opacity = Math.min(0.93, m.opacity + 0.08 * w + 0.12 * q); return m;
}

/** One slot for one car: army paint has no clear coat. */
export const matOf = (car, k) => (car.design?.matte && /^Paint/.test(k) ? { ...MATS[k], metalness: 0, roughness: 0.82, clearcoat: 0 } : MATS[k]);
