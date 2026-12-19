// Plekto © 2026 Mads (github.com/Mads000). Alle Rechte vorbehalten, siehe LICENSE.
// Cloud-Backup mit Google Drive: hält die Songs dieses Geräts automatisch mit einer Datei im versteckten
// App-Ordner von Google Drive abgleich. Jedes verbundene Gerät führt seine Änderungen mit diesem Stand zusammen
// (Regeln wie beim Sync, siehe cloudmerge.js). Dazu bis zu drei tägliche Cloud-Backups zum Wiederherstellen.
// Freiwillig: Ohne Verbindung ändert sich nichts. Fotos & Aufnahmen bleiben beim Backup per Datei.
import { tr } from './i18n.js';
import * as db from './storage.js';
import { h, fill, icon, sheet, toast, ask, confirmDialog, alertDialog, actionRow, formRow, relDay, relDate, fullDate, actionSheet, toggle } from './ui.js';
import { exportOneMedia, normMedia, REMOTE_LIST } from './media.js';
import { thisDevice } from './sync.js';
import { NORM, normalizeExisting, importRaw } from './backup.js';
import { trashSong } from './songs.js';
import { loadUserChords } from './chords.js';
import { cloudRound, cloudBase, changedSinceBase, riskyDeletes, CLOUD_STORES } from './cloudmerge.js';
import * as gd from './gdrive.js';

const MAIN = 'plekto-cloud.json';
const BACKUP = /^plekto-backup-(\d{4}-\d{2}-\d{2})\.json$/;
const KEEP_BACKUPS = 3;
const now = () => new Date().toISOString();
const busyView = () => /^#\/(song|set)\//.test(location.hash);
const listView = () => !location.hash || location.hash === '#' || location.hash === '#/';

let status = { state: 'off' };
let running = null, again = false, timer = null, applying = false, redirectResult = null, onPulled = null;
const statusFns = new Set();
function setStatus(s) { status = { ...status, ...s }; statusFns.forEach((fn) => fn(status)); }
export const cloudStatus = () => status;

// Kurztext für die Einstellungen-Übersicht
export function cloudSub() {
  if (!gd.configured() || !gd.connected()) return tr("Aus");
  const s = gd.state();
  if (s.needsLogin || status.state === 'login') return tr("Anmelden");
  if (status.state === 'password') return tr("Passwort nötig");
  if (status.state === 'error') return tr("Fehler");
  return s.lastAt ? relDay(s.lastAt) : tr("An");
}
export const cloudWarn = () => gd.connected() && (!!gd.state().needsLogin || ['login', 'password', 'error'].includes(status.state));

// ---------- Start ----------
// Ganz früh beim Start (vor dem Router). true = die App leitet gerade zu Google weiter (stilles Neu-Anmelden).
export function cloudEarly() {
  if (!gd.configured()) return false;
  try { redirectResult = gd.handleRedirect(); } catch (e) { console.warn('Cloud-Anmeldung', e); }
  if (redirectResult) return false;
  return trySilentLogin('start');
}

function trySilentLogin(why) {
  const s = gd.state();
  if (!gd.connected() || gd.tokenValid() || s.needsLogin || !navigator.onLine) return false;
  const last = Number(sessionStorage.getItem('gd-tried') || 0);
  if (Date.now() - last < (why === 'start' ? 60e3 : 10 * 60e3)) return false;
  sessionStorage.setItem('gd-tried', String(Date.now()));
  gd.login({ silent: true });
  return true;
}

// Nach dem ersten Anzeigen: Abgleich starten und auf Änderungen hören
export function startCloud({ pulled } = {}) {
  onPulled = pulled || null;
  if (!gd.configured()) return;
  if (redirectResult === 'ok') {
    toast(tr("Mit Google Drive verbunden"), 2500);
    gd.fetchEmail().then((email) => { if (email) gd.setState({ email }); });
  } else if (redirectResult === 'error') alertDialog(tr("Anmeldung nicht abgeschlossen"), tr("Google hat die Anmeldung abgebrochen. Du kannst es unter Einstellungen → Cloud-Backup erneut versuchen."));
  if (!gd.connected()) return;
  db.onDataChange(() => { if (!applying) schedule(4000); });
  window.addEventListener('hashchange', () => { if (!busyView() && status.pending) schedule(800); });
  window.addEventListener('online', () => schedule(1000));
  window.addEventListener('plekto-media-cloud', () => schedule(1500));
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      if (gd.tokenValid()) schedule(500);
      else if (listView()) trySilentLogin('focus');
    } else if (timer && gd.tokenValid()) { clearTimeout(timer); timer = null; syncNow().catch(() => {}); }
  });
  schedule(1200);
}

function schedule(ms) {
  if (!gd.connected()) return;
  clearTimeout(timer);
  timer = setTimeout(() => { timer = null; syncNow().catch(() => {}); }, ms);
}

// ---------- Lesen & Schreiben der Cloud-Datei ----------
class CloudError extends Error { constructor(kind, msg) { super(msg || kind); this.kind = kind; } }

async function parseDoc(text) {
  let obj = JSON.parse(text);
  if (gd.isEncrypted(obj)) {
    const k = gd.state().key;
    if (!k || k.salt !== obj.salt) throw new CloudError('password', tr("Die Cloud-Daten sind mit einem Passwort geschützt."));
    try { obj = JSON.parse(await gd.decrypt(obj, k)); } catch { throw new CloudError('password', tr("Das Passwort passt nicht zu den Cloud-Daten.")); }
  }
  if (obj?.app !== 'plekto') throw new CloudError('format', tr("Die Cloud-Datei stammt nicht von Plekto."));
  const format = Number(obj.format) || 1;
  if (format > db.DATA_VERSION) throw new CloudError('newer', tr("Die Cloud-Daten stammen aus einer neueren Plekto-Version. Bitte App aktualisieren."));
  if (format < db.DATA_VERSION) obj = db.migrate(obj, format);
  const doc = { ...normalizeExisting(obj) };
  doc.tombstones = (Array.isArray(obj.tombstones) ? obj.tombstones : []).filter((t) => t && typeof t.id === 'string' && typeof t.deletedAt === 'string');
  return doc;
}

async function serialize(doc) {
  const out = { app: 'plekto', kind: 'cloud', format: db.DATA_VERSION, savedAt: now(), tombstones: doc.tombstones };
  for (const st of CLOUD_STORES) out[st] = doc[st];
  const text = JSON.stringify(out);
  const k = gd.state().key;
  return k ? gd.encrypt(text, k) : text;
}

const sameData = (a, b) => CLOUD_STORES.every((st) => JSON.stringify(a[st]) === JSON.stringify(b[st])) && JSON.stringify(a.tombstones) === JSON.stringify(b.tombstones);

// Änderungen aus der Cloud auf diesem Gerät eintragen. Gelöschte Songs landen in „Zuletzt gelöscht“.
async function applyLocal(w) {
  const last = await db.getSetting('syncDriveBackupAt');
  if (!last || Date.now() - Date.parse(last) > 6 * 3600e3) {
    await db.addBackup(tr("Vor Cloud-Abgleich"));
    await db.setSetting('syncDriveBackupAt', now());
  }
  const songs = new Map((await db.getAll('songs')).map((s) => [s.id, s]));
  for (const id of w.trash) { const s = songs.get(id); if (s) await trashSong(s); }
  const put = w.put.flatMap(([st, o]) => { if (!NORM[st]) return []; try { const n = NORM[st](o); delete n._genId; return [[st, n]]; } catch { return []; } });
  await db.applyBatch(put, w.del.filter(([st]) => db.DATA_STORES.includes(st) || st === 'tombstones' || st === 'trash'));
  const touched = new Set(put.filter(([st]) => st === 'songs').map(([, s]) => s.id));
  if (touched.size) {
    const refs = new Set();
    for (const [st, s] of put) if (st === 'songs') for (const sec of s.sections) for (const b of sec.blocks) if (b.type === 'tab' && b.tabId) refs.add(b.tabId);
    const stale = (await db.getAll('tabs')).filter((t) => touched.has(t.songId) && !refs.has(t.id)).map((t) => ['tabs', t.id]);
    if (stale.length) await db.deleteMany(stale);
  }
  await loadUserChords();
}

// ---------- Ein Abgleich ----------
export function syncNow(opts = {}) {
  if (running) { again = true; return running; }
  running = (async () => {
    try {
      for (let i = 0; i < 3; i++) {
        again = false;
        await round(opts);
        if (!again) break;
      }
    } finally { running = null; }
  })();
  return running;
}

async function round({ manual = false } = {}) {
  if (!gd.configured() || !gd.connected()) return setStatus({ state: 'off' });
  if (!gd.tokenValid()) return setStatus({ state: 'login', pending: true });
  if (!navigator.onLine) return setStatus({ state: 'offline', pending: true });
  if (gd.state().paused && !manual) return setStatus({ state: 'paused' });
  setStatus({ state: 'syncing' });
  try {
    await db.flush();
    const files = await gd.listFiles();
    const main = files.find((f) => f.name === MAIN);
    const st = gd.state();
    const local = normalizeExisting(await db.snapshot());
    const tomb = await db.getAll('tombstones');
    // Basis nur, wenn sie zu genau dieser Cloud-Datei gehört – sonst sähe ein leerer Stand aus wie „alles gelöscht“
    const base = main && st.fileId === main.id ? await db.getSetting('syncDriveBase', null) : null;
    if (main && base && String(main.version) === st.version && !changedSinceBase(local, base)) {
      await dailyBackup(files, null, main);
      await syncMedia(files, base);
      return setStatus({ state: 'ok', pending: false, error: null });
    }
    const remoteChanged = !main || String(main.version) !== st.version;
    // Ein Song ist gerade offen: nichts hineinschreiben, solange die Cloud Neues hat – später weiter
    if (remoteChanged && main && busyView() && !manual) return setStatus({ state: 'ok', pending: true });
    const doc = main ? await parseDoc(await gd.download(main.id)) : null;
    const r = cloudRound({ local, localTomb: tomb, doc, base });
    const risky = riskyDeletes(r, local.songs.filter((s) => !s.sample).length);
    if (risky && !(await confirmDialog(tr("Cloud-Abgleich"), tr("Laut Cloud wurden {0} Songs auf einem anderen Gerät gelöscht. Hier auch löschen? Sie landen in „Zuletzt gelöscht“.", risky), { ok: tr("Löschen"), destructive: true }))) {
      gd.setState({ paused: true });
      return setStatus({ state: 'paused' });
    }
    if (r.local.put.length || r.local.del.length || r.local.trash.length) {
      applying = true;
      try { await applyLocal(r.local); } finally { applying = false; }
      if (onPulled && r.plan.items.some((x) => x.kind !== 'push' && x.kind !== 'delRemote')) onPulled();
    }
    let info = main;
    let text = null;
    if (!doc || !sameData(doc, r.doc)) {
      if (main) {
        const meta = await gd.fileMeta(main.id);
        if (String(meta.version) !== String(main.version)) { again = true; return; }
      }
      text = await serialize(r.doc);
      info = await gd.upload(MAIN, text, main?.id);
    }
    const localAfter = normalizeExisting(await db.snapshot());
    await db.setSetting('syncDriveBase', cloudBase(localAfter, await db.getAll('tombstones'), r.doc));
    gd.setState({ version: String(info.version), fileId: info.id, lastAt: now(), paused: false, lastSummary: r.summary.text });
    if (r.plan.items.length) addLog({ at: now(), items: r.plan.items.filter((x) => x.store === 'songs').map((x) => ({ t: r.doc.songs.find((d) => d.id === x.id)?.title || x.title, k: x.kind, n: !!x.isNew })), others: r.plan.items.filter((x) => x.store !== 'songs').length, kept: r.kept });
    if (info.size) gd.setState({ size: Number(info.size) });
    await dailyBackup(files, text, info);
    await syncMedia(files, r.doc);
    if (r.plan.items.some((x) => x.kind === 'pull' || x.kind === 'merge' || x.kind === 'conflict' || x.kind === 'delLocal') && (manual || r.kept)) toast(tr("Cloud: {0}", r.summary.text), 3000);
    setStatus({ state: 'ok', pending: false, error: null });
  } catch (e) {
    if (gd.isAuthError(e)) { gd.setState({ token: null, exp: 0 }); return setStatus({ state: 'login', pending: true }); }
    if (e instanceof CloudError && e.kind === 'password') return setStatus({ state: 'password', error: e.message });
    console.warn('Cloud-Abgleich fehlgeschlagen', e);
    setStatus({ state: 'error', error: String(e.message || e) });
    if (manual) throw e;
  }
}

// ---------- Aufnahmen (und Fotos), die der Nutzer einzeln für die Cloud markiert hat ----------
// Je Medium eine eigene Datei „plekto-media-<songId>__<id>.json“ (mit Passwort verschlüsselt wie die Songs).
// „mediaKnown“ merkt, was dieses Gerät schon in der Cloud gesehen hat: Fehlt es danach in der Cloud, wurde es
// woanders herausgenommen (hier nur Haken weg, die Aufnahme bleibt). Fehlt es hier, wurde es hier gelöscht.
const MEDIA = /^plekto-media-(.+)__([^_]+)\.json$/;
const mediaName = (m) => `plekto-media-${m.songId}__${m.id}.json`;
async function mediaText(m) {
  const { cloud, cloudAt, dirty, ...rest } = await exportOneMedia(m.id);
  const text = JSON.stringify({ app: 'plekto', kind: 'media', m: rest });
  const k = gd.state().key;
  return k ? gd.encrypt(text, k) : text;
}
async function readMedia(f) {
  try {
    let obj = JSON.parse(await gd.download(f.id));
    if (gd.isEncrypted(obj)) { const k = gd.state().key; if (!k || k.salt !== obj.salt) return null; obj = JSON.parse(await gd.decrypt(obj, k)); }
    if (obj?.app !== 'plekto' || obj.kind !== 'media') return null;
    return { ...normMedia(obj.m), cloud: true, cloudAt: f.modifiedTime };
  } catch (e) { if (gd.isAuthError(e)) throw e; console.warn('Cloud-Medium übersprungen', f.name, e); return null; }
}
// Liste der Aufnahmen, die nur auf einem Gerät liegen (ohne Ton): Die anderen Geräte zeigen dann
// im Song „Aufnahme auf iPhone“ an. Je Gerät eine kleine Datei „plekto-medialist-<Geräte-ID>.json“.
const MLIST = /^plekto-medialist-(.+)\.json$/;
async function syncMediaList(files, all) {
  const me = await thisDevice();
  const items = all.filter((m) => m.kind === 'audio' && !m.cloud).map((m) => ({ id: m.id, songId: m.songId, name: m.name, duration: Math.round(m.duration || 0), createdAt: m.createdAt }));
  const mine = files.find((f) => f.name === `plekto-medialist-${me.id}.json`);
  const sig = JSON.stringify([me.name, items]);
  const st = gd.state();
  if (sig !== st.mediaListSig || !mine) {
    if (items.length || mine) {
      const text = JSON.stringify({ app: 'plekto', kind: 'medialist', device: me.name, items });
      const k = st.key;
      await gd.upload(`plekto-medialist-${me.id}.json`, k ? await gd.encrypt(text, k) : text, mine?.id);
    }
    gd.setState({ mediaListSig: sig });
  }
  // Listen der anderen Geräte nur neu laden, wenn sich ihre Datei geändert hat
  let cache = {};
  try { cache = JSON.parse(localStorage.getItem(REMOTE_LIST)) || {}; } catch { /* leer */ }
  const next = {};
  let changed = false;
  for (const f of files) {
    const x = MLIST.exec(f.name);
    if (!x || x[1] === me.id) continue;
    if (cache[x[1]]?.at === f.modifiedTime) { next[x[1]] = cache[x[1]]; continue; }
    changed = true;
    try {
      let obj = JSON.parse(await gd.download(f.id));
      if (gd.isEncrypted(obj)) { const k = gd.state().key; if (!k || k.salt !== obj.salt) continue; obj = JSON.parse(await gd.decrypt(obj, k)); }
      if (obj?.kind !== 'medialist' || !Array.isArray(obj.items)) continue;
      next[x[1]] = { at: f.modifiedTime, device: String(obj.device || '').slice(0, 40), items: obj.items.filter((i) => i && typeof i.id === 'string' && typeof i.songId === 'string').slice(0, 2000) };
    } catch (e) { if (gd.isAuthError(e)) throw e; }
  }
  if (changed || Object.keys(cache).length !== Object.keys(next).length) {
    try { localStorage.setItem(REMOTE_LIST, JSON.stringify(next)); } catch { /* voll */ }
    window.dispatchEvent(new Event('plekto-remote-media'));
  }
}

async function syncMedia(files, doc) {
  const known = new Set(gd.state().mediaKnown || []);
  const save = () => gd.setState({ mediaKnown: [...known] });
  const remote = new Map();
  for (const f of files) { const x = MEDIA.exec(f.name); if (x) remote.set(x[2], { ...f, songId: x[1] }); }
  const all = await db.getAll('media');
  await syncMediaList(files, all);
  if (!remote.size && !all.some((m) => m.cloud) && !known.size) return;
  const local = new Map(all.map((m) => [m.id, m]));
  const songIds = new Set([...(await db.getAll('songs')), ...(await db.getAll('trash'))].map((s) => s.id));
  const gone = new Set((doc?.tombstones || []).map((t) => t.id));
  const put = async (m) => { applying = true; try { await db.put('media', m); } finally { applying = false; } };
  let down = 0;
  for (const [id, f] of remote) {
    const m = local.get(id);
    if (!m) {
      // Hier gelöscht, oder der Song ist endgültig weg: auch aus der Cloud nehmen
      if (known.has(id) || (gone.has(f.songId) && !songIds.has(f.songId))) { await gd.removeFile(f.id).catch(() => {}); known.delete(id); save(); continue; }
      if (!songIds.has(f.songId)) continue; // Song kommt erst noch
      const n = await readMedia(f);
      if (n) { await put(n); known.add(id); save(); down++; }
      continue;
    }
    if (!m.cloud) {
      if (known.has(id)) { await gd.removeFile(f.id).catch(() => {}); known.delete(id); save(); }
      else { m.cloud = true; m.cloudAt = f.modifiedTime; await put(m); known.add(id); save(); }
      continue;
    }
    known.add(id);
    if (m.dirty) {
      const info = await gd.uploadBig(mediaName(m), await mediaText(m), f.id);
      delete m.dirty; m.cloudAt = info.modifiedTime; await put(m);
    } else if (m.cloudAt !== f.modifiedTime) {
      const n = await readMedia(f);
      if (n) { m.name = n.name; m.cloudAt = f.modifiedTime; await put(m); }
    }
    save();
  }
  for (const m of all) {
    if (!m.cloud || remote.has(m.id)) continue;
    if (known.has(m.id)) { m.cloud = false; delete m.dirty; delete m.cloudAt; await put(m); known.delete(m.id); save(); continue; }
    const info = await gd.uploadBig(mediaName(m), await mediaText(m));
    delete m.dirty; m.cloudAt = info.modifiedTime; await put(m); known.add(m.id); save();
  }
  if (down) { toast(down === 1 ? tr("Cloud: 1 Aufnahme geladen") : tr("Cloud: {0} Aufnahmen geladen", down), 2500); onPulled?.(); }
}

// Höchstens ein Cloud-Backup pro Tag, die letzten drei bleiben
async function dailyBackup(files, text, main) {
  const today = now().slice(0, 10);
  const backups = files.filter((f) => BACKUP.test(f.name)).sort((a, b) => b.name.localeCompare(a.name));
  if (backups.some((f) => f.name.includes(today)) || !main) return;
  const content = text || await gd.download(main.id);
  await gd.upload(`plekto-backup-${today}.json`, content);
  for (const old of backups.slice(KEEP_BACKUPS - 1)) await gd.removeFile(old.id).catch(() => {});
}

// ---------- Aktionen ----------
export function connect() {
  if (!gd.configured()) return openCloudGuide();
  gd.setState({ needsLogin: false, paused: false });
  gd.login();
}

async function disconnect() {
  if (!(await confirmDialog(tr("Cloud-Backup trennen?"), tr("Deine Songs bleiben auf diesem Gerät und in der Cloud. Es wird nur nicht mehr abgeglichen."), { ok: tr("Trennen"), destructive: true }))) return false;
  const token = gd.state().token;
  if (token) fetch('https://oauth2.googleapis.com/revoke?token=' + encodeURIComponent(token), { method: 'POST' }).catch(() => {});
  gd.clearState();
  try { localStorage.removeItem(REMOTE_LIST); } catch { /* egal */ }
  await db.setSetting('syncDriveBase', null);
  setStatus({ state: 'off', pending: false, error: null });
  return true;
}

async function setPassword() {
  const pw = await ask(tr("Passwort für die Cloud"), { type: 'password', ok: tr("Weiter"), message: tr("Gilt für alle Geräte. Ohne Passwort lassen sich die Cloud-Daten nicht mehr öffnen – gut merken!") });
  if (!pw) return false;
  const again2 = await ask(tr("Passwort wiederholen"), { type: 'password', ok: tr("Speichern") });
  if (again2 !== pw) { alertDialog(tr("Passwörter verschieden"), tr("Bitte noch einmal versuchen.")); return false; }
  gd.setState({ key: await gd.deriveKey(pw), version: null });
  await syncNow({ manual: true }).catch((e) => alertDialog(tr("Cloud-Abgleich fehlgeschlagen"), String(e.message || e)));
  toast(tr("Cloud-Daten sind jetzt verschlüsselt"));
  return true;
}

async function enterPassword() {
  const pw = await ask(tr("Passwort der Cloud-Daten"), { type: 'password', ok: tr("Entsperren") });
  if (!pw) return false;
  const files = await gd.listFiles();
  const main = files.find((f) => f.name === MAIN);
  if (!main) return false;
  const env = JSON.parse(await gd.download(main.id));
  if (!gd.isEncrypted(env)) { gd.setState({ key: null }); await syncNow({ manual: true }); return true; }
  const k = await gd.deriveKey(pw, env.salt);
  try { await gd.decrypt(env, k); } catch { alertDialog(tr("Falsches Passwort"), tr("Bitte noch einmal versuchen.")); return false; }
  gd.setState({ key: k });
  await syncNow({ manual: true }).catch(() => {});
  return true;
}

async function removePassword() {
  if (!(await confirmDialog(tr("Passwort entfernen?"), tr("Die Cloud-Daten sind dann nur noch durch dein Google-Konto geschützt."), { ok: tr("Entfernen") }))) return false;
  gd.setState({ key: null, version: null });
  await syncNow({ manual: true }).catch((e) => alertDialog(tr("Cloud-Abgleich fehlgeschlagen"), String(e.message || e)));
  return true;
}

async function restoreBackup(f) {
  try {
    const doc = await parseDoc(await gd.download(f.id));
    const raw = { app: 'plekto', format: db.DATA_VERSION, kind: 'full', exportedAt: f.modifiedTime, settings: [] };
    for (const st of CLOUD_STORES) raw[st] = doc[st];
    if (await importRaw(raw, { title: tr("Cloud-Backup") })) { await loadUserChords(); onPulled?.(); }
  } catch (e) { alertDialog(tr("Cloud-Backup lässt sich nicht öffnen"), String(e.message || e)); }
}

// ---------- Verlauf (nur auf diesem Gerät, die letzten 10 Abgleiche mit Änderungen) ----------
const LOG = 'plekto-cloud-log';
const readLog = () => { try { return JSON.parse(localStorage.getItem(LOG)) || []; } catch { return []; } };
function addLog(entry) { try { localStorage.setItem(LOG, JSON.stringify([entry, ...readLog()].slice(0, 10))); } catch { /* voll */ } }
const KIND = {
  push: [tr("Hochgeladen"), 'up'], pull: [tr("Heruntergeladen"), 'down'], merge: [tr("Zusammengeführt"), 'sync'],
  conflict: [tr("Konflikt – neuere Fassung gilt"), 'sync'], delLocal: [tr("Hier gelöscht"), 'trash'], delRemote: [tr("In der Cloud gelöscht"), 'trash'],
  delLocalConflict: [tr("Behalten, anderswo gelöscht"), 'check'], delRemoteConflict: [tr("Behalten, anderswo gelöscht"), 'check'],
};

function openDetails(backups) {
  const s = gd.state();
  const label = (t) => h('div', { class: 'form-label' }, t);
  const val = (t) => h('span', { class: 'muted' }, t);
  const log = readLog();
  const body = h('div', null,
    h('div', { class: 'form-group' },
      formRow(tr("Zuletzt abgeglichen"), val(s.lastAt ? fullDate(s.lastAt) : tr("noch nie")), status.error || null, 'sync'),
      s.email && formRow(tr("Konto"), val(s.email), null, 'globe'),
      s.size && formRow(tr("Größe in der Cloud"), val(s.size < 1048576 ? `${Math.max(1, Math.round(s.size / 1024))} KB` : `${(s.size / 1048576).toFixed(1)} MB`), null, 'storage'),
      formRow(tr("Verschlüsselt"), val(s.key ? tr("Ja, mit Passwort") : tr("Nein")), null, 'key')),
    label(tr("Letzte Änderungen")),
    log.length ? log.map((e) => h('div', { class: 'form-group' },
      formRow(fullDate(e.at), null, null, 'clock'),
      e.items.map((it) => { const [txt, ic] = KIND[it.k] || [it.k, 'sync']; return formRow(it.t, val(it.n && it.k === 'push' ? tr("Neu hochgeladen") : it.n && it.k === 'pull' ? tr("Neu heruntergeladen") : txt), null, ic); }),
      e.kept ? formRow(e.kept === 1 ? tr("1 ältere Fassung als Version aufgehoben") : tr("{0} ältere Fassungen als Version aufgehoben", e.kept), null, null, 'copy') : null,
      e.others ? formRow(tr("Weitere Änderungen (Griffe, Ordner, Setlisten …)"), val(String(e.others)), null, 'folder') : null))
      : h('div', { class: 'form-group' }, formRow(tr("Noch keine – alles war gleich"), null, null, 'check')),
    label(tr("Cloud-Backups")),
    h('div', { class: 'form-group' }, backups?.length ? backups.map((f) => formRow(fullDate(f.modifiedTime), val(f.size ? `${Math.max(1, Math.round(f.size / 1024))} KB` : ''), null, 'doc')) : formRow(tr("Noch keins – entsteht einmal am Tag"), null, null, 'doc')));
  sheet({ title: tr("Abgleich-Details"), body, full: true, right: { label: tr("Fertig"), bold: true } });
}

// ---------- Einstellungen-Seite ----------
// Liefert den Inhalt der Seite „Cloud-Backup“; zeichnet sich bei Änderungen selbst neu.
export function cloudPage() {
  const box = h('div', { class: 'cloud-page' });
  let backups = null;
  const draw = () => {
    const s = gd.state();
    const on = gd.configured() && gd.connected();
    const label = (t) => h('div', { class: 'form-label' }, t);
    if (!on) {
      fill(box,
        h('div', { class: 'form-group' },
          actionRow(gd.configured() ? tr("Mit Google Drive verbinden") : tr("Noch nicht eingerichtet"), connect, { iconName: 'sync' }),
          actionRow(tr("So funktioniert's"), openCloudGuide, { iconName: 'info' })),
        h('p', { class: 'form-foot' }, tr("Sichert deine Songs automatisch in deinem Google Drive und gleicht sie zwischen deinen Geräten ab.")));
      return;
    }
    const st = status.state;
    const stateText = s.needsLogin || st === 'login' ? tr("Neu anmelden nötig") : st === 'syncing' ? tr("Gleicht ab …") : st === 'password' ? tr("Passwort nötig") : st === 'error' ? tr("Fehler") : st === 'paused' ? tr("Pausiert") : st === 'offline' ? tr("Offline") : s.lastAt ? relDate(s.lastAt) : tr("Bereit");
    fill(box,
      h('div', { class: 'form-group' },
        h('button', { class: 'form-row action', onClick: () => openDetails(backups) }, icon('sync', 'row-icon'),
          h('span', { class: 'lbl' }, tr("Zuletzt abgeglichen"), h('small', null, status.error && st !== 'ok' ? status.error : (s.lastSummary || null))),
          h('span', { class: 'muted' + (cloudWarn() ? ' warn' : '') }, stateText), icon('chevron', 'small chev')),
        s.email && formRow(tr("Konto"), h('span', { class: 'muted' }, s.email), null, 'globe'),
        (s.needsLogin || st === 'login')
          ? actionRow(tr("Bei Google anmelden"), connect, { iconName: 'sync' })
          : st === 'password'
            ? actionRow(tr("Passwort eingeben …"), async () => { if (await enterPassword()) draw(); }, { iconName: 'key' })
            : actionRow(tr("Jetzt abgleichen"), async () => { gd.setState({ paused: false }); await syncNow({ manual: true }).catch((e) => alertDialog(tr("Cloud-Abgleich fehlgeschlagen"), String(e.message || e))); loadBackups(); }, { iconName: 'sync' })),
      label(tr("Cloud-Backups")),
      h('div', { class: 'form-group' },
        backups == null ? formRow(tr("Wird geladen …"), null, null, 'doc')
          : backups.length ? backups.map((f) => actionRow(fullDate(f.modifiedTime), () => actionSheet(tr("Cloud-Backup vom {0}", fullDate(f.modifiedTime)), [{ label: tr("Wiederherstellen …"), icon: 'download', onClick: () => restoreBackup(f) }]), { iconName: 'doc' }))
            : formRow(tr("Noch keins – entsteht einmal am Tag"), null, null, 'doc')),
      label(tr("Aufnahmen")),
      h('div', { class: 'form-group' },
        formRow(tr("Neue Aufnahmen in die Cloud"), toggle(!!s.mediaAuto, (v) => gd.setState({ mediaAuto: v })), null, 'mic')),
      h('p', { class: 'form-foot' }, tr("Einzelne Aufnahmen kannst du jederzeit über ··· neben der Aufnahme in die Cloud geben oder herausnehmen. Aufnahmen brauchen Platz in deinem Google Drive.")),
      label(tr("Sicherheit")),
      h('div', { class: 'form-group' },
        s.key ? actionRow(tr("Passwort entfernen"), async () => { if (await removePassword()) draw(); }, { iconName: 'key' })
          : actionRow(tr("Mit Passwort verschlüsseln …"), async () => { if (await setPassword()) draw(); }, { iconName: 'key' }),
        actionRow(tr("So funktioniert's"), openCloudGuide, { iconName: 'info' }),
        actionRow(tr("Trennen"), async () => { if (await disconnect()) draw(); }, { danger: true, iconName: 'trash' })));
  };
  const loadBackups = async () => {
    if (!gd.tokenValid()) { backups = []; return draw(); }
    try { backups = (await gd.listFiles()).filter((f) => BACKUP.test(f.name)).sort((a, b) => b.name.localeCompare(a.name)); } catch { backups = []; }
    draw();
  };
  const onStatus = () => { if (!box.isConnected && box.dataset.drawn) { statusFns.delete(onStatus); return; } draw(); };
  statusFns.add(onStatus);
  draw();
  box.dataset.drawn = '1';
  if (gd.connected()) loadBackups();
  return box;
}

// ---------- Anleitung in der App ----------
export function openCloudGuide() {
  const step = (n, title, text) => h('li', { class: 'guide-step' }, h('span', { class: 'guide-num' }, String(n)), h('div', null, h('b', null, title), text && h('p', null, text)));
  const body = h('div', { class: 'guide' },
    h('div', { class: 'form-label' }, tr("Einrichten (1 Minute)")),
    h('ol', { class: 'guide-list' },
      step(1, tr("Verbinden"), tr("Einstellungen → Cloud-Backup → „Mit Google Drive verbinden“.")),
      step(2, tr("Bei Google anmelden"), tr("Konto wählen und den Zugriff erlauben.")),
      step(3, tr("Fertig"), tr("Jede Änderung wird nach ein paar Sekunden gesichert. Beim Öffnen holt Plekto den neuesten Stand."))),
    h('div', { class: 'form-label' }, tr("Gut zu wissen")),
    h('ol', { class: 'guide-list' },
      step('•', tr("Mehrere Geräte"), tr("Auf jedem Gerät mit demselben Google-Konto verbinden. Wurde derselbe Song auf zwei Geräten geändert, gilt die neuere Fassung, die ältere bleibt als Version.")),
      step('•', tr("Sicher"), tr("Plekto sieht nur einen eigenen, versteckten Ordner, nicht deine anderen Dateien. Mit Passwort sind die Daten zusätzlich verschlüsselt.")),
      step('•', tr("Nur bei offener App"), tr("Ab und zu leitet Plekto beim Öffnen kurz zu Google weiter, um die Anmeldung zu erneuern.")),
      step('•', tr("Cloud-Backups"), tr("Die letzten 3 Tage lassen sich wiederherstellen.")),
      step('•', tr("Aufnahmen"), tr("Bleiben erst einmal nur auf dem Gerät. Einzelne Aufnahmen gibst du über ··· neben der Aufnahme → „In der Cloud sichern“ dazu, sie erscheinen dann auch auf deinen anderen Geräten. Fotos sicherst du weiter mit einer Backup-Datei.")),
      step('•', tr("Löschen"), tr("Gelöschte Songs landen auch auf den anderen Geräten zuerst in „Zuletzt gelöscht“."))));
  sheet({ title: tr("Cloud-Backup"), body, full: true, right: { label: tr("Fertig"), bold: true } });
}
