# Handoff: BadMotors, from the cloud session to a local one

State at 22 December 2026. Newer than `a8e76ba`: the layout, faster building and painting, and pressed hoods (`core/hood.js`). Everything worth keeping from the cloud container is in the repository.
`README.md` explains how the generator works and what each file does: read it first. This file has only what the README doesn't.

## Set up on the PC (Windows)

Needs Git and Node 22.12 or newer.

```bash
git clone https://github.com/badsadcode/BadMotors.git
```
```bash
npm install
```
```bash
npm run app:run
```

The last one packs the page and opens the desktop app. `npm run app` makes `dist/BadMotors-win32-x64/` and a ZIP of it.

`tools/ui.mjs`, `tools/app-ui.mjs` and `tools/sheet.mjs` need Playwright, which is not in `package.json` because the cloud machine had it installed globally:

```bash
npm install --no-save playwright@1.63.0
```
```bash
npx playwright install chromium
```

## Checked on real Windows, 22 December 2026

Windows 10, RTX 3080, Node 24. The packed EXE opens as a window, draws the first vehicle in about 2 s, turns the vehicle at about 60 fps and keeps its title-bar buttons clear of Export down to the smallest window.
Saving, exporting, changing the folder and removing to the Recycle Bin work. `tools/app-ui.mjs`, both runs of `tools/ui.mjs` and all tests pass. In PowerShell:

```powershell
$env:EXE = "dist\BadMotors-win32-x64\BadMotors.exe"; node tools/app-ui.mjs
```

Two Windows faults were found and fixed: Git's CRLF line endings broke `tools/standalone.mjs` (`.gitattributes` now keeps LF), and `python3` is only a Store placeholder there.

Still open:
- The line under **Export > Connect an AI** has never been run. If PowerShell trips over the `--`, use Command Prompt or the JSON next to it.
- `tools/app.mjs` zips with `tar -a`: run it from PowerShell or Command Prompt, because Git Bash's `tar` can't write ZIP.
- The EXE isn't signed, so SmartScreen warns on the first run.

## The layout

The car gets the width, vehicles sit on a shelf below it, and the settings show one part of the car at a time: click the part, or pick it from the list. `zones.js` says what belongs where.
Export opens its settings; Ctrl+E exports right away. The search box above the settings looks through all parts at once.

## Tests

`npm test` runs everything and takes minutes. The slow ones (`leaks`, `glb`, `fleet`, `paint`, `wasteland`) split with `PART=1/3`, `2/3`, `3/3`: run the parts side by side, about three at a time. Then:

```bash
node tools/ui.mjs
```

It should print `page errors: []` and no line with `FAILED`. For looks, make a contact sheet and actually look at it; most real faults were found that way, not by tests:

```bash
npm run sheet -- tools/out/x.png "q:crawler:60s r:maluchx:70s s:fuelrig:70s" 3
```

## Easy to break

- **Cars must look good, not match older ones exactly** (Tom, 22 December 2026: there is no standard yet). New sliders still go at the **end** of `CONTROLS` in `core/presets.js`, so seeds don't shuffle for no reason; if a seed shouldn't vary them, add them to `RIG` next to it.
- **Hood pressings are sheets laid over `S.hood`,** not part of the skin. Eras choose a default, characters override it in `models.js`. With twin stripes a wide section ends just outside them, or their edge turns ragged. Vans and cab-overs have no `hood` at all.
- **Nothing slow on the page's own thread.** `painter.js`, a worker, makes the textures; while a slider moves the page only rebuilds the shape. `tools/standalone.mjs` packs the worker into the page. Shadows are redrawn only when `pose()` or `setting()` says so.
- **Normals are shaded before anything is cut.** Cutting first brings back the broken highlights across door gaps.
- **Lift is applied last,** in `core/pack.js`. Everything is modelled unlifted, with the ground at `-lift`.
- **`core/` never touches three.js or the page.** The command line, the AI server and `core/shot.js` depend on that.
- Adding a type shifts which seeds the tests sample, so an old flaw can surface in a test that used to pass. Compare with the previous commit before blaming the new work.
- Names and markings are invented: resemble real vehicles, never copy a real brand, badge or organisation. The wasteland group carries no film names.

## Agreed with Tom

- Commit locally, then **ask before pushing `main`**. Each "push" is good for one push. Never rewrite pushed history, and no pull requests unless asked.
- **Leave Baltic Drive alone here;** it gets its own session. Its branch `badmotors-car-test` is on GitHub at `75ebda9`, two commits ahead of the `main` it left, not merged. It holds three cars from an older BadMotors (`41b21e2`), a car bench and a fix for tyres sitting under the road.
- Electron was chosen over a C#/Avalonia rewrite because it runs this same engine unchanged.

## Going on: old cars

Tom likes 1920s, 30s, 50s and 60s cars. The first is Power Hauler '49 (`powerhauler`, invented name), with the 1940s as a new era. He wanted pictures of it before anything else is built, then sent photos of the real thing: high on big mud tyres, black fenders like shelves, short nose, open winch, split bumper, also as a flatbed. The truck follows those photos; no brand lettering.
With `wings: 'round'` the wheels stand beside the body, not in it (`bodyArch` in presets.js, `track` in vintage.js), so the nose can end just ahead of the front axle.
The 1920s and 1930s are done: eleven characters (`flivver` to `farmpickup` in models.js) and two eras. `fender: 'blade' | 'full'` switches a car to core/prewar.js; `prow` and `stern` say how much width is left at the nose and tail.
In those eras an everyday type (sedan, van, pickup…) borrows a character's body: the `BORROW` table in presets.js (the 1950s too). Without it a 1920s sedan was a 1960s car on wooden wheels.
Prewar cars get fewer columns in the skin (`lodOf` in car.js), because the fenders hide the wheel arches. Tests must ask `lodOf`, not `LODS`. A tightly rounded tail (big `tailCorner` with big `tailRound` and `tailLean`) makes the hatch edge poke through the paint: keep those small.
Then came two from the East, also after photos: `kartonik` (small two-door with hooded lamps and little fins) and `bochenek` (loaf-shaped 4×4 van). `noseDip` and `tailDip` lower the middle of nose and tail, so the fenders stand up. `forward: true` puts the screen ahead of the front axle and lets the door reach over the wheel; its hinge is then at the screen pillar. New characters go at the end of `MODELS`: some paints depend on the order.
Then the city bus (`citybus` in fleet.js, drawn in `core/bus.js`): the tram's body builder on road wheels. New in `shell.js` for it: `arch` cuts a wheel opening with a closed well into a bay, `join` makes one pane of two bays, `hinged: 'pair'` parts two leaves in the middle and swings them out, and a nose may lean back further than its first bay is long. The recipe's `number` (one to four digits) is also the line on its signs. No engine inside, and era and job don't apply.
The articulated bus (`bendybus`, same drawing with `bendy: true`): the rear half is the node `Trailer`, the bellows are `Bellows_1` to `_7`, all on one pivot. Each has `bend: { axis, share, max }`, in the GLB as `marker: 'bend'`: a game turns every one by angle × `share`, up to `max`. `onto()` in bus.js hangs a second body on another node. Its wheels are leaner than the city bus's, or it would not fit the budget.
The excavator (`excavator`, drawn in `core/machines.js`) starts the heavy equipment. It is built with the bucket on the ground; `length` stretches the boom. Its origin is the middle of the tracks, where the house turns, so the page's camera looks at the middle of the bounds instead (`middle` in app.js). `ram()` makes barrel and rod from the shortest stroke; `test/machines.test.mjs` checks that none pulls out at any slider setting. `cycle` on a node holds the key angles for the Work button and isn't exported. Simplified on purpose: the bucket ram pushes the bucket directly, without the usual linkage; tracks don't roll; no engine inside.
Then came `dozer`, `loader`, `steamroller`, `crane` and `forklift`, on the same pieces, which now live in `core/rig.js`. `fit()` narrows a joint until its rams can follow, so sliders can't pull one apart. The material `Frame` is painted steel outside the paint template (lattice boom, rims): repainting `Paint` in a game doesn't touch it, set both. The crane's rope is the only part that has to be scaled. Simplified: the loader's bucket ram sits on the lift arms, without the Z-bar; the steamroller's piston rod doesn't move with its flywheel; stay ropes are two thin overlapping halves.
The trolleybus (`trolleybus`, the city bus with `trolley: true`, roof in `trolley()` in `core/bus.js`) uses the same joints; its Work button reads Poles. The wire is taken to hang 2.5 m above the roof. Left out: the ropes from the poles to the back, because they'd need aiming in three dimensions and `joints.js` works in side view.
Then, on "feel free to make other vehicle types", nine at once. Three trucks (`garbage`, `fireengine`, `rockettruck`): their bodies are loads like the others (`press`, `ladder`, `rockets`, in `core/bodies.js`), so any truck can wear them. Cars had no joints before; now `car.joints` lists them for every kind of vehicle, and that is what shows the Work button. Six machines: `tractor`, `backhoe` (`core/farm.js`), `tank`, `carrier` (`core/armour.js`), `motorbike`, `sidecar` (`core/bikes.js`). `work` in fleet.js names the button (Aim, Steer). Simplified: tracks don't roll, the bikes' chain is a bar, the fire engine has a single cab and its jacks drop straight down, the plough's boards are flat.
Aircraft (`build: 'air'`, drawn in `core/air.js`, built by machines.js): `propplane` and `helicopter`. They stand on `core/hull.js`: `hull()` runs one skin through oval sections (keys with keel, belt and ridge heights and a half width) and cuts windows and doors by named sections and lines; `foil()` and `flap()` make wings, fins and blades. The propeller plane's `width` is its wingspan, `body` the cabin. The main rotor is kept short of the tail rotor whatever the slider says. Registrations are invented (`BIW-…`) and sit behind the cabin.
Then "some more aircraft": `rescuecopter` (the helicopter with `rescue`), `waterbomber`, `cropduster`, `warbird` (`core/props.js`), `fighter`, `airliner`, `bizjet` (`core/jets.js`), `gunship` (`core/gunship.js`). Shared parts are in `core/wings.js`. Then the two haulers in `core/haul.js`, `airlifter` and `heavylift`: Tom wanted something that carries a few of our cars. At their own size the plane takes a hatchback, an SUV and a van, the helicopter a hatchback and a sedan (`test/air.test.mjs` measures the real cars; sizes on the sliders can be smaller). `meets` in `core/hull.js` leaves out the bar between the ramp and the flap above it. The airliner and the business jet are one function and two tables, and so are the two tail-draggers. Tail-draggers are drawn level; `sitDown()` then turns the whole thing nose up, axes included, and `d.tilt` keeps the lettering in line. All planes fly the same eight beats (`FLAP`, `ROLL`, `PITCH`, `GEAR`). Airliner windows are flat panes on the skin; only the cockpit and the entrance have an inside. Simplified: folded wheels of the propeller fighter show under the wing, the water bomber's stay outside, no afterburner, no bays inside the wheel wells.
Then the 1950s: an era and nine characters (`fincruiser` to `roundvan`), with `fin`, `spear`, `skirts`, `bullets` and `duo: 'flash'` from `core/fifties.js`.
Big rigs: six characters (`longnose` to `eurorig`). A tractor is a truck with `load: 'fifth'`; `trailer` hitches one up, and `semi()` in trailers.js draws the same trailer standing alone or hanging on the node `Trailer`. A hitched one takes the tractor's second colour, moves nothing but its doors and ramps, and leaves out small parts to stay in the car budget. `lorryWheel()` is a cheap wheel with one or two tyres; tractors use it while `rim` is `steel`. Seats in all cab-overs used to stick out through the back wall; `dash` in car.js now moves the workplace forward.
Watch out: on cab-overs a high `charY` with a low `clearance` folds the flank above the front wheel (`test/folds.test.mjs`). A lathe with an odd number of corners stands on a flat side: `half()` turns it.
Trailers: seven semi-trailers and four for cars (data in fleet.js, drawn through machines.js). Simplified: the tipper's ram sits under the belly, the car carrier's upper deck doesn't tilt, a full rig turns at the kingpin only.
Towing: `tow` on every car and light pickup (types up to 5.5 m; `design()` drops it on lorries). `hitch()` in towing.js runs last: it finds the tail, puts `TowBall` 13 cm behind it at 0.43 m, draws the trailer on a mesh of its own and moves it over as the node `Trailer` plus parts ending in `_T`. The car itself stays as it was, only its paint template grows (`fitSheet`; `low` is for lifted cars, whose trailer lies below their own ground). Signs and stripes skip towed parts. The trailer comes on top of the car's own triangle budget: under 3400, 1850 and 950.
Boats (`build: 'water'`, `core/boats.js` on `core/ships.js`, built by machines.js): `motorboat`, `cutter`, `tug`. `vessel()` makes hull, bulwarks and decks as one closed skin from long lines (`rows`: where a line begins and ends, its height and width along the way) and a list of decks. It was made to stretch: a ferry, barge or sailing ship should need new lines, not a new hull. `line()` without a count follows the hull's own stations; anything that lies along the skin must use that, or it sinks in at the lower levels of detail. Tests that ask what stands on the ground add `draught`. Names (MEWA, BORSUK) and numbers (`BIW-…`) are invented. The preview has water (`sea()` in view.js), and the boat rolls while Sail is on.
Pirate ship (`pirate`, `core/galleon.js` with `core/sails.js`): the same `vessel()`, with a rail that steps (`cuts` puts stations where it bends) and three decks. `length` includes the bowsprit, `width` is the hull's: the yards reach further out. A sail is a function (u, v) -> point, so cloth and emblem follow the same curve; `badge()` is laid on as one-sided `decal`s, because closed ones cost four times as much. On the sail it's on the front only: from behind the curve swallows it. It sits close to the triangle budget; new parts have to be paid for. `numbered: false` leaves out the `BIW-…` number. Her name is ZŁY POMYSŁ, bad idea.
Car ferry (`ferry`, `core/ferry.js`): double-ended, flush deck. A top row that is still wide at t = 1 makes `vessel()` cut the bow off square, for a ramp. Bulwarks stand on the deck as sheets, because a wall made by the hull would close the ends. The lanes hold an eighteen-wheeler, a bus and a dozen cars together. `posts()` includes both ends (rails), `spread()` doesn't (windows). `broadside: true` puts the name large on the side. Lettering with Polish accents gets a taller box: they used to be cut off on everything.
Submarine (`submarine`, `core/submarine.js`): no `vessel()`, a loft of round rings with a casing and a sail on it. She sinks only in the preview (`depth()` in joints.js, used by `pose` in app.js); everything on her has sixteen beats to match. No inside: under the hatches is a dark disc. `tower: true` puts the name on the sail. `spot()` in skin.js used to look above the top of the paint sheet when paint reached below zero, so names could land in thin air.
Container ship (`containership`, `core/container.js`): bays, rows and tiers are counted from her size, and walls between two boxes are left out, which is how some 300 boxes fit into 11,500 triangles. At the largest slider sizes the far version goes up to about 3,600. The boxes are hollow: a dark sheet behind every run of equal stacks closes the slits between them. Bays hold no single boxes: only the two on the hooks are nodes. She is why `spot()` in skin.js uses coarser squares on long vehicles, and why the preview and card cameras scale their near and far planes. Don't list a deck's end in `cuts` as well: two stations on one spot close the bow there.\nLongship and cog (`longship`, `cog`, `core/medieval.js`): `clinker()` makes `vessel()` rows for overlapping planks, with the overlap only at LOD0. Their stems lean, so `foot()` in ships.js now keeps a deck inside the hull at its own height. An oar is built 0.17 rad off its `spin` axis; that angle is the whole stroke. When something with `run` stops, `cycle()` takes it back the shortest way. A longship's shields and sail use `Frame`, which follows her paint.
Yacht, trawler, pusher and barge (`core/yacht.js`, `core/trawler.js`, `core/river.js`): the trawler's hull ends at the head of her ramp and two quarters go on beside it; the rail dips to the deck right at the hull's end, and `tuck` hides that dip inside the quarters. The net's rope is three pieces that overlap when the net is in (`Net`, `Warp`, Body). `group()` in river.js draws a whole assembly on another node; the wheelhouse and the pushed barge both use it. The hold's floor stays above the water because the sea is one flat sheet.
The Gazik (`gazik`) was sharpened later: her numbers give flat sides, tight corners and square arches, and `core/field.js` (only for a type with `field: true`) bolts on what a field car has: hinges outside, hooks, tank caps, arch flanges, roof bows, small upright tail lamps (`tails: 'bolted'`). Hood style `proud` lifts the whole lid above the wings; any car can use it. `spareX` and `plateX` move the spare and the plate apart on the gate, `quarterPane` is the frame round the rear side window. Mud tyres have two rings fewer under their blocks, which every car on them gets for free. She sits a few dozen triangles under the car limit (11,000 in `lineup.test.mjs`), so new parts have to be paid for.
Painted pictures (`core/art.js`, `art` in the recipe): `RECT` repeats the numbers of `layout()` in pack.js, so change both; `test/art.test.mjs` notices if you don't. A template is a real view from each side, not a drawing of the UVs. Its two colours, `LINE` and `FILL`, are how `fromPicture()` recognises it, so keep them odd. Pictures hang in `gallery`: the page fills it, Node finds them through home.mjs, the worker gets each one once. In the app `easel` in main.mjs watches the file's folder; every save replaces the stored picture of the last one, unless the garage, an export or a copied recipe needs it (`kept`). A flying mirror and the door behind it share their texels, as everywhere on the sheet.
Known and left alone: a garbage truck with five front sliders near their ends (high cowl, much lean and corner) shows a sliver of its lining's back, 0.16% of the view, to a driver who leans forward. The inner wall's place (`zFront` in `lining`) is a compromise between all cars. The leak test doesn't draw it.

Round and folded cars: two ways to bend the same skin (`core/body.js`), used by `biedronka`, `babelek`, `kropla`, `bulka`, `jajko` (round) and `cien`, `klin`, `odlamek`, `origami`, `kowadlo` (group Future).
`round` (0 to 1.2, a slider for every car, left alone by the seed) moves the finished points by their position only (`warp`), so patches keep sharing edges and everything cut out later follows. Its reach is measured from the edge of the wheel opening, which it takes to be a circle: keep `archSquare: 2` on round cars. For a rounded tail use `shortDeck: false` with a tall `deckCrown`, not a long hatch.
`facet: true` swaps every curve for a straight twin: lines between knots, a diamond section, chamfered corners, bevelled crowns, eight-sided wheel openings. The crease is lifted over the wheels by itself (`over`). No front number plate on these: it hung off the pointed nose.
Both carry the lean of nose and tail round the corner (`pull`, `rest`), and a last pass pulls crossed columns straight, keeping only what helps. On folded cars the corner takes the whole slope of the side and the undercut with it, or it stands out as a horn above and a fang below; near the top no car's corner may be wider than the side behind it. `test/folds` watches all of it. Leaning ordinary corners back the same way was tried: it gives them a hard edge by the wheel. `tails: 'button'` gives small round tail lamps, `snub: true` says there is no room for hood pressings.

Faces (`core/faces.js`): `plaque()` takes an outline drawn from the front, `at(u, v)` -> [x, y], finds the skin behind it and lays a dark sheet with a frame and bars over the paint. Nothing is cut, so any shape goes on any nose; on a bulging one the sheet lifts itself clear. `band` is the exception: it sinks cells of the nose, lamps included. Tall grilles take the place of the bumper's slot (`tall` in car.js). `mouth` exists only with a moulded bumper. The shapes are borrowed from whole families of cars; no badges, and don't rebuild one real car from them.
A `cab` with `doors: 4` gets a back row (`crew` in car.js): `kolos`. The other Americans are `prezes`, `ranczer` and `byk`.

Campers (`core/campers.js`): `poptop` on any van (`pop`, `high`), `camper` on any pickup without a truck body (`canopy`, `cabin`), truck body `load: 'home'`, `awning` wherever one of these is, and `palace` in fleet.js, built by bus.js. The living boxes are `shell()`s, so they have real windows, doors and an inside; `homeOpen` hands their open edges to the car's count.
The pop-up roof opens like any door: `PopTop` and six `Canvas_n` wedges share one hinge, and each fold turns by its share, so closed they all lie inside the lid. `Slideout` on the American one is a `slide`, like a tram's door. `sideDoor` cuts a sliding door into the right flank of a van (`Door_RR`), `rows` sets rows of seats, `galley` puts a kitchen in. Only the civilian job gets roofs and campers: the others have something standing there.
A motorhome's rear wheels sit in its flanks only with one rear axle and a `loadW`; on other trucks the box stands above the wheels.

SUVs (group SUVs in models.js, `tajga` to `globtroter`): plain `suv` and `offroader` bodies with straight numbers. `core/suv.js` bolts on `rack` (any closed car), `bull` and `steps` (SUVs, off-roaders, pickups, vans); `design()` drops them where the job or the wasteland has something in the same place. `duo: 'cap'` paints the roof behind the front doors. `rows` works on cars too. Mud tyres cost about 800 triangles, the bull bar 280, a spare 450: a car can't afford all three.
Ids are shared by models.js and fleet.js, and fleet.js wins without a word: the American motorhome was `landyacht` for one commit and hid the 1970s coupe of that name. It is `palace` now, and a test compares the two lists.

Army (`core/army.js`, with `loft`, `hatch` and `gun` from armour.js): `scout`, `mrap`, `apc`, `howitzer`, `halftrack`. `slope()` and `wall()` lay boxes on slanted armour, `door()` cuts nothing: it hangs a plate over a dark panel. Only two have an inside: `apc` is built from separate plates because its `Ramp` opens (the angle is worked out so that its edge meets the ground), and `halftrack` has no roof. The half-track's tracks are an ordinary `crawler()` moved back afterwards.
Hovercraft (`core/hover.js`): `hovercraft` (group Boats) and `lander` (Military). They are `build: 'machine'`, not `water`: they stand on the ground at y = 0 on a full skirt, and `vehicle.on` is `cushion`. `ring()` gives an outline as a list of places, so loops of different size and shape still join up: that's how the round nose of the small one runs into its square cockpit. The skirt is two skins, a bag and the fingers under it; the fingers' top edge is hidden inside the bag, high enough that no light shows through at LOD2. `vehicle.hold` is the free lane on the landing craft's deck. The floating in the preview is done by `pose` in app.js, not by the model.
Sci-fi (group of its own): `hovercar`, `rover`, `dropship` in `core/scifi.js`, `walker` in `core/walker.js`. `body()` pulls a hard-edged skin over half sections; a list of sections that turns back into itself makes a hollow hull (the dropship's hold). `reach()` gives the two angles of an arm or a leg for a target. The walker's nodes have `stride: { beats, keys }` instead of `cycle`: joints.js runs smoothly through the keys and round again, without the stop at every beat that `cycle` makes. Angles are measured the short way round (`near()`), because a hanging leg sits exactly where `atan2` jumps. In a game, move the walker forward by the distance the planted foot slides back; one stride (3 beats) covers 2 × height / 4.5 metres. `vehicle.float` is how high something hovers when it works; the models themselves rest on y = 0. `LightGlow` is the material of emitters.
Open cars (group Open top in models.js: `riwiera`, `bryza`, `halny`): `core/open.js`. `top: 'open'` takes the whole roof off, `top: 'targa'` only what is ahead of column `X.B`, and `hoop()` covers the cut. `cover` (`lid`, `cloth`, `humps`) closes the space between the last seats and the boot lid; `presets.js` drops it when the roof is on. `leather` colours the seats through the `Leather` slot. The two lighter detail levels have no lining, so `tub()` puts a floor, walls and block seats into every open car there; before that you could look through them at the road.
Everyday trucks (group Work): `skrzat`, a small cab-over, is only numbers in models.js. `laweta`, the flatbed tow truck, wears `load: 'slide'` (`core/recovery.js`), and so can any other truck: node `Tilt` turns on the frame's end, `Bed` slides on it, and the angle is searched so that the tail stops 2 cm above the road on every size. presets.js keeps the truck long enough for that. `aboard` puts a real car on the deck: built by `buildCar` one detail level lighter and merged into one node, `Carried`. Its paint uses the `Frame` slot (a colour of its own, no rust or pictures), and a car too big for the deck gives way to a Maluch, for which there is always room. With a car aboard the lighter detail levels are far over the usual budget (about 6,700 and 4,500 triangles), because two vehicles are drawn.
People carriers (group Buses): `touring` and `schoolbus` are shapes of bus.js drawn in `core/coaches.js`. A bay with `hold: depth` in shell.js gets a luggage hold dug into its lowest row (only where the inside is built); the flap over it is a node with a hinge. `inside(…, { high: true })` gives a thin floor above the wheels, three steps and benches for two. The school bus moves `Stop_Sign` and `Gate` with joints; its bonnet doesn't open and its rear door is only drawn. A road vehicle's `sign` in fleet.js is painted on its flanks unless the user types something. `gromada`, the minivan, is an estate with `own.sliders`: its rear doors slide, on both sides.
Seats (`core/seats.js`): a node with `seat` on it is a place for one person. A seat drawn as its own node with `part: 'seat'` gets its places by itself, from the size of its cushion; rows in one lump, helms and beds call `place()`; vehicles with nothing to look into have a line in `CREW`. `seating()` runs last in pack.js: it names the places, finds the door and a clear spot outside it. **A new vehicle needs a driver:** `test/seats.test.mjs` fails otherwise, unless it is listed there as one nobody rides in. Passenger cabins that aren't drawn (airliner, business jet) have only their pilots. `rows2()` in car.js moves the seats apart in very short cars; before that the bench of the smallest ones stood in the front seats.

Cargo (`core/holds.js`): a node with `cargo` on it is a space. `cargo()` in parts.js marks its own bed, cars get theirs from `trunks()`, everything else calls `space()` with roughly the room there is. `stowage()` runs last in pack.js: it grows a box from the floor until it bumps into something, tries that several ways and keeps the roomiest, then finds the lids beside it. Fuel and ballast say `mark: false`; `exact` skips the measuring. **A new vehicle that carries things** belongs in the `CARRY` list of `test/cargo.test.mjs`, which also fails when anything drawn stands in a space. None yet: the water bomber's tank, the airliner's and business jet's holds, lockers on campers and fire engines, the hovercraft. A side door that isn't near enough, or a hatch that is only painted, is not listed under `doors`.

## Open ideas, none approved

Interiors coloured by era, a train builder, a shorter list of sliders up front. Known gaps are under "Not done" in the README.

## Elsewhere

- There is no online version any more: Tom had it deleted on 22 December 2026. The Windows app and the command line are what counts; `dist/BadMotors.html` is still made on the way to the app.
- Not in the repository: `dist/` and `tools/out/`. Both can be made again.
