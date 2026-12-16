// Plekto © 2026 Mads (github.com/Mads000). Alle Rechte vorbehalten, siehe LICENSE.
// App-Paket: eine ZIP mit dem kompletten App-Code plus einem aktuellen Daten-Backup – für den Notfall,
// falls die Website einmal nicht erreichbar ist. Am PC entpacken und „Plekto starten.bat“ doppelklicken.
// Wird nur auf Knopfdruck und nur online gebaut. Diese Datei steht absichtlich nicht in der ASSETS-Liste des
// Service Workers: Sie und die geladenen Dateien landen nicht im Offline-Speicher der App.
import { tr } from './i18n.js';
import { toast, offerFile, confirmDialog, alertDialog } from './ui.js';
import { buildBackup, backupBlob, markFileExported } from './backup.js';
import * as db from './storage.js';

// ---------- ZIP (ohne Kompression, reicht für ~2 MB) ----------
const CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
  return t;
})();
function crc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = CRC[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function dosTime(d) {
  return { time: (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), date: ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate() };
}
export function makeZip(files) {
  const enc = new TextEncoder();
  const { time, date } = dosTime(new Date());
  const parts = [], central = [];
  let offset = 0;
  for (const f of files) {
    const name = enc.encode(f.path);
    const data = f.data;
    const crc = crc32(data);
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true); local.setUint16(4, 20, true); local.setUint16(6, 0x0800, true); // UTF-8-Namen
    local.setUint16(8, 0, true); local.setUint16(10, time, true); local.setUint16(12, date, true);
    local.setUint32(14, crc, true); local.setUint32(18, data.length, true); local.setUint32(22, data.length, true);
    local.setUint16(26, name.length, true); local.setUint16(28, 0, true);
    parts.push(local.buffer, name, data);
    const cen = new DataView(new ArrayBuffer(46));
    cen.setUint32(0, 0x02014b50, true); cen.setUint16(4, 20, true); cen.setUint16(6, 20, true); cen.setUint16(8, 0x0800, true);
    cen.setUint16(10, 0, true); cen.setUint16(12, time, true); cen.setUint16(14, date, true);
    cen.setUint32(16, crc, true); cen.setUint32(20, data.length, true); cen.setUint32(24, data.length, true);
    cen.setUint16(28, name.length, true); cen.setUint32(42, offset, true);
    central.push(cen.buffer, name);
    offset += 30 + name.length + data.length;
  }
  const cenSize = central.reduce((n, p) => n + (p.byteLength ?? p.length), 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
  end.setUint32(12, cenSize, true); end.setUint32(16, offset, true);
  return new Blob([...parts, ...central, end.buffer], { type: 'application/zip' });
}

// ---------- Dateiliste ----------
// Auf GitHub Pages (name.github.io/repo): alle Dateien des Repos über die GitHub-API, auch Start-Skripte und Anleitungen.
function githubRepo() {
  const m = location.hostname.match(/^([^.]+)\.github\.io$/i);
  const repo = location.pathname.split('/').filter(Boolean)[0];
  return m && repo ? { owner: m[1], repo } : null;
}
const SKIP = /^(\.git|tests\/|\.github\/)/;
async function filesFromGithub({ owner, repo }) {
  const api = `https://api.github.com/repos/${owner}/${repo}`;
  const info = await (await fetch(api, { cache: 'no-store' })).json();
  const branch = info.default_branch || 'main';
  const tree = await fetch(`${api}/git/trees/${encodeURIComponent(branch)}?recursive=1`, { cache: 'no-store' });
  if (!tree.ok) throw new Error('GitHub ' + tree.status);
  const { tree: items, sha } = await tree.json();
  return items.filter((x) => x.type === 'blob' && !SKIP.test(x.path)).map((x) => ({ path: x.path, url: `https://raw.githubusercontent.com/${owner}/${repo}/${sha || branch}/${x.path.split('/').map(encodeURIComponent).join('/')}` }));
}
// Sonst (eigene Domain, lokaler Server): die Dateien aus der Liste des Service Workers von dieser Adresse
async function filesFromSite() {
  const sw = await (await fetch('./sw.js', { cache: 'no-store' })).text();
  const list = [...new Set([...sw.matchAll(/'\.\/([^'"]+)'/g)].map((m) => m[1]).filter((p) => p && !p.endsWith('/')))];
  for (const extra of ['js/apppack.js', 'sw.js', 'index.html', 'Plekto starten.bat', 'serve.py', 'serve.ps1', 'README.md', 'UPDATE.md', 'DATENFORMAT.md']) if (!list.includes(extra)) list.push(extra);
  return list.map((path) => ({ path, url: './' + path.split('/').map(encodeURIComponent).join('/'), optional: !sw.includes(`'./${path}'`) }));
}

const README = () => tr(`Plekto – Notfall-Paket

So startest du Plekto ohne die Website:
1. Diese ZIP am PC entpacken.
2. „Plekto starten.bat“ doppelklicken (Windows). Ohne Windows: im Ordner „python serve.py“ ausführen.
3. Im Browser öffnet sich Plekto. Unter Einstellungen → Backups → „Backup importieren …“ die Datei aus dem Ordner „backup“ wählen.

Willst du Plekto wieder online stellen: den Ordner (ohne „backup“) auf GitHub Pages oder einen anderen Webspace hochladen,
die App dort öffnen und das Backup importieren.`);

export async function downloadAppPack() {
  if (!navigator.onLine) { alertDialog(tr("Keine Internetverbindung"), tr("Das App-Paket wird frisch aus dem Internet geladen. Verbinde dich mit dem WLAN und versuch es dann noch einmal.")); return; }
  const withMedia = await db.getSetting('backupMedia', true);
  if (!(await confirmDialog(tr("App-Paket herunterladen?"), tr("Lädt den kompletten App-Code (ca. 2 MB) und legt dein aktuelles Backup dazu{0}. Am besten im WLAN. Im Offline-Speicher der App landet davon nichts.", withMedia ? tr(" (mit Fotos & Aufnahmen)") : ''), { ok: tr("Herunterladen") }))) return;
  toast(tr("App-Paket wird erstellt …"), 2500);
  try {
    const { zip, date, failed } = await buildAppPack({ media: withMedia });
    if (failed) toast(tr("{0} Dateien konnten nicht geladen werden – das Paket ist evtl. unvollständig.", failed), 4000);
    offerFile(zip, `plekto-app-paket-${date}.zip`, { title: tr("App-Paket bereit ({0} MB)", (zip.size / 1048576).toFixed(1)), onSaved: markFileExported });
  } catch (e) {
    console.error(e);
    alertDialog(tr("App-Paket fehlgeschlagen"), tr("Bitte später noch einmal versuchen. ({0})", String(e.message || e)));
  }
}

// Baut die ZIP: App-Dateien frisch aus dem Netz, dazu das aktuelle Backup und eine Anleitung
export async function buildAppPack({ media = true } = {}) {
  {
    const gh = githubRepo();
    let list;
    try { list = gh ? await filesFromGithub(gh) : await filesFromSite(); } catch { list = await filesFromSite(); }
    const files = [];
    let failed = 0;
    for (let i = 0; i < list.length; i += 8) {
      const batch = await Promise.all(list.slice(i, i + 8).map(async (f) => {
        try {
          const r = await fetch(f.url, { cache: 'no-store' });
          if (!r.ok) throw new Error(r.status);
          return { path: 'plekto/' + f.path, data: new Uint8Array(await r.arrayBuffer()) };
        } catch { if (!f.optional) failed++; return null; }
      }));
      files.push(...batch.filter(Boolean));
    }
    if (!files.some((f) => f.path === 'plekto/index.html')) throw new Error(tr("index.html fehlt"));
    const backup = await buildBackup({ media });
    const date = backup.exportedAt.slice(0, 10);
    files.push({ path: `plekto/backup/plekto-backup-${date}.json`, data: new Uint8Array(await backupBlob(backup).arrayBuffer()) });
    files.push({ path: 'plekto/LIESMICH-NOTFALL.txt', data: new TextEncoder().encode(README().replace(/\n/g, '\r\n')) });
    return { zip: makeZip(files), date, failed };
  }
}
