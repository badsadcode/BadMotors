/** The desktop app: one window around the same page the browser version shows, plus real folders. No network at all. */
import { app, BrowserWindow, ipcMain, dialog, shell, session, Menu } from 'electron';
import { watch, readFileSync, writeFileSync, existsSync, mkdirSync, statSync } from 'node:fs'; import { join, resolve, sep, basename, dirname } from 'node:path'; import { pathToFileURL } from 'node:url';
import { garage, park, parked, place, put, desk, settle, exportsDir, setExports, art } from './home.mjs';
const PAGE = join(__dirname, 'index.html'), HERE = pathToFileURL(PAGE).href, WIN = process.platform === 'win32'; let win;

if (!app.requestSingleInstanceLock()) app.quit(); else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } }); app.on('window-all-closed', () => app.quit());
  app.whenReady().then(open);
}
function open() {
  if (!process.env.BADMOTORS_HOME) settle(join(app.getPath('documents'), 'BadMotors')); Menu.setApplicationMenu(null);
  session.defaultSession.webRequest.onBeforeRequest((d, ok) => ok({ cancel: !/^(file|data|blob|devtools):/.test(d.url) })); session.defaultSession.setPermissionRequestHandler((_, what, ok) => ok(what === 'clipboard-sanitized-write'));
  const memo = join(app.getPath('userData'), 'window.json'); let at = {}; try { at = JSON.parse(readFileSync(memo, 'utf8')); } catch { /* first time */ }
  win = new BrowserWindow({ width: at.width ?? 1440, height: at.height ?? 880, minWidth: 900, minHeight: 600, show: false, title: 'BadMotors', backgroundColor: '#1a1e1f', ...(!WIN && { icon: join(__dirname, 'icon.png') }), titleBarStyle: 'hidden', titleBarOverlay: { color: '#1a1e1f', symbolColor: '#ece9e1', height: 50 }, webPreferences: { preload: join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false } });
  if (at.max) win.maximize(); win.once('ready-to-show', () => win.show()); win.on('close', () => { try { writeFileSync(memo, JSON.stringify({ ...win.getNormalBounds(), max: win.isMaximized() })); } catch { /* not worth a fuss */ } });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); win.webContents.on('will-navigate', (e) => e.preventDefault());
  win.webContents.on('before-input-event', (_, k) => { if (k.type !== 'keyDown') return; if (k.key === 'F11') win.setFullScreen(!win.isFullScreen()); if (k.key === 'F12') win.webContents.toggleDevTools(); });
  win.loadFile(PAGE); eyes();
}
/** The garage folder and the note from an AI helper are watched, so what others save shows up by itself. */
function eyes() {
  const born = Date.now(); let last = born, t1, t2; const tell = (k, v) => { if (win && !win.isDestroyed()) win.webContents.send(k, v); };
  watch(place('garage'), () => { clearTimeout(t1); t1 = setTimeout(() => tell('garage'), 150); });
  watch(place(), (_, f) => { if (f && !/show/.test(f)) return; clearTimeout(t2); t2 = setTimeout(() => { const d = desk.read('show'); if (d && d.at > last) { last = d.at; tell('show', d.recipe); } }, 120); });
}
/** Only our own page may ask. */
const on = (name, fn) => ipcMain.handle(name, (e, ...a) => { if (e.senderFrame?.url.split('#')[0] !== HERE) throw new Error('No.'); return fn(...a); });
const inside = (p, dir) => resolve(p).startsWith(resolve(dir) + sep);
on('garage:list', () => garage()); on('garage:save', (name, recipe) => park(name, recipe)); on('garage:remove', (name) => shell.trashItem(parked(name)));
on('current', (recipe) => desk.write('current', recipe));
on('save', (files) => { if (!Array.isArray(files) || files.some((f) => typeof f.name !== 'string' || !(f.data instanceof Uint8Array || typeof f.data === 'string'))) throw new Error('Those are not files.'); return put(exportsDir(), files); });
on('art:save', art.save); on('art:load', art.load); on('art:drop', art.drop);
/** The picture somebody is painting on. Paint programs often write a new file and rename it, so the folder is watched, not the file. */
let easel = null; const look = (p) => { if (statSync(p).size > 2e8) throw new Error('That file is too large.'); return { name: basename(p), data: new Uint8Array(readFileSync(p)) }; };
function stand(p) { easel?.close(); let t, last = statSync(p).mtimeMs; easel = watch(dirname(p), (_, f) => { if (f && f !== basename(p)) return; clearTimeout(t); t = setTimeout(() => { try { const m = statSync(p).mtimeMs; if (m === last) return; last = m; if (!win.isDestroyed()) win.webContents.send('picture', look(p)); } catch { /* halfway through saving: the next event brings it */ } }, 400); }); easel.on('error', () => {}); }
on('picture:open', async () => { const r = await dialog.showOpenDialog(win, { title: 'A painted template', defaultPath: exportsDir(), properties: ['openFile'], filters: [{ name: 'PNG pictures', extensions: ['png'] }] }); if (r.canceled || !r.filePaths[0]) return null; const f = look(r.filePaths[0]); stand(r.filePaths[0]); return f; });
on('picture:watch', (p) => { if (!inside(p, exportsDir()) || !/\.png$/i.test(p)) throw new Error('No.'); stand(resolve(p)); });
on('reveal', (p) => { const dir = exportsDir(); if (p && inside(p, dir) && existsSync(p)) shell.showItemInFolder(resolve(p)); else return shell.openPath(dir); });
on('pick', async () => { const r = await dialog.showOpenDialog(win, { title: 'Where should exports go?', defaultPath: exportsDir(), properties: ['openDirectory', 'createDirectory'] }); if (!r.canceled && r.filePaths[0]) { mkdirSync(r.filePaths[0], { recursive: true }); setExports(r.filePaths[0]); } return { folder: exportsDir() }; });
on('info', () => { const exe = process.execPath, cli = join(__dirname, 'cli.cjs'), q = (s) => `"${s}"`, cmd = join(exe, '..', WIN ? 'badmotors.cmd' : 'badmotors'); return { folder: exportsDir(), version: app.getVersion(), mcp: { command: exe, args: [cli, 'mcp'], env: { ELECTRON_RUN_AS_NODE: '1' } }, claude: `claude mcp add badmotors --scope user --env ELECTRON_RUN_AS_NODE=1 -- ${q(exe)} ${q(cli)} mcp`, cli: `${WIN ? q(cmd) : cmd} --help` }; });
