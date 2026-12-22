# BadMotors

Low-poly, game-ready cars from sliders: 10 everyday body types and 25 characters (muscle car, Maluch, state limousine, open 4×4, army trucks…) × 6 eras × 7 jobs. (Working title. Possibly BadChopShop's second engine.)

```bash
npm install
npm start      # the builder, http://localhost:5180/
npm test       # watertight, no folded skin, no daylight in the cabin, no lining outside it, mirrored, in budget, slider torture test, Khronos validator
npm run sheet -- tools/out/x.png "q:sedan:70s r:van:80s:rescue" 2    # contact sheet (needs Playwright)
```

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
| `core/extras.js` | Construction only some cars have: bolt-on wings, open tub and roll bar, chassis with a cargo bed, box or tank, scoops, louvres, spoilers |
| `core/mesh.js` | Welded mesh, creased normals, inset, cut, sweep, lathe |
| `core/glb.js` | GLB writer: hinges, wheels, mass estimate in `extras`, convex hull |
| `core/materials.js` | Material slots, shared by preview and export. Repaint a car through `Paint` |
| `app.js`, `view.js` | The builder page (three.js). `core/` never touches either |

## The GLB

Metres, +Y up, nose +Z, origin on the ground. Part names follow Baltic Drive's `VEHICLE_ASSETS.md`: `Body`, `Door_FL`, `Hood`,
`Trunk`, `Wheel_FL`, `Windshield`, `Window_FL`, `Engine`, `Battery`, `Seat_FL`… Doors and lids pivot on their hinge
(`extras.noor.axis`, `max`; positive opens). Six-wheelers add a middle axle, `Wheel_ML` and `Wheel_MR`; `Wheel_RL`/`Wheel_RR` stay the last one. The recipe is stored in the file, so every car can be rebuilt.

| | Triangles | |
|---|---|---|
| LOD0 | 6,800 to 11,000 | everything opens; interior and engine included |
| LOD1 | under 5,500 | closed, dark glass, no interior |
| LOD2 | under 2,500 | distant traffic |

## Not done

Tried in Godot (Baltic Drive), not in NoorEngine. With extreme sliders a very short car can squeeze its back seat out through the roof. No textures (the UVs are a flat car template, ready for liveries). A plain pickup's
tailgate is a separate part but has no hinge. No buses, trailers,
armoured vehicles, motorbikes or wrecks, and nothing properly round (Beetle, 1950s bubbles): the skin likes a shoulder line. Truck beds are
fixed boxes, so the closed cab is the only part with a lining. Mass figures are guesses from size.
