# BadMotors

Low-poly, game-ready vehicles from sliders. Cars and trucks: 10 everyday body types and 99 characters (convertible, roadster, targa, boxy SUVs, camper van, motorhome, minibus, minivan, muscle car, fin cruiser, eighteen-wheeler, gangster sedan, Maluch, Kartonik, Bochenek, state limousine, army trucks, tippers, mixer, crane, garbage truck, fire engine, flatbed tow truck…) × 10 eras (1920s to modern) × 8 jobs. Plus 14 rail vehicles (trams, locomotives, wagons), 5 buses (city, one that bends in the middle, one that runs on wires, a touring coach, a yellow school bus), a big American motorhome, 8 building and farm machines (excavator, bulldozer, wheel loader, steamroller, crawler crane, forklift, backhoe loader, tractor), 7 armoured vehicles (battle tank, eight-wheeled carrier, scout car, mine-proof truck, tracked troop carrier, self-propelled gun, half-track), 2 hovercraft (a small open one and a landing craft that carries a tank), 4 sci-fi vehicles (hover car, moon rover, two-legged walker, dropship), a motorbike with or without a sidecar, 12 aircraft (light aircraft, airliner, business jet, crop duster, water bomber, jet fighter, propeller fighter, cargo plane, and a utility, rescue, attack and heavy-lift helicopter) 11 trailers (7 semi-trailers, and a small trailer, caravan, boat and car trailer for ordinary cars), 13 boats (motorboat, fishing cutter, harbour tug, car ferry, three-masted pirate ship, submarine, container ship, Viking longship, Baltic cog, sailing yacht, stern trawler, river pusher, river barge) and 6 carts. (Working title. Possibly BadChopShop's second engine.)

```bash
npm install
npm start      # the builder, http://localhost:5180/
npm run app    # the desktop app: dist/BadMotors-win32-x64/BadMotors.exe and a ZIP of it. Builds on any system
npm run app:run    # the same app without packing
npm run standalone    # the whole builder as one offline file, dist/BadMotors.html: double-click it, no server or network needed
npm test       # watertight, no folded skin, no daylight in the cabin, no lining outside it, mirrored, in budget, slider torture test, Khronos validator, paint and wrecks. PART=1/3 runs a third of the slow ones
npm run batch -- --types tipper,mixer --seeds 1-5 --lods 0,1,2 --out trucks    # many at once; --help shows the rest
npm run sheet -- tools/out/x.png "q:sedan:70s r:van:80s:rescue" 2    # contact sheet (needs Playwright)
```

## The app, the command line and AI helpers

`BadMotors.exe` is the same page in a window (Electron) with real folders: `Documents/BadMotors/garage` holds a small JSON file per saved vehicle, exports go to `Documents/BadMotors/exports` or a folder
you pick. The window has no Node access and no network, and what it may ask for is the short list in `app/preload.cjs`. The EXE isn't signed, so Windows SmartScreen asks the first time.

The same EXE is a command line and a server for AI helpers (Model Context Protocol). `badmotors.cmd` next to it runs `batch`, `preview`, `list`, `garage` and `mcp`; in the repository that is `node app/cli.mjs`.
**Export > Connect an AI** shows the exact lines to paste for the copy you have. The server can list and describe vehicles, draw a picture of one, export, save to the garage, read what's on screen and put a vehicle there.
Pictures come from `core/shot.js`, a small renderer in plain JavaScript, so no graphics card is needed.

## Wasteland

`tyres`, `lift`, `oversize`, `shell`, `armour`, `ram`, `spikes`, `blower`, `pipes` and `aerials` go on any car or truck; the `wasteland` job sets them all, and the Wasteland group has six finished ones.
`core/wasteland.js` measures the body it's bolted to, so the parts follow the sliders. Tyres that no longer fit under the arches move outboard on real axles. A lift is applied last: the car is built as usual and raised.

## Why it looks like a car

BadChopShop sliced a car from tail to nose and then stuck parts on. Lines broke at every slice and parts never quite fitted.
BadMotors makes **one continuous skin first** and cuts everything else out of it:

1. `core/body.js` computes the *band* (nose, flank and tail as one strip), the *lids* (hood, deck) and the *house* (screens,
   side glass, roof). Neighbours share the same edge points. The band's 7 rows are the design lines: a line that leaves the
   headlamp arrives at the tail lamp.
2. Normals are computed on the whole skin **before** anything is cut, so highlights run straight across door gaps.
3. `core/car.js` cuts glass, lamps, grille, bumpers, doors and lids out of the skin (`Mesh.inset`, `Mesh.cut`), then adds
   wheels, interior, engine and job kit. A cut can't leave a gap: both sides start from the same points.
4. The cabin is lined with **the skin's own inside**: the same welded grid, floor and wheel wells included, moved 22 mm inwards
   before the cutting starts (`Mesh.lining`), closed by a firewall and a bulkhead. A door takes its share of the lining with it.
   `test/leaks.mjs` looks round from every seat and measures how much daylight comes in where there's no glass.

| File | What |
|---|---|
| `core/presets.js` | Types (bones), eras (clothes), slider ranges, and the limits that keep a car possible. **Tune looks here** |
| `core/models.js` | Characters: cars with a face of their own, built on a plain type's bones. **Add a new car here**: usually one entry, no code |
| `core/hood.js` | What is pressed into a hood: spine, raised centre, ribs, dome, creases, vents, and the grille below the screen |
| `core/campers.js` | Pop-up and high roofs for vans, a canopy or a camper for any pickup, the motorhome's box, awnings, furniture, and the big American motorhome |
| `core/army.js` | Scout car, mine-proof truck, troop carrier, self-propelled gun, half-track; the tank and the eight-wheeler are in `core/armour.js` |
| `core/hover.js` | Both hovercraft, with the skirt and the fan duct they share |
| `core/scifi.js`, `core/walker.js` | Hover car, moon rover and dropship; the walker and its gait |
| `core/suv.js` | Roof racks, bull bars, side steps |
| `core/open.js` | Open cars: the cover behind the seats, the targa's hoop, the cabin seen from a distance |
| `core/faces.js` | Grilles, lamps and lower intakes with a shape of their own (horseshoe, nostrils, temple, egg crate, three bars, row of squares, claws). **Add a new face here**: one outline |
| `core/vintage.js` | Old-timers: rounded fenders that stand free, running boards, headlamps on pods, a winch. Any type can have them (`wings: 'round'`, `lamps: 'pods'`) |
| `core/prewar.js` | Cars of the 1920s and 1930s: long fenders, running boards, lamps on a bar, wooden and wire wheels, spares in the fenders |
| `core/fifties.js` | The 1950s: tail fins, chrome spears along the flanks, covered rear wheels, bullets on the bumper |
| `core/extras.js` | Construction only some cars have: bolt-on wings, open tub and roll bar, chassis with a cargo bed, box or tank, scoops, louvres, spoilers |
| `core/loads.js`, `core/parts.js` | Truck gear (tipping body, drum, crane, fuel tanks, stacks, lockers) and what anything can carry (gravel, sand, coal, logs, crates, barrels, hay, containers) |
| `core/rigs.js`, `core/trailers.js` | Truck tractors (`load: 'fifth'`: coupling plate, sleeper, chrome, a hitched trailer) and the semi-trailers they pull |
| `core/hitched.js` | What an ordinary car pulls: small trailer, caravan, boat, car trailer |
| `core/towing.js` | The tow ball on ordinary cars, and a small trailer, caravan, boat or car trailer hitched to it |
| `core/fleet.js` | Rail vehicles, buses, machines, trailers and carts as data. **Add one here**, with a drawing in the next four files (trailers: the rows above) |
| `core/coaches.js` | The touring coach with its luggage holds, and the school bus with its STOP sign and gate |
| `core/rail.js`, `core/bus.js`, `core/machines.js`, `core/carts.js` | How they're built. `core/shell.js` makes the bodies: one skin from a cross-section and a row of bays, windows and doors cut out, lined with its own inside |
| `core/pack.js` | Mesh to nodes, buffers, UVs and hull, for every vehicle |
| `core/mesh.js` | Welded mesh, creased normals, inset, cut, sweep, lathe |
| `core/glb.js` | GLB writer: hinges, wheels, mass estimate in `extras`, convex hull |
| `core/materials.js` | Material slots, shared by preview and export. Repaint a car through `Paint` |
| `core/livery.js`, `core/lettering.js` | Markings as layers measured in metres, and the alphabet (Polish letters included). Signs look for flat metal by themselves. **Add a livery here** |
| `core/art.js` | Paint a vehicle yourself: draws the template, reads the painted picture back, lays it out for the UVs |
| `core/skin.js`, `core/png.js` | Paint as a texture: markings, fading, rust, dirt, worked out from where each texel is on the vehicle. Plus a small PNG writer and reader |
| `core/wear.js` | What age does to parts: lost hubcaps, mirrors and bumpers, dead lamps, odd doors, flat tyres. Each has its own breaking point, picked by the seed |
| `core/wasteland.js` | Lift, tractor tyres, axles, armour, ram, spikes, blower, side pipes, aerials, roof harpoon and loot |
| `core/shot.js` | A picture of a vehicle without a graphics card |
| `app/` | The desktop app (`main.mjs`, `preload.cjs`), command line (`cli.mjs`, `batch.mjs`), AI server (`mcp.mjs`) and the folders they share (`home.mjs`). `tools/app.mjs` packs it, `tools/app-ui.mjs` drives it |
| `core/joints.js` | How machines move: joints, slides, rams, ropes and the working cycle, as plain numbers |
| `core/air.js`, `core/jets.js`, `core/props.js`, `core/gunship.js`, `core/haul.js` | Aircraft |
| `core/boats.js`, `core/galleon.js`, `core/ferry.js`, `core/submarine.js`, `core/container.js`, `core/medieval.js`, `core/yacht.js`, `core/trawler.js`, `core/river.js` | Boats, the pirate ship, the car ferry, the submarine, the container ship, the longship and the cog, the yacht, the trawler, the pusher with her barge |
| `core/sails.js` | Sails, yards, shrouds, flags, and the skull with crossed spanners |
| `core/ships.js` | What they're made of: one hull drawn from a few long lines, and rails, portholes, screws, fenders, anchors |
| `core/hull.js`, `core/wings.js` | What they're made of. `wings.js` has panels with flaps, propellers, jet pods, folding legs and rotors. `hull.js` makes round bodies (oval sections from nose to tail, windows and doors cut out) and wings, flaps and blades |
| `core/farm.js`, `core/armour.js`, `core/bikes.js` | More machines: tractors, armoured vehicles, motorbikes |
| `core/bodies.js` | Truck bodies that work with joints: refuse press, fire ladder, rocket launcher |
| `core/seats.js` | Where everybody sits, stands or lies, through which door they get out and where they then stand |
| `core/holds.js` | Every space that can carry something: where it is, how big, what opens it |
| `core/controls.js` | What there is to work, which seat works it, and the animations for it |
| `core/recovery.js` | The tow truck's sliding, tipping deck, and the car that stands on it |
| `core/rig.js` | What machines are bolted together from: beams, rams, tracks, tyres, cabs, buckets |
| `core/batch.js`, `app/batch.mjs` | Batch export for the page and the command line: plan, build, parts list, ZIP |
| `tools/standalone.mjs` | Packs page, three.js and fonts into the offline file. `FILE=dist/BadMotors.html node tools/ui.mjs` checks it with the network cut |
| `app.js`, `view.js`, `thumbs.js` | The builder page (three.js). `core/` never touches either |
| `painter.js` | A worker that makes the paint textures, so the window doesn't freeze meanwhile |
| `zones.js` | The settings, sorted by part of the car, and which part a click on the car means. **A new slider or option needs a home here**; `test/zones.test.mjs` fails without one |

## The GLB

Metres, +Y up, nose +Z, origin on the ground. Part names follow Baltic Drive's `VEHICLE_ASSETS.md`: `Body`, `Door_FL`, `Hood`,
`Trunk`, `Wheel_FL`, `Windshield`, `Window_FL`, `Engine`, `Battery`, `Seat_FL`… Doors and lids pivot on their hinge
(`extras.noor.axis`, `max`; positive opens). A centre-hinged hood is two parts, `Hood` (left) and `Hood_R`. Six-wheelers add a middle axle, `Wheel_ML` and `Wheel_MR`; `Wheel_RL`/`Wheel_RR` stay the last one. The recipe is stored in the file, so every car can be rebuilt.

Every place for a person is an empty node with `marker: 'seat'` (LOD0 only, like the collision shape): `Place_Driver`, `Place_Gunner`, `Place_1`, `Place_2`… (`_T` behind it on a towed trailer). `vehicle.seats` is how many there are.
It sits on the top of the cushion, or on the floor for `pose: 'stand'`, and its +Z is where the person looks. Its parent is what carries it, so a tank's gunner turns with the `Turret`.
`role` is `driver` (also a pilot or a helmsman), `copilot`, `gunner`, `commander`, `loader`, `operator`, `crew` or `passenger`; `pose` is `sit`, `stand`, `ride` or `lie`. `door` is the node to open first, if there is one.
`exit` is where they stand afterwards, in metres from the vehicle's origin, not from the seat: clear ground outside the door, or the deck on a boat. It is meant for the vehicle at rest: turn it along with the vehicle, and check your own walls. "People" (N) in the preview shows them all.

Every space that can carry something is an empty node with `marker: 'cargo'` (LOD0 only): `Space_Trunk`, `Space_Bed`, `Space_Hold`, `Space_Hold_2`… (`_T` behind it on a towed trailer). `vehicle.spaces` is how many there are.
`kind` is `trunk`, `bed` (open on top), `hold` (roofed), `deck` (drive on), `tank` or `container`. The node sits in the middle of the floor; `size` is width, height and length in metres, `volume` is in m³ (a tank's is less than its box, tanks are round).
`doors` names the nodes that open it; a space without `doors` has nothing that moves in the way. `open: true` means it has no roof, and then the height is only a sensible limit for a load.
The box is measured against the model, so nothing drawn stands in it, but it is one straight box: corners beside wheel arches are left out. A load drawn by the generator does not count as taken room. "Cargo" (G) in the preview shows them all.

`vehicle.controls` lists everything that can be worked. Each control has an `id` (`Boom`, `Turret`, `Gear`…), a `use` (`steer`, `drive`, `flight`, `roll`, `pitch`, `aim`, `fire`, `tool`, `gear`, `ramp`, `support`, `sail`) and a `kind`: `turn`, `slide` or `spin`.
`by` names the places it is worked from, the usual one first; the seat's own node lists the same ids in `controls`. What is worked from outside has `at` instead, a spot to stand, in metres from the vehicle's origin like `exit`.
The value of a control is 0 at rest and 1 at the far end; `range` starts at -1 if it goes the other way too. 1 is up for arms and guns, left for steering and turrets, nose up for elevators. `free: true` turns all the way round. `nodes` gives each part's position at -1 and 1 in radians or metres; for `spin` it is how fast each part turns beside the others.
Every control has a glTF animation of the same name with its rams and ropes already following: go to second `value - range[0]` instead of playing it. Animations of `spin` controls are one full turn, to be looped. Machines also have `Work`, their whole working day as a loop (`extras.noor.loop` marks both). All three detail levels carry the animations; `by` and `at` are in LOD0 only.
Plain wheel steering, ordinary doors and turning road wheels are not in the list: use the `vehicle.wheel`, `door` and `spin` markers. "Controls" (J) in the preview gives you the levers.

Sliding doors have `opens: 'slide'` in `extras.noor` (`axis`, `max` in metres), parts that turn all the way round have `marker: 'spin'` (`axis`): wheelsets, bogies, the mixer's drum, the crane.
A long bus bends with `marker: 'bend'`: turn each such node by angle × `share`. A trolleybus has `Trolley_L/R` (turn left and right) > `Pole_L/R` (up and down) > `Shoe_L/R` (keep upright), exported with the poles on the wires; at `min` a pole lies in its hook.
The garbage truck, fire engine and rocket truck use joints too: `Tailgate` > `Press` and `Comb_L/R`, with the bins as separate nodes `Bin_L/R` > `Lid_L/R` (give a bin the same angle as its comb); `Turntable` > `Ladder` > `Ladder_2` > `Ladder_3`, and `Jack_…` down to the ground; `Launcher` > `Rack`. A tank and the carrier have `Turret` > `Gun` > `Barrel` (slides back when it fires), a tractor `Steer_L/R` > front wheel and `Hitch`, a backhoe `Lift` > `Bucket` in front and `Swing` > `Boom` > `Stick` > `Scoop` behind, a motorbike `Fork` on its slanted axis.
The light aircraft has `Flap_L/R`, `Aileron_L/R`, `Elevator_L/R`, `Rudder` and a steering `Nose_Leg`, each a joint on its own hinge line; `Propeller`, `Rotor` and `Rotor_Tail` are `spin` nodes, and the blades of the rotors are drawn standing still. The helicopter's rear doors slide (`Door_Slide_L/R`).
The others follow the same names. Wheels that fold away are joints, `Gear_N` and `Gear_L/R`: turn one to its far limit to stow it; the wheels are its children. Jet pods have a `Fan_L/R` that spins, a water bomber `Water_Door_L/R`, an attack helicopter `Turret` > `Gun`, a rescue helicopter `Winch_Hook` (slides) with `Winch_Rope` stretching to it. `Canopy` is a door.
The cargo plane and the heavy-lift helicopter have a hold for cars. `Ramp` is a door that opens down to the ground, and `vehicle.hold` gives the floor's height, the clear width and height, and where the hold begins and ends (z, metres). Aircraft with a tail wheel are exported standing on it, nose up, with every axis turned to match.
Building machines move at nodes with `marker: 'joint'`: `axis`, `min` and `max` from the exported pose, in radians, or in metres when `slide` is true (forks, a crane's hook). An excavator has `Swing` > `Boom` > `Arm` > `Bucket`, a bulldozer `Blade` and `Ripper`, a loader `Front` (it steers by bending) > `Lift` > `Bucket`, a steamroller `Yoke` > `Roll_Front`, a forklift `Mast` > `Mast_Inner` > `Carriage`, a crane `Swing` > `Boom` > `Hoist` > `Hook`. On the crane, `marker: 'hang'` means keep it upright, and `marker: 'stretch'` means scale the rope along Y until it reaches the node in `at`.
Rams are `Cylinder_…` and `Rod_…` (the crane's stay ropes are `Stay_…`) with `marker: 'aim'` and `at`, the name of the other half: after every move turn both so they point at each other. `core/joints.js` shows how in a dozen lines. Sprockets and idlers spin; the tracks themselves are rigid.
A lorry with a trailer bends the same way at its node `Trailer`, on the kingpin. So does a car with `tow` set, on its `TowBall`; `tow: 'ball'` gives the ball alone. Everything on a towed trailer has `_T` behind its name (`Wheel_RL_T`), its wheels carry the same data as the car's, and `vehicle.coupling` is the ball's place. Mass and hull are the car's alone. Couplings have `marker: 'coupling'` and `couples`: `fifth wheel` on a tractor, `kingpin` on a semi-trailer, `tow ball` on a car with the `tow` option, `ball` on what it pulls; put one node's origin on the other's to hitch up. `vehicle.coupling` repeats the trailer's point. Kingpins sit 1.16 m up (a little more on big wheels), balls 0.43 m. Landing legs (`Leg_L/R`) and jockey wheels are separate parts, to lift or hide on the move. `vehicle.hold` on the low loader, car carrier and car trailer says where a car may stand.
Boats have y = 0 at the water, so the hull reaches `vehicle.draught` metres below it. `vehicle.mass` is what the water they push aside weighs, so they float at that line. `Propeller…` and the winches are `spin` nodes, `Rudder…`, the outboard motor, the cutter's `Boom` and the tug's `Monitor_L/R` (water cannons) and `Tow_Hook` are joints. On the pirate ship every `Yard_…` turns about its mast with its sail, `Spanker` and `Jib_1/2` swing, and `Cannon_L1`…`Cannon_R6` slide in and out. The car ferry has a door `Ramp_F` and `Ramp_R` at either end, open they rest on a quay 0.85 m above the water; `Thruster_F/R` turn all the way round and carry the screws; `vehicle.hold` gives the lanes as on the cargo plane. The submarine is exported on the surface, with the mass that floats her there; `vehicle.dive` is how many metres lower only the raised periscope looks out. `Periscope` and `Snorkel` slide up, `Periscope_Head` looks round, `Planes_Front`, `Planes_Rear` and `Rudder` steer, `Hatch_Front/Rear` are doors. To dive her, the game adds weight; diving isn't an animation in the file. The container ship is 150 m long. Containers keep their real size whatever the sliders say, so a bigger ship carries more of them; every bay is a node of its own (`Bay_1` at the stern), which a game can take away. `Crane_A/B` turn, `Jib_A/B` lift, `Hook_A/B` go up and down with `Load_A/B`. The longship's 24 oars (`Oar_L1`…`Oar_R12`, from the stern) are `spin` nodes: turn one about its axis and the blade goes aft under the water and forward above it. Turn one side only, or backwards, to steer. `vehicle.heel` is how far a yacht leans under sail, in radians, towards +X, the side her sails belly to. The trawler's `Net` slides down the ramp and `Warp` follows half as far. A pusher's `Wheelhouse` slides up to see over the load; her barge is the node `Barge` with `_T` behind the names of its parts, always 40 × 9 m and as deep as the pusher, and `push: 'none'` leaves it out. Mass, hull and draught are the pusher's alone. `vehicle.coupling` says where the two meet, on her knees and on the stern of a barge by itself. The physics hull is a simple prism: enough to bump into things, not to stand on deck. The water in the preview isn't exported.
Rail vehicles stand on standard gauge with y = 0 at the top of the rail, so wheel flanges reach 3 cm below it. `Bogie_F`/`Bogie_R` turn into curves, `Axle_1`… roll,
and the origins of `Coupler_F`/`Coupler_R` are where the neighbour's coupler goes. The track in the preview isn't exported.

| | Triangles | |
|---|---|---|
| LOD0 | 6,800 to 11,500 (carts from 900) | everything opens; interior and engine included. A truck with every option can reach 14,000, one with the whole wasteland kit 17,500 |
| LOD1 | under 6,500, wasteland 8,800 | closed, dark glass, no interior |
| LOD2 | under 2,700, wasteland 3,100 | distant traffic |

## Batch export

One folder per vehicle with a GLB per detail level, plus two lists of the same facts: `parts.csv` (vehicle, LOD, part, parent, how it opens, origin, size, triangles, materials)
and `batch.json` (that, the recipe and the vehicle data). `npm run batch -- --recipes batch.json` builds an earlier batch again. The page packs it all in a ZIP; the command line writes folders.

## Paint and age

`condition` 100 is showroom, 0 is barn find; `dirt` is separate. `text`, `number` and `ink` sit next to `seed` in the recipe; `livery` is an option like the others.
A clean, unmarked vehicle has flat colours and no texture. Otherwise `Paint` and `Paint2` each get a colour map and a map with clear coat (red), roughness (green) and
metal (blue): 1024 × 1024, or 2048 × 1024 above 8.5 m, halved per LOD. That adds roughly 50 to 700 KB to the GLB. Everything else (chrome, rubber, glass) just changes colour and shine.

**Your own picture.** *Paint → Your own picture → Save template* writes a PNG with all five sides at one scale, so circles stay circles. Clear parts take paint, grey parts don't. Paint on a layer of its own, hide the template,
save as PNG with the same proportions, and load it. In the app the saved template is watched: save over it and the vehicle changes by itself. Your picture lies over the markings and under rust and dirt, and works on every detail level.
Get the shape right first: a template fits one shape, though a loaded picture stretches along. A painted vehicle gets 2048 × 2048 textures at LOD0. The recipe holds only an id (`art`); the picture itself is in `Documents/BadMotors/art`,
or in the browser's own storage. The same from a terminal: `badmotors template` and `badmotors paint`. The template's lines are taken out again if they were left in; where grey was left in, there is no paint.

A flat tyre is shaped into the wheel and marked `flat: true` in its `extras.noor`: such a wheel shouldn't turn.

## Not done

Tried in Godot (Baltic Drive), not in NoorEngine. With extreme sliders a very short car can squeeze its back seat out through the roof. A plain pickup's
tailgate is a separate part but has no hinge. A towed boat's outboard doesn't tilt. There is no
crash damage (dents). With Roundness near its end a few boxy cars (the Gazik most) fold a sliver of skin over a wheel, a few square centimetres. Truck beds are
fixed boxes, so the closed cab is the only part with a lining. Mass figures are guesses from size.
Rail vehicles, buses, machines and carts have no era or job, and age only in their paint and materials: no parts go missing. Containers, wood and canvas take no lettering. Pulled-off moulded bumpers aren't possible: they're part of the skin. The steam engine's rods are one rigid part per side: a game has to move them itself. Dimensions are typical ones from general knowledge, not measured from drawings.
