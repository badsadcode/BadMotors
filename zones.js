/**
 * The parts of a vehicle as the settings show them, one at a time. Plain data: test/zones.test.mjs checks that every slider and option has exactly one home.
 * `main` sliders are always in sight, `more` ones wait under "Fine tuning". `view` is where the camera goes: yaw, pitch, distance.
 * What the vehicle on screen doesn't have is left out, and so is a zone with nothing in it.
 */
export const ZONES = {
  whole: { label: 'Overall', view: [0.7, 0.24, 8.2], title: 'Size', main: ['length', 'width', 'height', 'wheelbase', 'clearance', 'draught', 'windows'], more: ['frontOverhang'], options: {} },
  front: { label: 'Front', view: [0.42, 0.2, 6.6], title: 'Shape', main: ['noseY', 'noseLean', 'noseRound', 'hoodArc'], more: ['cowlY', 'noseBow', 'noseCorner', 'hoodCrown', 'hoodPeak', 'hoodDome', 'lampBottom', 'lampTop', 'lampInner', 'bumperTop'], options: { lamps: 'Headlamps', grille: 'Grille', bumper: 'Bumpers', mouth: 'Lower intakes', hood: 'Hood', cowl: 'Grille below the screen', scoop: 'Hood scoop', bull: 'Bull bar', front: 'Cab front' } },
  cabin: { label: 'Cabin', view: [1.15, 0.34, 6.8], title: 'Shape', main: ['screenRun', 'rearRun', 'screenBase', 'cab'], more: ['rearBase', 'pillarB', 'roofPeak', 'roofDropR', 'tumblehome', 'pillarW'], options: { top: 'Roof', cover: 'Behind the seats', leather: 'Seats', poptop: 'Sleeping roof', rack: 'Roof rack', topper: 'On the roof', mirror: 'Mirrors', visor: 'Sun visor' } },
  sides: { label: 'Sides', view: [Math.PI / 2, 0.08, 7.4], title: 'Shape', main: ['round', 'charY', 'charRise', 'scallop', 'shoulderIn'], more: ['shoulderH', 'frontTaper', 'rearTaper', 'sillTuck'], options: { trim: 'Trim', spear: 'Flank chrome', skirts: 'Rear wheels', stack: 'Exhaust', fuel: 'Fuel tanks', locker: 'Lockers', gear: 'Behind the cab', steps: 'Side steps', awning: 'Awning', current: 'Current from', under: 'Under the floor' } },
  rear: { label: 'Rear', view: [2.6, 0.24, 6.6], title: 'Shape', main: ['tailY', 'beltRearY', 'tailLean', 'tailCorner', 'fin'], more: ['tailLampBottom', 'tailLampTop', 'tailLampInner'], options: { load: 'Truck body', aboard: 'Car on the deck', camper: 'On the bed', trailer: 'Semi-trailer', tow: 'Towing', cargo: 'Cargo', push: 'Pushing', freight: 'In the hold', wing: 'Spoiler', spare: 'Spare wheel' } },
  arm: { label: 'Arm', view: [1.35, 0.1, 7.6], title: 'Size', main: ['arm', 'bucket', 'blade', 'mast'], more: [], options: {} },
  air: { label: 'Wings, rotor', view: [0.8, 0.5, 7.6], title: 'Size', main: ['chord', 'rotor', 'body'], more: [], options: {} },
  wheels: { label: 'Wheels', view: [1.2, 0.06, 6.4], title: 'Shape', main: ['wheelRadius', 'tyreWidth', 'lift', 'oversize', 'shoe'], more: ['archGap', 'archSquare', 'flareFront', 'flareRear', 'wheelInset'], options: { rim: 'Rims', tyres: 'Tyres' } },
  paint: { label: 'Paint', view: [0.9, 0.24, 7.6], title: 'Age', main: ['condition', 'dirt'], more: [], options: { livery: 'Markings', duo: 'Second colour', stripes: 'Stripes' } },
  waste: { label: 'Wasteland', view: [0.6, 0.18, 9.4], main: [], more: [], options: { shell: 'Shell', armour: 'Armour', ram: 'Ram', spikes: 'Spikes', blower: 'Blower', pipes: 'Exhaust', aerials: 'Aerials' } },
};
export const keysOf = (id) => [...ZONES[id].main, ...ZONES[id].more, ...Object.keys(ZONES[id].options)];
/** Everything can be resized, varied and painted; the other zones depend on what the vehicle has. */
export const offers = (id, design) => id === 'whole' || id === 'paint' || keysOf(id).some((k) => k in design);

const NAMED = [
  [/^(Wheel|Steer_|Fork|Roller|Axle|Bogie|Track|Idler|Sprocket|Roll|Yoke|Spat|Nose_Leg)/, 'wheels'], [/^(Wing|Flap|Aileron|Tail$|Rudder|Elevator|Stabilizer|Propeller|Rotor)/, 'air'], [/^(Boom|Arm|Bucket|Cylinder|Rod|Blade|Ripper|Lift|Mast|Carriage|Hook|Rope|Stay|Hitch|Stick|Scoop)/, 'arm'], [/^Kit/, 'waste'], [/^(Headlight|Grille|Bumper_Front|BullBar|Hood|Engine|Battery)/, 'front'],
  [/^(Windshield|PopTop|Canvas|Window|RearWindow|Seat|Steering|Mirror|RoofLamps|RoofRack|Wipers|Desk)/, 'cabin'], [/^(Taillight|Bumper_Rear|Trunk|Dump|Cargo|Bed|Tailgate|Press|Bin|Lid|Comb|Ladder|Turntable|Launcher|Rack|Trailer|Fifth|Mudguard|Kingpin|Ramp|Tub|Coupling|TowBall|Jockey|Boat|Outboard|Drawbar|Barge|Hatch|Push_|Net)/, 'rear'], [/^(Door|SideStep|Awning|Slideout|FuelTank|Skirt|Sleeper|AirCleaner|Leg_)/, 'sides'],
];
/** Which zone was pointed at? Named parts say so themselves; the body goes by where it was hit: `along` runs from 0 at the tail to 1 at the nose, `y` is measured without the lift. */
export function zoneOf(part, { along, y }, design) {
  const id = NAMED.find(([re]) => re.test(part))?.[1] ?? (y > (design.cowlY ?? Infinity) + 0.05 ? 'cabin' : along > 0.8 ? 'front' : along < 0.17 ? 'rear' : 'sides');
  return offers(id, design) ? id : 'whole';
}
