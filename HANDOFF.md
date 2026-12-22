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

## Open ideas, none approved

Interiors coloured by era, a train builder, buses, semi-trailers, excavators and loaders, motorbikes, a shorter list of sliders up front, properly round cars. Known gaps are under "Not done" in the README.

## Elsewhere

- The web version is a private artifact, "BadMotors car builder": https://claude.ai/artifact/X8NsrQ6svPoug22V8tJo7T. It matches `a8e76ba` (version `1797973178-553f`), so it still has the old layout, and doesn't follow the repository by itself.
- The garage in the web version lives in the browser and doesn't move to the app. Save those vehicles as GLB, or copy their recipes, and open them in the app.
- Not in the repository: `dist/` and `tools/out/`. Both can be made again.
