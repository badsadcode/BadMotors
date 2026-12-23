/** The folder the app, the command line and AI helpers share: Documents/BadMotors, with a garage of saved recipes and the exports. */
import { mkdirSync, readFileSync, writeFileSync, readdirSync, statSync, existsSync, renameSync, rmSync } from 'node:fs'; import { homedir } from 'node:os'; import { join, basename, resolve, sep } from 'node:path';
import { clean } from '../core/batch.js'; import { isArt, gallery } from '../core/art.js';
const store = process.platform === 'win32' ? process.env.APPDATA ?? join(homedir(), 'AppData/Roaming') : process.platform === 'darwin' ? join(homedir(), 'Library/Application Support') : process.env.XDG_CONFIG_HOME ?? join(homedir(), '.config');
/** The app knows where Documents really is (it may live in OneDrive) and leaves a note for the others. */
const NOTE = join(store, 'BadMotors', 'home.json');
export function home() { if (process.env.BADMOTORS_HOME) return resolve(process.env.BADMOTORS_HOME); try { return JSON.parse(readFileSync(NOTE, 'utf8')).home; } catch { return join(homedir(), 'Documents', 'BadMotors'); } }
export function settle(dir) { mkdirSync(join(store, 'BadMotors'), { recursive: true }); writeFileSync(NOTE, JSON.stringify({ home: dir })); }
export const place = (...p) => { const d = join(home(), ...p); mkdirSync(d, { recursive: true }); return d; };

/** A name that is safe as a file name on every system. */
export const safe = (s) => { const n = String(s ?? '').normalize('NFC').replace(/[<>:"/\\|?*\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().replace(/[. ]+$/, '').slice(0, 60); if (!n) throw new Error('Give it a name first.'); return /^(con|prn|aux|nul|com\d|lpt\d)$/i.test(n) ? n + '_' : n; };
const write = (file, data) => { writeFileSync(file + '.part', data); renameSync(file + '.part', file); }; // never half a file

export function garage() {
  const dir = place('garage'), out = []; for (const f of readdirSync(dir)) { if (!f.endsWith('.json')) continue; try { const p = join(dir, f), j = JSON.parse(readFileSync(p, 'utf8')); out.push({ name: basename(f, '.json'), recipe: clean(j.recipe ?? j), saved: statSync(p).mtimeMs }); } catch { /* not one of ours */ } }
  return out.sort((a, b) => b.saved - a.saved);
}
export function park(name, recipe) { const n = safe(name); write(join(place('garage'), n + '.json'), JSON.stringify({ name: n, recipe: clean(recipe) }, null, 1)); return n; }
export const parked = (name) => { const f = join(place('garage'), safe(name) + '.json'); if (!existsSync(f)) throw new Error(`Nothing in the garage is called ${name}.`); return f; };

/** Pictures people painted, by id: a recipe only names one. Everything that runs in Node finds them through here. */
const frame = (id) => { if (!isArt(id)) throw new Error('That is not a picture of ours.'); return join(home(), 'art', id + '.png'); };
export const art = { save: (id, data) => { if (!(data instanceof Uint8Array) || data.length > 4e7) throw new Error('That is not a picture.'); place('art'); write(frame(id), data); }, load: (id) => (existsSync(frame(id)) ? new Uint8Array(readFileSync(frame(id))) : null), drop: (id) => rmSync(frame(id), { force: true }) };
gallery.find = art.load;

/** Where exports go: chosen in the app, used by the others too. */
const CHOICE = () => join(place(), '.exports.json');
export function exportsDir() { try { const d = JSON.parse(readFileSync(CHOICE(), 'utf8')).folder; if (existsSync(d)) return d; } catch { /* not chosen */ } return place('exports'); }
export const setExports = (folder) => write(CHOICE(), JSON.stringify({ folder }));

/** Files below `dir` and nowhere else, whatever the names say. */
export function put(dir, files) { const root = resolve(dir), done = []; for (const { name, data } of files) { const p = resolve(root, name); if (!p.startsWith(root + sep)) throw new Error('That name points outside the folder: ' + name); mkdirSync(join(p, '..'), { recursive: true }); write(p, data); done.push(p); } return done; }

/** What the app shows right now, and what somebody else would like it to show. */
export const desk = { file: (k) => join(place(), `.${k}.json`), write: (k, recipe) => write(desk.file(k), JSON.stringify({ recipe: clean(recipe), at: Date.now() })), read: (k) => { try { const j = JSON.parse(readFileSync(desk.file(k), 'utf8')); return { recipe: clean(j.recipe), at: j.at }; } catch { return null; } } };
