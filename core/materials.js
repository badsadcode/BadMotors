/** Material slots: the same table feeds the preview and the GLB. A game repaints a car by changing `Paint`. */
export const MATS = {
  Paint: { color: '#888888', metalness: 0.25, roughness: 0.38, clearcoat: 1, clearcoatRoughness: 0.06 },
  Paint2: { color: '#eeeeea', metalness: 0.1, roughness: 0.4, clearcoat: 1, clearcoatRoughness: 0.08 },
  Glass: { color: '#10171a', metalness: 0, roughness: 0.04, transparent: true, opacity: 0.72 },
  GlassDark: { color: '#0c1113', metalness: 0, roughness: 0.05 },
  Chrome: { color: '#d3d6d8', metalness: 1, roughness: 0.16 }, Trim: { color: '#17181a', metalness: 0, roughness: 0.55 },
  Plastic: { color: '#2a2c2e', metalness: 0, roughness: 0.75 }, Rubber: { color: '#141414', metalness: 0, roughness: 0.9 },
  Rim: { color: '#b4b8bb', metalness: 0.85, roughness: 0.32 }, Interior: { color: '#2b2725', metalness: 0, roughness: 0.9 },
  Underbody: { color: '#0d0e0f', metalness: 0, roughness: 0.95 }, Mechanical: { color: '#5a5d60', metalness: 0.6, roughness: 0.55 },
  LightHead: { color: '#e9f0f2', metalness: 0.1, roughness: 0.08, emissive: '#ffffff', emissiveIntensity: 0.12 },
  LightTail: { color: '#a01212', metalness: 0, roughness: 0.15, emissive: '#ff1a10', emissiveIntensity: 0.12 },
  LightIndicator: { color: '#e07a12', metalness: 0, roughness: 0.15, emissive: '#ff8a10', emissiveIntensity: 0.12 },
  LightReverse: { color: '#e6e8e6', metalness: 0, roughness: 0.15 }, LightBeacon: { color: '#1c48d8', metalness: 0, roughness: 0.1, emissive: '#2050ff', emissiveIntensity: 0.35 },
  Canvas: { color: '#2b2b2c', metalness: 0, roughness: 0.95 }, Wood: { color: '#6a4527', metalness: 0, roughness: 0.6 },
  WoodPale: { color: '#a5824f', metalness: 0, roughness: 0.75 }, Cargo: { color: '#8a3a24', metalness: 0.1, roughness: 0.6 }, Gravel: { color: '#857f72', metalness: 0, roughness: 1 }, Sand: { color: '#b89a63', metalness: 0, roughness: 1 },
  Roof: { color: '#54585a', metalness: 0.1, roughness: 0.75 }, Coal: { color: '#131314', metalness: 0.1, roughness: 0.7 }, Hay: { color: '#b3984a', metalness: 0, roughness: 1 },
  Lining: { color: '#a79f8b', metalness: 0, roughness: 0.8 }, // walls of trams and coaches
  Plate: { color: '#e9e6da', metalness: 0, roughness: 0.6 },
};

/** One slot for one car: army paint has no clear coat. */
export const matOf = (car, k) => (car.design?.matte && /^Paint/.test(k) ? { ...MATS[k], metalness: 0, roughness: 0.82, clearcoat: 0 } : MATS[k]);
