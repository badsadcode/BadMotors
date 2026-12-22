# Handoff: BadMotors, from the cloud session to a local one

State at 22 December 2026. The code this describes is `a8e76ba` on `main`. Everything worth keeping from the cloud container is in the repository.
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

## Do this first: the window on real Windows

| What | Checked where |
|---|---|
| Test suites (geometry, GLB validator, paint, batch, AI server) | Linux: all pass |
| The page and the offline file, in Chromium | Linux: pass, offline file with the network cut |
| The desktop window: garage, export to disk, live updates from the AI server | Linux, through `tools/app-ui.mjs`: passes |
| `BadMotors.exe` as command line and AI server, Polish file names included | Under Wine: works |
| **`BadMotors.exe` as a window** | **Never seen.** It would not appear under Wine. Cause not found: a trace at the top of `main.cjs` never ran, so it stopped before our code, or Wine did |
| Building or testing on Windows | Never tried |

So:

1. Run the packed EXE. Check: the window opens, the title-bar buttons sit clear of Export, a vehicle draws, Save and Export write files, "Show in folder" and "Change folder" work, removing from the garage goes to the Recycle Bin.
2. Set `EXE` to the packed EXE and run `node tools/app-ui.mjs`. In PowerShell:

```powershell
$env:EXE = "dist\BadMotors-win32-x64\BadMotors.exe"; node tools/app-ui.mjs
```

3. If no window appears, run `badmotors.cmd list` in the unpacked folder. If that prints the vehicles, the engine is fine and the trouble is in `app/main.mjs` or the graphics driver; try the EXE with `--disable-gpu`. F12 opens the developer tools.
4. Connect Claude Code with the line under **Export > Connect an AI**. That exact line has not been run either. If PowerShell trips over the `--`, use Command Prompt or the JSON next to it.

Likely Windows snags, none of them confirmed:
- `tools/app.mjs` zips with `tar -a`. Windows' own `tar` can write ZIP, Git Bash's can't, so run it from PowerShell or Command Prompt.
- `tools/ui.mjs` calls `python3` once, to look inside a ZIP. On Windows it may be called `python`.
- The EXE isn't signed, so SmartScreen warns on the first run.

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

- **Old recipes must keep building the same car.** New sliders go at the **end** of `CONTROLS` in `core/presets.js`; if a seed shouldn't vary them, add them to `RIG` next to it. Last checked: 160 recipes identical to `172ec19`.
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

- The web version is a private artifact, "BadMotors car builder": https://claude.ai/artifact/X8NsrQ6svPoug22V8tJo7T. It matches `a8e76ba` (version `1797973178-553f`) and doesn't follow the repository by itself.
- The garage in the web version lives in the browser and doesn't move to the app. Save those vehicles as GLB, or copy their recipes, and open them in the app.
- Not in the repository: `dist/` and `tools/out/`. Both can be made again.
