/**
 * Types give a car its bones, eras give it its clothes, purposes give it a job.
 * All sizes in metres. Every value here can be overridden by a recipe's `set`, which is what the sliders write.
 */
import { MODELS } from './models.js'; import { FLEET } from './fleet.js';
const base = {
  // bones
  length: 4.5, width: 1.74, height: 1.41, wheelbase: 2.65, frontOverhang: 0.82, clearance: 0.2,
  wheelRadius: 0.325, tyreWidth: 0.2, doors: 4, pillarB: -0.05, doorLean: 0.16,
  // side view
  noseY: 0.76, cowlY: 0.93, beltRearY: 0.96, tailY: 0.95, beltDip: 0.0, hoodArc: 0.14,
  screenBase: 0.5, screenRun: 0.62, rearBase: 0.12, rearRun: 0.5, roofPeak: 0.45, roofDropF: 0.05, roofDropR: 0.06, shortDeck: false,
  // plan view
  frontTaper: 0.08, rearTaper: 0.08, noseBow: 0.09, tailBow: 0.06, noseCorner: 0.2, tailCorner: 0.18,
  // sections
  sillTuck: 0.05, scallop: 0.014, shoulderIn: 0.05, shoulderH: 0.05, tumblehome: 0.25, beltLedge: 0.02, glassBow: 0.015, railRound: 0.05,
  roofCrown: 0.035, roofTaper: 0.06, hoodCrown: 0.03, hoodPeak: 0.008, hoodDome: 0.01, deckCrown: 0.02, screenBow: 0.14, rearBow: 0.12, screenCurve: 0.02, pillarLean: 0.02,
  // lines
  charY: 0.76, charRise: 0.02, charSharp: true, sill: 0.09, lampBottom: 0.56, lampTop: 0.69, bumperTop: 0.5,
  tailLampBottom: 0.62, tailLampTop: 0.79, rearBumperTop: 0.54, lampInner: 0.6, tailLampInner: 0.5, endLift: 0.03,
  noseLean: 0.04, noseRound: 0.02, tailLean: 0.05, tailRound: 0.02, noseDip: 0, tailDip: 0, fin: 0, round: 0,
  // wheels
  archGap: 0.04, archLip: 0.035, archSquare: 2.2, flareFront: 0.012, flareRear: 0.012, wheelInset: 0.02, crease: 32,
  // parts
  bumper: 'blade', lamps: 'rect', lampWrap: 0, tails: 'wide', grille: 'bars', mouth: 'slot', poptop: 'none', camper: 'none', awning: 'none', grilleBars: 5, rim: 'steel', trim: 'Chrome', pillarW: 0.05,
  mirror: 'box', handle: 'chrome', rubStrip: false, cladding: false, exhaust: 1,
  hood: 'none', cowl: 'none', scoop: 'none', stripes: 'none', wing: 'none', top: 'hard', cover: 'none', leather: 'none', spare: 'none',
  // for characters (models.js): how far the nose may drop below the wheel tops, where the engine sits, seats
  wedge: 0, engineAt: 'front', seats: 4, duo: 'none', topper: 'none', spear: 'none', skirts: 'none', tow: 'none', rack: 'none', bull: 'none', steps: 'none',
  // wasteland.js
  lift: 0, oversize: 1, tyres: 'road', shell: 'complete', armour: 'none', ram: 'none', spikes: 'none', blower: 'none', pipes: 'none', aerials: 'none',
};
/** Only trucks have these: `load` is the body on the chassis, the rest are bolt-ons. */
const truck = { aboard: 'none', cargo: 'none', fuel: 'none', stack: 'none', gear: 'none', locker: 'none', loadH: 0.5, front: 'none', visor: 'none' };

export const TYPES = {
  sedan: { label: 'Sedan' },
  coupe: { label: 'Coupe', doors: 2, length: 4.35, height: 1.31, wheelbase: 2.5, pillarB: -0.36, doorLean: 0.0, screenRun: 0.68, rearRun: 0.78, rearBase: 0.16, screenBase: 0.6, roofPeak: 0.38, tumblehome: 0.28, clearance: 0.17 },
  hatchback: { label: 'Hatchback', length: 3.95, wheelbase: 2.5, width: 1.68, height: 1.42, frontOverhang: 0.77, screenBase: 0.44, shortDeck: true, rearRun: 0.52, rearBase: 0.51, beltRearY: 0.97, tailY: 0.95, pillarB: -0.02, doorLean: 0.1, tails: 'tall', noseCorner: 0.18, tailCorner: 0.16, roofDropR: 0.07 },
  city: { label: 'City car', doors: 2, length: 3.35, wheelbase: 2.16, width: 1.52, height: 1.38, frontOverhang: 0.62, wheelRadius: 0.27, tyreWidth: 0.16, screenBase: 0.4, screenRun: 0.5, shortDeck: true, rearRun: 0.4, rearBase: 0.45, pillarB: -0.32, doorLean: 0, tails: 'tall', noseCorner: 0.16, tailCorner: 0.15, noseY: 0.74, cowlY: 0.9, beltRearY: 0.92, tailY: 0.9, charY: 0.7, lampBottom: 0.54, lampTop: 0.67, tumblehome: 0.2, frontTaper: 0.07 },
  estate: { label: 'Estate', length: 4.6, height: 1.44, shortDeck: true, rearRun: 0.24, rearBase: 0.9, roofDropR: 0.05, beltRearY: 0.99, tailY: 0.98, tails: 'tall', roofPeak: 0.5, doorLean: 0.1, tailCorner: 0.14 },
  suv: { label: 'SUV', length: 4.5, width: 1.88, height: 1.77, wheelbase: 2.7, clearance: 0.31, wheelRadius: 0.385, tyreWidth: 0.235, frontOverhang: 0.85, noseY: 0.98, cowlY: 1.12, beltRearY: 1.19, tailY: 1.16, charY: 0.97, lampBottom: 0.76, lampTop: 0.89, bumperTop: 0.66, tailLampBottom: 0.84, tailLampTop: 1.0, rearBumperTop: 0.68, shortDeck: true, rearRun: 0.24, rearBase: 0.82, screenBase: 0.46, screenRun: 0.52, tails: 'tall', cladding: true, archSquare: 2.6, doorLean: 0.08, tumblehome: 0.23, flareFront: 0.022, flareRear: 0.022, sill: 0.11 },
  offroader: { label: 'Off-roader', length: 4.15, width: 1.76, height: 1.86, wheelbase: 2.45, clearance: 0.34, wheelRadius: 0.38, tyreWidth: 0.235, frontOverhang: 0.72, noseY: 1.08, cowlY: 1.17, beltRearY: 1.18, tailY: 1.17, hoodArc: 0.3, charY: 0.98, lampBottom: 0.8, lampTop: 0.98, bumperTop: 0.68, tailLampBottom: 0.82, tailLampTop: 1.02, rearBumperTop: 0.66, shortDeck: true, rearRun: 0.06, rearBase: 0.8, screenBase: 0.42, screenRun: 0.24, tails: 'tall', noseBow: 0.03, tailBow: 0.02, noseCorner: 0.09, tailCorner: 0.09, noseLean: 0.01, noseRound: 0.005, tailLean: 0.015, frontTaper: 0.03, rearTaper: 0.02, tumblehome: 0.15, archSquare: 3.2, archGap: 0.075, cladding: true, roofDropF: 0.02, roofDropR: 0.02, roofPeak: 0.5, screenBow: 0.05, rearBow: 0.03, doorLean: 0.03, flareFront: 0.04, flareRear: 0.04, sill: 0.1, scallop: 0.006 },
  pickup: { label: 'Pickup', doors: 2, length: 5.0, width: 1.8, height: 1.68, wheelbase: 3.0, clearance: 0.28, wheelRadius: 0.36, tyreWidth: 0.23, frontOverhang: 0.82, noseY: 0.97, cowlY: 1.1, beltRearY: 1.12, tailY: 1.12, charY: 0.92, charRise: 0, lampBottom: 0.75, lampTop: 0.9, bumperTop: 0.64, tailLampBottom: 0.74, tailLampTop: 0.98, rearBumperTop: 0.6, screenBase: 0.52, screenRun: 0.48, cab: 1.36, rearRun: 0.12, tails: 'tall', tailLean: 0.01, tailRound: 0, tailBow: 0.02, tailCorner: 0.09, rearTaper: 0.02, tumblehome: 0.21, archSquare: 2.6, roofDropF: 0.04, roofDropR: 0.04, roofTaper: 0.03, rearBow: 0.05, flareFront: 0.02, flareRear: 0.02, bed: 0.42 },
  van: { label: 'Panel van', length: 4.9, width: 1.9, height: 2.1, wheelbase: 2.95, clearance: 0.24, wheelRadius: 0.335, tyreWidth: 0.21, frontOverhang: 0.86, noseY: 0.98, cowlY: 1.2, beltRearY: 1.2, tailY: 1.2, charY: 0.88, charRise: 0, lampBottom: 0.72, lampTop: 0.88, bumperTop: 0.56, tailLampBottom: 0.8, tailLampTop: 1.1, rearBumperTop: 0.5, screenBase: -0.03, screenRun: 0.55, shortDeck: true, rearRun: 0.05, rearBase: 1.02, pillarB: -0.02, doorLean: 0, tails: 'tall', tailLean: 0.01, tailRound: 0, tailBow: 0.02, tailCorner: 0.1, rearTaper: 0.03, rearBow: 0.03, tumblehome: 0.1, beltLedge: 0.004, shoulderIn: 0.02, shoulderH: 0.03, glassBow: 0.004, roofPeak: 0.55, roofDropF: 0.09, roofDropR: 0.02, roofTaper: 0.03, railRound: 0.09, panelVan: true, hoodCrown: 0.04, screenBow: 0.2, scallop: 0.01 },
  // the big body-on-frame sedan: long flat hood, low cabin set forward, a tail that goes on for ever. Last in the list so older cars keep their paint
  fullsize: { label: 'Full-size', length: 5.28, width: 2.04, height: 1.5, wheelbase: 2.98, frontOverhang: 0.86, clearance: 0.24, wheelRadius: 0.362, tyreWidth: 0.23, pillarB: -0.14, doorLean: 0.14, noseY: 0.92, cowlY: 1.04, beltRearY: 1.06, tailY: 1.0, hoodArc: 0.2, screenBase: 0.92, screenRun: 0.55, rearBase: 0.42, rearRun: 0.72, roofPeak: 0.45, charY: 0.85, charRise: 0, lampBottom: 0.67, lampTop: 0.82, bumperTop: 0.6, tailLampBottom: 0.7, tailLampTop: 0.82, rearBumperTop: 0.62, lampInner: 0.62, tailLampInner: 0.42, noseLean: 0.02, noseBow: 0.07, noseCorner: 0.17, tailCorner: 0.16, frontTaper: 0.05, rearTaper: 0.06, sillTuck: 0.07, tumblehome: 0.25, endLift: 0.09, archGap: 0.03, hoodPeak: 0.012, hoodCrown: 0.022 },
};
for (const T of Object.values(TYPES)) T.group = 'Everyday';
for (const M of Object.values(MODELS)) if (M.like) { const L = MODELS[M.like]; Object.assign(M, { ...L, ...M, own: { ...L.own, ...M.own } }); } // a variation on another character
for (const [k, { base: b, own, like, ...m }] of Object.entries(MODELS)) TYPES[k] = { ...TYPES[b], kind: b, ...m, own };

Object.assign(TYPES, FLEET); // rail vehicles and carts: `build` says who makes them, and no car rules apply

/** Era = design language. `k` nudges are added to the type's numbers; `set` replaces them. */
export const ERAS = {
  '20s': { label: '1920s', add: { width: -0.14, height: 0.17, noseY: 0.13, cowlY: 0.08, beltRearY: 0.07, tailY: 0.0, lampTop: 0.05, wheelRadius: 0.035, tyreWidth: -0.055, screenRun: -0.36, rearRun: -0.3, screenBase: 0.06, noseLean: -0.03, noseRound: -0.005, tailLean: -0.03, noseCorner: -0.08, tailCorner: -0.04, noseBow: -0.06, tailBow: -0.02, tumblehome: -0.09, shoulderIn: 0.0, shoulderH: 0.0, hoodCrown: 0.02, roofCrown: 0.012, roofDropF: -0.02, roofDropR: -0.02, screenBow: -0.09, screenCurve: -0.02, archLip: -0.015, scallop: -0.01, clearance: 0.04, charY: 0.06, charRise: -0.02, hoodPeak: -0.008, hoodDome: -0.01 },
    set: { bumper: 'bars', lamps: 'pods', lampInner: 0.8, grille: 'slots', grilleBars: 11, rim: 'artillery', trim: 'Chrome', mirror: 'round', handle: 'chrome', crease: 36, charSharp: false, flareFront: 0, flareRear: 0, pillarW: 0.055, archSquare: 2.0, cladding: false, hood: 'hinged', cowl: 'none' } },
  '30s': { label: '1930s', add: { width: -0.11, height: 0.1, noseY: 0.09, cowlY: 0.04, beltRearY: 0.03, tailY: -0.04, lampTop: 0.05, wheelRadius: 0.025, tyreWidth: -0.04, screenRun: -0.26, rearRun: -0.05, noseLean: 0.03, noseRound: 0.05, tailLean: 0.02, tailRound: 0.04, noseCorner: 0.0, tailCorner: 0.05, noseBow: 0.0, tumblehome: -0.01, shoulderIn: 0.03, shoulderH: 0.03, hoodCrown: 0.02, roofCrown: 0.025, roofDropF: 0.01, roofDropR: 0.03, screenBow: -0.05, railRound: 0.035, archLip: -0.012, clearance: 0.02, charY: 0.04, charRise: -0.05, hoodPeak: -0.008 },
    set: { bumper: 'blade', lamps: 'pods', lampInner: 0.7, grille: 'slots', grilleBars: 13, rim: 'wire', trim: 'Chrome', mirror: 'round', handle: 'chrome', crease: 44, charSharp: false, flareFront: 0, flareRear: 0, pillarW: 0.05, archSquare: 2.0, cladding: false, hood: 'hinged', cowl: 'none' } },
  '40s': { label: '1940s', add: { rearRun: -0.04, roofDropF: 0.01, roofDropR: 0.02, noseY: 0.04, tailY: -0.04, lampTop: 0.03, width: -0.08, height: 0.05, tumblehome: 0.03, screenRun: -0.2, shoulderIn: 0.045, shoulderH: 0.04, noseLean: 0.01, wheelRadius: 0.015, tyreWidth: -0.035, noseRound: 0.05, tailRound: 0.03, noseCorner: 0.05, tailCorner: 0.05, noseBow: 0.03, hoodDome: 0.02, hoodCrown: 0.015, roofCrown: 0.02, archLip: -0.01, charY: 0.02, charRise: -0.06, railRound: 0.03 },
    set: { bumper: 'blade', lamps: 'round', lampInner: 0.66, grille: 'mesh', grilleBars: 9, rim: 'hubcap', trim: 'Chrome', mirror: 'round', handle: 'chrome', crease: 44, charSharp: false, flareFront: 0, flareRear: 0, pillarW: 0.045, archSquare: 2.0, cladding: false, hood: 'spine', cowl: 'none' } },
  '50s': { label: '1950s', add: { rearRun: 0.02, roofDropF: 0.012, roofDropR: 0.02, noseY: 0.045, tailY: -0.01, lampTop: 0.035, width: -0.03, height: 0.05, tumblehome: 0.03, screenRun: -0.1, screenBow: 0.05, shoulderIn: 0.035, shoulderH: 0.035, noseLean: -0.01, wheelRadius: 0.012, tyreWidth: -0.032, noseRound: 0.04, tailRound: 0.02, noseCorner: 0.03, tailCorner: 0.02, noseBow: 0.02, hoodDome: 0.018, hoodCrown: 0.012, roofCrown: 0.018, archLip: -0.01, charY: 0.02, charRise: -0.03, railRound: 0.025, noseDip: 0.03 },
    set: { bumper: 'blade', lamps: 'hooded', lampInner: 0.68, grille: 'big', grilleBars: 6, rim: 'hubcap', trim: 'Chrome', mirror: 'round', handle: 'chrome', crease: 44, charSharp: false, flareFront: 0, flareRear: 0, pillarW: 0.042, archSquare: 2.0, cladding: false, hood: 'spine', cowl: 'slots' } },
  '60s': { label: '1960s', add: { rearRun: -0.08, roofDropF: -0.012, roofDropR: -0.02, noseY: 0.02, tailY: -0.03, lampTop: 0.03, lampBottom: -0.01, width: -0.06, cowlY: -0.01, height: 0.0, tumblehome: 0.02, screenRun: -0.08, shoulderIn: 0.03, shoulderH: 0.03, noseLean: -0.02, wheelRadius: 0.005, tyreWidth: -0.03, noseRound: 0.03, hoodDome: 0.015, archLip: -0.01, charY: 0.02, charRise: -0.05 },
    set: { bumper: 'blade', lamps: 'round', lampInner: 0.62, grille: 'mesh', grilleBars: 7, rim: 'hubcap', trim: 'Chrome', mirror: 'round', handle: 'chrome', crease: 40, flareFront: 0, flareRear: 0, pillarW: 0.035, archSquare: 2.0, cladding: false, hood: 'spine', cowl: 'slots' } },
  '70s': { label: '1970s', add: { noseLean: -0.045, noseY: 0.01, width: -0.04, screenRun: -0.05, roofDropR: -0.025, roofDropF: -0.02, rearRun: -0.12, scallop: 0.004, noseBow: -0.035, tailBow: -0.02, noseCorner: -0.07, tailCorner: -0.06, noseRound: -0.015, shoulderIn: -0.012, tyreWidth: -0.02, tumblehome: 0.02, hoodPeak: 0.004 },
    set: { bumper: 'blade', lamps: 'twin', lampInner: 0.5, grille: 'bars', grilleBars: 6, rim: 'steel', trim: 'Chrome', mirror: 'box', handle: 'chrome', crease: 28, pillarW: 0.04, archSquare: 2.4, rubStrip: true, cladding: false, hood: 'raised', cowl: 'slots' } },
  '80s': { label: '1980s', add: { noseLean: 0.03, noseBow: -0.04, tailBow: -0.03, noseCorner: -0.08, tailCorner: -0.07, noseRound: -0.015, shoulderIn: -0.015, shoulderH: -0.01, scallop: 0.004, roofCrown: -0.012, hoodCrown: -0.01, noseY: -0.02, tailY: 0.02, rearRun: -0.1, roofDropF: -0.02, roofDropR: -0.025, screenBow: -0.04 },
    set: { bumper: 'plastic', lamps: 'rect', lampInner: 0.55, grille: 'bars', grilleBars: 4, rim: 'cover', trim: 'Trim', mirror: 'box', handle: 'black', crease: 24, archSquare: 2.8, rubStrip: true, flareFront: 0.016, flareRear: 0.016, hood: 'ribs', cowl: 'black' } },
  '90s': { label: '1990s', add: { noseLean: 0.05, noseRound: 0.03, noseCorner: 0.05, tailCorner: 0.05, screenRun: 0.1, rearRun: -0.04, tailRound: 0.02, shoulderIn: 0.02, shoulderH: 0.02, roofDropF: 0.015, roofDropR: 0.01, noseY: -0.03, lampTop: -0.03, lampBottom: -0.01, roofCrown: 0.005 },
    set: { bumper: 'body', lamps: 'rect', lampWrap: 1, lampInner: 0.56, grille: 'bars', grilleBars: 2, rim: 'five', trim: 'Trim', mirror: 'pod', handle: 'black', crease: 44, charSharp: false, archSquare: 2.0, hood: 'dome', cowl: 'black' } },
  '2000s': { label: '2000s', add: { width: 0.05, height: 0.03, wheelRadius: 0.015, tyreWidth: 0.015, noseLean: 0.06, noseRound: 0.04, noseCorner: 0.08, tailCorner: 0.06, screenRun: 0.16, screenBase: -0.06, cowlY: 0.02, beltRearY: 0.04, tailY: 0.05, noseY: -0.01, roofDropF: 0.02, tailRound: 0.02, shoulderIn: 0.02, lampBottom: -0.01, flareFront: 0.012, flareRear: 0.014 },
    set: { bumper: 'body', lamps: 'swept', lampWrap: 1, lampInner: 0.6, grille: 'mesh', grilleBars: 3, rim: 'ten', trim: 'Trim', mirror: 'pod', handle: 'body', crease: 40, archSquare: 2.0, hood: 'creases', cowl: 'black' } },
  modern: { label: 'Modern', add: { width: 0.09, height: 0.03, wheelRadius: 0.035, tyreWidth: 0.03, noseLean: 0.03, noseRound: 0.04, noseCorner: 0.09, tailCorner: 0.08, screenRun: 0.18, screenBase: -0.04, cowlY: 0.05, beltRearY: 0.09, tailY: 0.1, noseY: 0.03, charY: 0.04, charRise: 0.03, scallop: 0.012, shoulderIn: 0.03, roofDropR: 0.03, roofDropF: 0.02, flareFront: 0.022, flareRear: 0.028, tailLampBottom: 0.07, tailLampTop: 0.07, lampTop: 0.0, lampBottom: 0.03, frontOverhang: 0.03, tumblehome: 0.03, hoodPeak: 0.008 },
    set: { bumper: 'body', lamps: 'slim', lampWrap: 1, lampInner: 0.6, grille: 'big', grilleBars: 5, rim: 'blade', trim: 'Trim', mirror: 'pod', handle: 'flush', crease: 34, archSquare: 2.0, hood: 'creases', cowl: 'black' } },
};

export const PURPOSES = {
  civilian: { label: 'Civilian' }, taxi: { label: 'Taxi' }, police: { label: 'Police' }, rescue: { label: 'Rescue' }, expedition: { label: 'Expedition' }, rally: { label: 'Rally' }, military: { label: 'Military' }, wasteland: { label: 'Wasteland' },
};

const DUSTY = ['#7a6a4f', '#3b3a37', '#8a4a2b', '#5a5c48', '#77716a', '#6b2f22'];
export const PAINTS = {
  '20s': ['#1b1c1d', '#2a3b33', '#4a1f22', '#23303f', '#6a5a3e', '#3b3f42'],
  '30s': ['#3a1518', '#1f3a38', '#1f2a3d', '#8a7f66', '#191b1d', '#4b5a4a'],
  '40s': ['#2c3a33', '#4a1f22', '#23303f', '#6b6450', '#3a3d3c', '#7d7a66'],
  '50s': ['#5fa8a6', '#e8dcc0', '#c9584c', '#9cc2a8', '#7fa9c9', '#1a1b1d'],
  '60s': ['#9fb9b0', '#c9b98f', '#7a1f22', '#e4dcc8', '#3f5a73', '#5b6b4d'],
  '70s': ['#b5561f', '#c79a2e', '#5e6a35', '#6d3322', '#d8cfb4', '#2f5a6a'],
  '80s': ['#8f1d1f', '#c9ccce', '#23395a', '#4a4d50', '#d9d4c4', '#5a2c33'],
  '90s': ['#1f4a4c', '#6b1a2b', '#2b3f78', '#a9adb0', '#27402f', '#5c4a72'],
  '2000s': ['#8d949a', '#1b2a49', '#7d1a1c', '#2a2c2f', '#a8a18e', '#35556e'],
  modern: ['#d5d8d9', '#23282d', '#8c1c1f', '#1f4470', '#59636a', '#4d5547'],
};

/** Ranges for the sliders and for `surprise`. [group, key, label, min, max, step] */
export const CONTROLS = [
  ['Condition', 'condition', 'Condition', 0, 100, 1], ['Condition', 'dirt', 'Dirt', 0, 100, 1],
  ['Size', 'windows', 'Window bays', 2, 14, 1],
  ['Size', 'length', 'Length', 2.9, 7.5, 0.01], ['Size', 'width', 'Width', 1.35, 2.5, 0.01], ['Size', 'height', 'Height', 1.1, 3, 0.01], ['Size', 'wheelbase', 'Wheelbase', 1.8, 5.2, 0.01], ['Size', 'frontOverhang', 'Front overhang', 0.55, 1.15, 0.01], ['Size', 'clearance', 'Ground clearance', 0.1, 0.7, 0.005],
  ['Nose and hood', 'noseY', 'Nose height', 0.55, 1.75, 0.005], ['Nose and hood', 'cowlY', 'Base of screen', 0.75, 1.8, 0.005], ['Nose and hood', 'noseLean', 'Nose lean', -0.1, 0.25, 0.005], ['Nose and hood', 'noseRound', 'Nose rounding', 0, 0.15, 0.005], ['Nose and hood', 'noseBow', 'Nose bow (from above)', 0, 0.25, 0.005], ['Nose and hood', 'noseCorner', 'Nose corner radius', 0.06, 0.4, 0.005], ['Nose and hood', 'hoodArc', 'Hood arc', 0, 0.45, 0.01], ['Nose and hood', 'hoodCrown', 'Hood crown', 0, 0.08, 0.002], ['Nose and hood', 'hoodPeak', 'Fender peaks', 0, 0.04, 0.001], ['Nose and hood', 'hoodDome', 'Power bulge', 0, 0.06, 0.001],
  ['Cabin', 'screenBase', 'Windscreen position', -0.9, 1, 0.01], ['Cabin', 'screenRun', 'Windscreen rake', 0.05, 1.1, 0.01], ['Cabin', 'rearBase', 'Rear pillar position', -0.4, 1.3, 0.01], ['Cabin', 'rearRun', 'Rear screen rake', 0, 1.35, 0.01], ['Cabin', 'pillarB', 'Middle pillar', -0.9, 0.6, 0.01], ['Cabin', 'roofPeak', 'Roof high point', 0.2, 0.8, 0.01], ['Cabin', 'roofDropR', 'Roof fall at rear', 0, 0.25, 0.005], ['Cabin', 'tumblehome', 'Glass lean-in', 0.08, 0.42, 0.005], ['Cabin', 'pillarW', 'Pillar thickness', 0.02, 0.1, 0.002],
  ['Cabin', 'cab', 'Cab length (pickup)', 1.15, 2.6, 0.01],
  ['Tail', 'tailY', 'Tail height', 0.7, 1.75, 0.005], ['Tail', 'beltRearY', 'Rear window line', 0.75, 1.75, 0.005], ['Tail', 'tailLean', 'Tail lean', -0.05, 0.25, 0.005], ['Tail', 'tailCorner', 'Tail corner radius', 0.06, 0.4, 0.005],
  ['Flanks', 'charY', 'Character line height', 0.6, 1.5, 0.005], ['Flanks', 'charRise', 'Character line rise', -0.1, 0.12, 0.005], ['Flanks', 'scallop', 'Flank hollow', 0, 0.05, 0.001], ['Flanks', 'shoulderIn', 'Shoulder width', 0.01, 0.13, 0.002], ['Flanks', 'shoulderH', 'Shoulder softness', 0.02, 0.14, 0.002], ['Flanks', 'frontTaper', 'Front taper', 0, 0.2, 0.005], ['Flanks', 'rearTaper', 'Rear taper', 0, 0.2, 0.005], ['Flanks', 'sillTuck', 'Sill tuck', 0, 0.14, 0.002],
  ['Wheels', 'wheelRadius', 'Wheel radius', 0.22, 0.58, 0.005], ['Wheels', 'tyreWidth', 'Tyre width', 0.13, 0.36, 0.005], ['Wheels', 'archGap', 'Arch gap', 0.02, 0.16, 0.005], ['Wheels', 'archSquare', 'Arch squareness', 1.9, 4.5, 0.05], ['Wheels', 'flareFront', 'Front flare', 0, 0.09, 0.002], ['Wheels', 'flareRear', 'Rear flare', 0, 0.09, 0.002], ['Wheels', 'wheelInset', 'Wheel inset', -0.2, 0.1, 0.005],
  ['Face', 'lampBottom', 'Lamp bottom', 0.4, 1.3, 0.005], ['Face', 'lampTop', 'Lamp top', 0.5, 1.45, 0.005], ['Face', 'lampInner', 'Lamp inner edge', 0.3, 0.8, 0.01], ['Face', 'bumperTop', 'Bumper height', 0.34, 0.95, 0.005], ['Face', 'tailLampBottom', 'Tail lamp bottom', 0.45, 1.2, 0.005], ['Face', 'tailLampTop', 'Tail lamp top', 0.6, 1.4, 0.005], ['Face', 'tailLampInner', 'Tail lamp inner edge', 0.3, 0.85, 0.01],
  ['Wheels', 'lift', 'Suspension lift', 0, 0.9, 0.01], ['Wheels', 'oversize', 'Oversize tyres (×)', 1, 2, 0.01],
  ['Wheels', 'shoe', 'Track width', 0.3, 1, 0.01], ['Arm', 'arm', 'Arm length', 1.5, 4, 0.01], ['Arm', 'bucket', 'Bucket width', 0.4, 3.3, 0.01],
  ['Arm', 'blade', 'Blade width', 2, 5, 0.01], ['Arm', 'mast', 'Mast height', 1.5, 3, 0.01],
  ['Air', 'chord', 'Wing chord', 0.8, 3, 0.01], ['Air', 'body', 'Cabin width', 0.8, 2, 0.01], ['Air', 'rotor', 'Rotor diameter', 6, 20, 0.05],
  ['Tail', 'fin', 'Tail fins', 0, 0.36, 0.005],
  ['Size', 'draught', 'Depth below the water', 0.3, 4, 0.01],
  ['Flanks', 'round', 'Roundness', 0, 1.2, 0.02],
];
const RIG = { lift: 1, oversize: 1, fin: 1, round: 1 }; // the seed leaves these alone
export const OPTIONS = {
  livery: { auto: 'From the job', plain: 'None', company: 'Company name', stripes: 'Flank stripes', racing: 'Race number', number: 'Fleet number', checks: 'Checker band', blocks: 'High-visibility' },
  lamps: { rect: 'Rectangular', round: 'Single round', pods: 'On pods', hooded: 'Hooded', twin: 'Twin round', popup: 'Pop-up', swept: 'Projector', slim: 'Slim LED', quads: 'Row of squares', claws: 'Claws' },
  grille: { bars: 'Bars', mesh: 'Fine bars', big: 'Large', slots: 'Upright slots', split: 'Split in two', slats: 'Painted slats', none: 'None', band: 'Full-width band', horseshoe: 'Horseshoe', nostrils: 'Nostrils', temple: 'Temple', crate: 'Egg crate', gate: 'Three thick bars' }, mouth: { slot: 'Slot', corners: 'Corner intakes', none: 'None' },
  bumper: { bars: 'Twin bars', none: 'None', blade: 'Chrome blade', plastic: 'Plastic', body: 'Body colour', steel: 'Steel beam' },
  rim: { artillery: 'Wooden spokes', wire: 'Wire spokes', hubcap: 'Hubcap', steel: 'Steel', cover: 'Plastic cover', five: 'Five spoke', ten: 'Ten spoke', blade: 'Bladed', offroad: 'Off-road', painted: 'Body colour', ringed: 'Black, bright ring' },
  trim: { Chrome: 'Chrome', Trim: 'Black' },
  mirror: { round: 'Round', box: 'Box', pod: 'Pod', none: 'None' },
  top: { hard: 'Hard', canvas: 'Canvas or vinyl', open: 'Open', targa: 'Targa' }, cover: { none: 'Nothing', lid: 'Painted lid', cloth: 'Folded roof', humps: 'Two humps' }, leather: { none: 'Dark cloth', tan: 'Tan leather', red: 'Red leather', cream: 'Cream leather', blue: 'Blue leather' }, hood: { none: 'Smooth', spine: 'Centre spine', raised: 'Raised centre', ribs: 'Twin ribs', pressed: 'Pressed panels', dome: 'Power dome', creases: 'Sharp creases', vents: 'Heat vents', hinged: 'Centre-hinged', proud: 'Above the wings' }, cowl: { none: 'None', slots: 'Slots', black: 'Black strip' }, scoop: { none: 'None', small: 'Small', big: 'Big' }, stripes: { none: 'None', twin: 'Twin' },
  wing: { none: 'None', lip: 'Lip', wing: 'Wing' }, spare: { none: 'None', tail: 'On the tail', fender: 'In the fenders' }, duo: { none: 'None', belt: 'Upper half', cove: 'Flanks', doors: 'Doors and roof', wood: 'Wood sides', cap: 'Back half of the roof', wings: 'Fenders or sills', flash: 'Rear flash' }, topper: { none: 'None', speaker: 'Loudspeaker', beacons: 'Amber beacons', deflector: 'Wind deflector', harpoon: 'Harpoon gun', loot: 'Everything we own' },
  spear: { none: 'None', spear: 'Chrome spear' }, skirts: { none: 'None', covers: 'Covered' },
  front: { none: 'Plain', ribs: 'Pressed ribs', panel: 'Black panel', tall: 'Tall grille', guard: 'Bar guard' }, visor: { none: 'None', visor: 'Sun visor' },
  tyres: { road: 'Road', white: 'White walls', mud: 'Mud blocks', tractor: 'Tractor bars' }, shell: { complete: 'Complete', stripped: 'Stripped out' }, armour: { none: 'None', plates: 'Welded plates', cage: 'Outer cage', full: 'Plates and cage' }, ram: { none: 'None', plain: 'Plough', spiked: 'Spiked plough' },
  spikes: { none: 'None', spikes: 'Everywhere' }, blower: { none: 'None', blower: 'Through the hood' }, pipes: { none: 'Under the tail', side: 'Side pipes' }, aerials: { none: 'None', whips: 'Whips with rags' },
  load: { planks: 'Drop sides', express: 'Steel box', canvas: 'Canvas', flat: 'Flat deck', box: 'Box', tank: 'Tank', dump: 'Tipper', mixer: 'Concrete mixer', crane: 'Crane', press: 'Refuse press', ladder: 'Fire ladder', rockets: 'Rocket launcher', home: 'Motorhome', fifth: 'Truck tractor', slide: 'Sliding car bed' }, aboard: { none: 'Empty', hatchback: 'Hatchback', maluch: 'Maluch', bryza: 'Roadster', muscle: 'Muscle car' }, trailer: { none: 'None', box: 'Box', curtain: 'Curtain sides', flat: 'Flatbed', tank: 'Tank', dump: 'Tipper', low: 'Low loader', cars: 'Car carrier' }, cargo: { none: 'Empty', gravel: 'Gravel', sand: 'Sand', coal: 'Coal', logs: 'Logs', crates: 'Crates', barrels: 'Barrels', hay: 'Hay', container: 'Container' },
  fuel: { none: 'None', box: 'One, square', round: 'One, round', twin: 'Two, round' }, stack: { none: 'Under the tail', one: 'One stack', twin: 'Two stacks' }, gear: { none: 'Nothing', spare: 'Spare wheel', cans: 'Jerrycans', both: 'Wheel and can' }, locker: { none: 'None', one: 'One side', both: 'Both sides' },
  tow: { none: 'Nothing', ball: 'Tow ball only', trailer: 'Small trailer', caravan: 'Caravan', boat: 'Boat', hauler: 'Car trailer' }, push: { none: 'Nothing', barge: 'A barge' }, freight: { none: 'Empty', coal: 'Coal', sand: 'Sand', gravel: 'Gravel', covered: 'Under covers' },
  poptop: { none: 'Plain', pop: 'Pop-up roof', high: 'High roof' }, camper: { none: 'Nothing', canopy: 'Canopy', cabin: 'Camper' }, awning: { none: 'None', rolled: 'Rolled up', out: 'Out' },
  rack: { none: 'None', rails: 'Rails', basket: 'Basket' }, bull: { none: 'None', bar: 'Bull bar' }, steps: { none: 'None', boards: 'Side steps' },
  current: { none: 'None', pantograph: 'Pantograph', pole: 'Trolley pole' }, under: { none: 'Plain', boxes: 'Equipment boxes', tanks: 'Tanks and boxes' },
};

const SURFACE = { condition: 100, dirt: 0 };
/** What the Wasteland job bolts on, wherever the car itself has nothing yet. */
const WASTE = { armour: 'plates', ram: 'spiked', spikes: 'spikes', blower: 'blower', pipes: 'side', aerials: 'whips', topper: 'loot' };
/** Paint and age: the same for everything that has a skin. */
function surface(d, { set = {}, text, number, ink }) {
  for (const k in SURFACE) d[k] = Number.isFinite(set[k]) ? Math.min(100, Math.max(0, set[k])) : d.aged?.[k] ?? SURFACE[k];
  delete d.aged; d.livery = Object.hasOwn(OPTIONS.livery, set.livery ?? '') ? set.livery : 'auto'; for (const [k, v] of Object.entries({ text, number, ink })) if (v) d[k] = v; return d;
}

/** What a slider may do on this type: the usual range, stretched where the type itself lies outside it. */
export function limits(type, key) {
  const [, , , lo, hi] = CONTROLS.find((c) => c[1] === key), T = TYPES[type], v = T[key]; if (key in SURFACE) return [lo, hi]; if (key === 'windows' || v === undefined) return [lo, hi];
  return T.build ? [v * (T.build === 'rail' && key === 'height' ? 0.93 : 0.8), v * 1.25].map((x) => +x.toFixed(3)) : [Math.min(lo, v), Math.max(hi, +(v * 1.1).toFixed(2) > hi && v > hi ? +(v * 1.1).toFixed(2) : hi)];
}
/** The short version of `design` for everything that isn't a car: only what the type itself has can be changed. */
export function plainDesign({ type, era, seed = 0, set = {}, paint, ...rest }) {
  const T = TYPES[type], d = { ...T, type, era, purpose: 'civilian' }, r = rng(seed);
  for (const [, k] of CONTROLS) if (k in T) { const [lo, hi] = limits(type, k); if (seed && k !== 'windows') d[k] *= 1 + (r() + r() - 1) * 0.04; if (Number.isFinite(set[k])) d[k] = set[k]; d[k] = Math.min(hi, Math.max(lo, d[k])); }
  for (const k in OPTIONS) if (k in T && Object.hasOwn(OPTIONS[k], set[k] ?? '')) d[k] = set[k];
  if (d.windows) d.windows = Math.round(d.windows);
  d.paint = paint ?? T.paints[seed ? Math.floor(rng(seed + 77)() * T.paints.length) : 0]; return surface(d, { set, ...rest });
}

export function rng(seed) { let a = (seed * 2654435761) >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** recipe {type, era, purpose, seed, set, paint} -> every number and choice the kernel needs. Seed 0 = the pure preset. */
/** Old cars had other bones, not just other clothes: in these eras an everyday type borrows the body of a character. */
const BORROW = {
  '20s': { sedan: 'boxsedan', coupe: 'streetcoupe', hatchback: 'boxsedan', city: 'flivver', estate: 'boxsedan', suv: 'boxsedan', offroader: 'flivver', pickup: 'staketruck', van: 'oldvan', fullsize: 'boxsedan' },
  '30s': { sedan: 'streamliner', coupe: 'streetcoupe', hatchback: 'kumpel', city: 'kumpel', estate: 'gangster', suv: 'gangster', offroader: 'farmpickup', pickup: 'farmpickup', van: 'oldvan', fullsize: 'gangster' },
  '50s': { sedan: 'jukebox', coupe: 'fincruiser', hatchback: 'biedronka', city: 'babelek', pickup: 'roundpickup', van: 'roundvan', fullsize: 'fincruiser' },
};
export function design(recipe) {
  const { era, purpose = 'civilian', seed = 0, set = {} } = recipe, type = BORROW[era]?.[recipe.type] ?? recipe.type;
  const E = ERAS[era], d = { ...base, ...(TYPES[type].own?.load && truck), ...TYPES[type] };
  const T = TYPES[type], kind = T.kind ?? type; delete d.own; d.kind = kind;
  // an era changes a plain type a lot, a character only a little
  const stiff = (kind === 'offroader' ? 0.3 : kind === 'van' || kind === 'pickup' ? 0.5 : 1) * (T.own ? 0.35 : 1);
  for (const [k, v] of Object.entries(E.add)) d[k] += v * (/Corner|Bow|Lean|Round|Run|Y$|tumble|shoulder/.test(k) ? stiff : T.own ? 0.5 : 1);
  Object.assign(d, E.set);
  if (T.cladding && !/20s|30s|40|50|60|70/.test(era)) d.cladding = true;
  if ((kind === 'offroader' || kind === 'pickup') && !/modern|2000|90/.test(era)) d.bumper = kind === 'offroader' ? 'steel' : d.bumper;
  if (kind === 'offroader') { d.rim = 'offroad'; d.lamps = 'round'; d.lampWrap = 0; d.hood = 'pressed'; }
  Object.assign(d, T.own); if (T.own && !/slim|swept|quads|claws/.test(d.lamps)) d.lampWrap = 0;
  if (purpose === 'expedition' || purpose === 'rally') { d.clearance += 0.05; d.archGap += 0.015; d.rim = purpose === 'rally' ? 'five' : 'offroad'; for (const k of ['height', 'noseY', 'cowlY', 'beltRearY', 'tailY', 'charY', 'lampTop', 'lampBottom', 'bumperTop', 'tailLampTop', 'tailLampBottom', 'rearBumperTop']) d[k] += 0.04; }
  if (purpose === 'police' || purpose === 'taxi') d.rim = /40|50|60|70|80/.test(era) ? 'steel' : d.rim;
  if (purpose === 'military') { d.matte = true; d.stripes = 'none'; if (d.trim === 'Chrome') d.trim = 'Trim'; if (d.handle === 'chrome') d.handle = 'black'; }
  if (purpose === 'wasteland') { d.aged ??= { condition: 42, dirt: 50 }; d.matte = true; d.stripes = 'none'; for (const k in WASTE) if (d[k] === 'none') d[k] = WASTE[k]; if (/road|white/.test(d.tyres) && !d.load) { d.tyres = 'tractor'; d.lift = 0.3; d.oversize = 1.35; } if (d.stack === 'none') d.stack = 'twin'; }
  if (seed) {
    const r = rng(seed);
    for (const [, k, , lo, hi] of CONTROLS) {
      if (k in RIG || d[k] === undefined || !Number.isFinite(d[k])) continue;
      const amount = /length|width|height|wheelbase|clearance|Radius|Overhang/.test(k) ? 0.022 : /Lamp|lamp|bumper|Y$/.test(k) ? 0.018 : 0.075;
      d[k] = Math.min(Math.max(hi, d[k]), Math.max(Math.min(lo, d[k]), d[k] + (r() + r() - 1) * (hi - lo) * amount));
    }
  }
  Object.assign(d, set); if (kind === 'van' || (d.cab && d.screenBase < 0) || d.snub) { delete d.hood; delete d.cowl; } // too short a nose for any of it
  if (d.load || !/body|plastic/.test(d.bumper)) delete d.mouth; // only a moulded bumper has holes in it
  if (!d.panelVan || d.wings) delete d.poptop; else if (purpose !== 'civilian') d.poptop = 'none'; // the other jobs have something on the roof
  if (!d.cab || !T.cab || T.own?.load || d.wings) delete d.camper; else if (purpose !== 'civilian') d.camper = 'none';
  if (!d.poptop && d.camper !== 'cabin' && d.load !== 'home') delete d.awning; if ((d.poptop ?? 'none') !== 'none' || d.camper === 'cabin' || d.load === 'home') d.topper = 'none';
  // roof rack, bull bar, side steps (suv.js): not on trucks and old-timers, and not where the job has its own thing in the same place
  if (d.load || d.wings || d.fender || d.cab || d.top !== 'hard' || d.poptop) delete d.rack; else if (!/civilian|military/.test(purpose) || d.topper !== 'none') d.rack = 'none';
  if (d.load || d.wings || d.fender || !/suv|offroader|pickup|van/.test(kind)) { delete d.bull; delete d.steps; } else { if (/police|expedition|rally/.test(purpose) || d.ram !== 'none') d.bull = 'none'; if (purpose === 'wasteland' || d.sideDoor) d.steps = 'none'; }
  if (d.facet) delete d.round; // flat plate doesn't bulge
  if (!T.own?.load) for (const k of ['load', ...Object.keys(truck)]) delete d[k]; else for (const k of ['lift', 'oversize', 'pipes']) delete d[k]; // a truck stands on its own frame
  if (!T.own?.load) { d.lift = Math.min(0.9, Math.max(0, d.lift)); d.oversize = Math.min(2, Math.max(1, d.oversize)); d.lift = Math.max(d.lift, (d.oversize - 1) * d.wheelRadius * 0.9); } // the axles have to stay under the floor
  // keep it physically possible, whatever the sliders say
  const c = (k, lo, hi) => { d[k] = Math.min(Math.max(d[k], lo), Math.max(lo, hi)); };
  const Ra = d.wheelRadius + d.archGap + Math.max(0.015, d.archLip);
  d.archLip = Math.max(0.015, d.archLip); d.noseBow = Math.max(0.01, d.noseBow); d.tailBow = Math.max(0.005, d.tailBow); d.screenBow = Math.max(0.02, d.screenBow);
  d.noseCorner = Math.max(0.06, d.noseCorner); d.tailCorner = Math.max(0.06, d.tailCorner); d.roofCrown = Math.max(0.012, d.roofCrown);
  if (T.cab) { c('cab', 1.15, 2.6); d.length = Math.max(d.length, 4.1); } else delete d.cab;
  c('clearance', 0.08, Math.min(d.wheelRadius + 0.1, d.height * 0.3)); // people have to fit in what's left
  d.length = Math.max(d.length, Ra * 4 + 1.45);
  if (!d.fender && d.spare === 'fender') d.spare = 'tail'; // nowhere else to put it
  if (d.wings === 'round') d.bodyArch = d.fender ? 0.12 : 0.3; else delete d.bodyArch; if (d.fender && !d.cab) d.archR = d.wheelRadius + d.archGap; // the wheels stand beside this body, not in it: only the axle needs an opening
  c('frontOverhang', (d.bodyArch ? d.bodyArch + d.archLip : Ra) + d.noseBow + 0.14, d.length * 0.35);
  if (d.bodyArch) d.noseRound = Math.min(d.noseRound, Math.max(0.02, Math.min(d.noseCorner, d.frontOverhang - d.noseBow - d.bodyArch - d.archLip - 0.08) + d.noseBow - d.noseLean - 0.05)); // a short nose that goes further back than its own corners folds the hood over
  c('screenBase', d.fender ? 0.3 : d.cab || d.forward ? -Math.max(0.2, Math.min(d.frontOverhang - d.noseBow - d.noseCorner - 0.08 - Math.max(0, d.noseLean + d.noseRound - 0.12), d.frontOverhang - d.noseLean - d.noseRound - d.screenBow - 0.03)) : -0.2, d.fender ? 1.7 : 1); // only a cab-over sits ahead of its wheels, and its curved screen stays behind the nose
  if (d.cab) c('cab', d.doors === 4 ? 2.05 : Ra + 0.67 - d.screenBase, 3); // doors fit between the wheel and the back wall
  if (T.cab) d.length = Math.max(d.length, d.frontOverhang + d.screenBase + d.cab + Ra * 2 + d.tailBow + 0.25); // and the back wheels behind the cab
  if (d.cab && d.screenBase < 0) d.rearRun = Math.min(d.rearRun, 0.15); // an upright back wall, room for heads
  const behind = d.screenBase + d.cab + (d.load === 'fifth' && d.sleeper > 0.3 ? d.sleeper : 0), gap = 2 * d.wheelRadius + 0.14, two = d.axles > 1; // a lorry's middle wheels stay behind the cab, and so does the nose of a trailer
  const room = !T.cab ? 0 : Math.max(two ? behind + gap + d.wheelRadius + 0.1 : 0, d.load === 'fifth' ? behind + 1.15 + (two ? 0.58 * gap : 0.28) + (d.stack !== 'none' || (d.gear && d.gear !== 'none') ? 0.34 : 0) : 0);
  if (d.load === 'slide') d.length = Math.max(d.length, d.frontOverhang + behind + ((d.aboard ?? 'none') === 'none' ? 3.7 : MODELS.maluch.length + 1)); // a shorter deck wouldn't reach the road, or hold the smallest car
  if (room) d.length = Math.max(d.length, room + d.frontOverhang + Ra + d.tailBow + 0.14);
  c('wheelbase', T.cab ? Math.max(room, d.screenBase + d.cab + Ra + 0.1) : Ra * 2 + 1.0, d.length - d.frontOverhang - Ra - d.tailBow - 0.13);
  // never lower than a cabin over the wheel arches allows
  d.height = Math.max(d.height, d.wheelRadius * 2 + d.archGap + 0.5);
  c('cowlY', d.wheelRadius * 2 + d.archGap + 0.1, d.height - 0.32); c('beltRearY', d.wheelRadius * 2 + d.archGap + 0.1, d.height - 0.32);
  c('noseY', d.wheelRadius * 2 + 0.03 - d.wedge, d.cowlY + 0.03); c('tailY', d.wheelRadius * 2 + 0.05, d.height - 0.1);
  c('lampTop', 0.4, d.noseY - 0.045); c('lampBottom', d.clearance + 0.2, d.lampTop - 0.06); c('bumperTop', d.clearance + 0.14, d.lampBottom - 0.025);
  c('tailLampTop', 0.5, d.tailY - 0.05); c('tailLampBottom', d.clearance + 0.2, d.tailLampTop - 0.06); c('rearBumperTop', d.clearance + 0.14, d.tailLampBottom - 0.025);
  c('charY', d.wheelRadius * 2 + d.archGap + 0.03, Math.min(d.cowlY, d.beltRearY) - 0.08);
  const zR = d.length / 2 - d.frontOverhang - d.wheelbase; c('rearBase', 0.24 - Ra, d.length / 2 + zR - 0.06); // the pillar needs some width of its own
  d.paint = recipe.paint ?? (purpose === 'military' ? '#4b5036' : purpose === 'wasteland' && !T.aged ? DUSTY[(seed || Object.keys(TYPES).indexOf(type)) % DUSTY.length] : (T.paints ?? PAINTS[era])[seed ? Math.floor(rng(seed + 77)() * 6) : T.paints ? 0 : Object.keys(TYPES).indexOf(type) % 6]);
  if (d.load !== 'slide') delete d.aboard;
  if (d.load === 'ladder' && d.topper !== 'beacons') d.topper = 'none'; // a ladder lies there
  if (d.load || d.fender || d.wings || d.cab) for (const k of ['fin', 'spear', 'skirts']) delete d[k]; else if (d.shortDeck) delete d.fin; else d.fin = Math.min(0.36, Math.max(0, d.fin)); // nowhere to put them
  if (d.load === 'fifth' || (d.load && T.length > 5.5)) delete d.tow; // lorries have their own trailers
  if (d.load || d.panelVan) d.top = d.top === 'open' || d.top === 'targa' ? 'hard' : d.top; // nothing to take off
  if (d.top === 'open' && /taxi|police|rescue|expedition|rally/.test(purpose)) d.top = 'canvas'; // the kit needs a roof to stand on
  if (d.top === 'targa' && /taxi|police|rescue|expedition|rally/.test(purpose)) d.top = 'hard'; if (d.top !== 'open' || d.fender || d.cab) delete d.cover;
  d.purpose = purpose; d.type = type; d.era = era;
  return surface(d, recipe);
}
