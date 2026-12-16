// Plekto © 2026 Mads (github.com/Mads000). Alle Rechte vorbehalten, siehe LICENSE.
// Cloud-Sync ohne Browser-Abhängigkeiten: gleicht dieses Gerät mit dem Stand in der Cloud ab.
// Die Cloud ist dabei einfach „das andere Gerät“ – es gelten dieselben Regeln wie beim Sync (syncmerge.js).
// Zusätzlich: Haben beide Seiten denselben Teil eines Songs geändert, gewinnt die neuere Fassung,
// die ältere bleibt als Version des Songs erhalten („Ältere Fassung …“). So geht nichts verloren.
import { tr } from './i18n.js';
import { buildManifest, planSync, finalizeSync, summarizeSync, agreedIds, buildBase, copyOf } from './syncmerge.js';

export const CLOUD_STORES = ['songs', 'tabs', 'chords', 'patterns', 'folders', 'setlists'];
const tabRefs = (song) => song.sections.flatMap((s) => s.blocks.filter((b) => b.type === 'tab' && b.tabId).map((b) => b.tabId));

export function emptyDoc() {
  const d = { tombstones: [] };
  for (const st of CLOUD_STORES) d[st] = [];
  return d;
}

// Nur die Daten des Dokuments, mit Ordnernamen an den Songs (wie beim Sync)
function remoteSide(doc) {
  const names = new Map(doc.folders.map((f) => [f.id, f.name]));
  const remote = {};
  for (const st of CLOUD_STORES) remote[st] = doc[st];
  remote.songs = doc.songs.map((s) => ({ ...s, _folderName: names.get(s.folderId) || '' }));
  return remote;
}

// Schreibvorgänge auf das Cloud-Dokument anwenden (wie applyWrites auf einem Gerät)
export function applyToDoc(doc, w, at = new Date().toISOString()) {
  const out = { ...doc };
  for (const st of CLOUD_STORES) out[st] = [...(doc[st] || [])];
  out.tombstones = [...(doc.tombstones || [])];
  for (const [st, id] of w.del) {
    if (st === 'tombstones') out.tombstones = out.tombstones.filter((t) => t.id !== id);
    else if (CLOUD_STORES.includes(st)) out[st] = out[st].filter((x) => x.id !== id);
  }
  for (const [st, o] of w.put) {
    if (!CLOUD_STORES.includes(st)) continue;
    const { _folderName, ...clean } = o;
    out[st] = out[st].filter((x) => x.id !== clean.id);
    out[st].push(clean);
  }
  for (const id of w.trash) {
    const s = out.songs.find((x) => x.id === id);
    const refs = new Set(s ? tabRefs(s) : []);
    out.songs = out.songs.filter((x) => x.id !== id);
    out.tabs = out.tabs.filter((t) => t.songId !== id && !refs.has(t.id));
    out.chords = out.chords.filter((c) => c.songId !== id);
    out.tombstones = out.tombstones.filter((t) => t.id !== id);
    out.tombstones.push({ id, deletedAt: at });
  }
  // Tabs, die kein Abschnitt des aktualisierten Songs mehr braucht, entfernen
  const touched = new Set(w.put.filter(([st]) => st === 'songs').map(([, s]) => s.id));
  if (touched.size) {
    const refs = new Set(out.songs.filter((s) => touched.has(s.id)).flatMap(tabRefs));
    out.tabs = out.tabs.filter((t) => !touched.has(t.songId) || refs.has(t.id));
  }
  return out;
}

// Ein Abgleich: local = Daten dieses Geräts, localTomb = gemerkte Löschungen hier, doc = Cloud-Stand (oder null), base = letzte Basis
// Rückgabe: Schreibvorgänge für dieses Gerät, neues Cloud-Dokument, Zusammenfassung, Basis für das nächste Mal.
export function cloudRound({ local, localTomb = [], doc, base = null, at = new Date().toISOString() }) {
  const remoteDoc = doc || emptyDoc();
  const remote = remoteSide(remoteDoc);
  const lm = buildManifest(local, { tombstones: localTomb }).manifest;
  const rm = buildManifest(remote, { tombstones: remoteDoc.tombstones || [] }).manifest;
  const plan = planSync({ local, remote, lm, rm, base });
  // Ohne Rückfrage: Konflikte → neuere Fassung, Löschkonflikte → behalten (Voreinstellung von planSync)
  for (const it of plan.items) if (it.kind === 'conflict') it.choice = it.newer;
  const w = finalizeSync(plan, { local, remote, rm, remoteName: tr("Cloud") });
  // Ältere Fassung bei echten Konflikten als Version aufheben
  const lSongs = new Map(local.songs.map((s) => [s.id, s])), rSongs = new Map(remote.songs.map((s) => [s.id, s]));
  const lTabs = new Map(local.tabs.map((t) => [t.id, t])), rTabs = new Map(remote.tabs.map((t) => [t.id, t]));
  const folderIn = (side, id) => side.put.find(([st, s]) => st === 'songs' && s.id === id)?.[1].folderId ?? null;
  let kept = 0;
  for (const it of plan.items) {
    if (it.store !== 'songs' || it.kind !== 'conflict') continue;
    const olderLocal = it.newer === 'remote';
    const older = olderLocal ? lSongs.get(it.id) : rSongs.get(it.id);
    if (!older) continue;
    const tabs = tabRefs(older).map((id) => (olderLocal ? lTabs : rTabs).get(id)).filter(Boolean);
    const c = copyOf(older, tabs, '');
    const { _folderName, ...song } = c.song;
    song.title = older.title;
    song.versionOf = older.versionOf || older.id;
    song.versionName = tr("Ältere Fassung {0}", String(older.updatedAt || at).slice(0, 10));
    for (const [side, ref] of [[w.local, folderIn(w.local, it.id)], [w.remote, folderIn(w.remote, it.id)]]) {
      side.put.push(['songs', { ...song, folderId: ref }]);
      for (const t of c.tabs) side.put.push(['tabs', t]);
    }
    kept++;
  }
  const newDoc = applyToDoc(remoteDoc, w.remote, at);
  const summary = summarizeSync(plan);
  if (kept) summary.text += ', ' + (kept === 1 ? tr("1 ältere Fassung als Version aufgehoben") : tr("{0} ältere Fassungen als Version aufgehoben", kept));
  return { plan, local: w.local, doc: newDoc, summary, kept };
}

// Nach dem Anwenden: Basis aus dem, was auf beiden Seiten gleich ist
export function cloudBase(localAfter, localTombAfter, docAfter) {
  const L = buildManifest(localAfter, { tombstones: localTombAfter });
  const R = buildManifest(remoteSide(docAfter), { tombstones: docAfter.tombstones || [] });
  return buildBase(L.full, agreedIds(L.manifest, R.manifest));
}

// Hat sich hier seit der letzten Basis etwas geändert? (Dann muss hochgeladen werden.)
export function changedSinceBase(local, base) {
  if (!base) return true;
  const { full } = buildManifest(local);
  for (const st of ['songs', 'chords', 'patterns', 'folders', 'setlists']) {
    const a = full[st] || {}, b = base[st] || {};
    const ka = Object.keys(a), kb = Object.keys(b);
    if (ka.length !== kb.length) return true;
    for (const id of ka) {
      const fa = st === 'songs' ? a[id]?.fp : a[id], fb = st === 'songs' ? b[id]?.fp : b[id];
      if (fa !== fb) return true;
    }
  }
  return false;
}

// Würde der Abgleich hier viel löschen? Dann lieber nachfragen.
export function riskyDeletes(round, localSongCount) {
  const n = round.local.trash.length;
  return n >= 3 && n > localSongCount * 0.3 ? n : 0;
}

