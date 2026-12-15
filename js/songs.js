// Songs: Datenmodell, Fabriken und Verwaltung (erstellen, duplizieren, löschen, suchen, sortieren).
import { tr } from './i18n.js';
import * as db from './storage.js';
import { clone, toast } from './ui.js';

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
export const now = () => new Date().toISOString();

export const SECTION_PRESETS = [tr("Intro"), tr("Verse"), tr("Pre-Chorus"), tr("Chorus"), tr("Bridge"), tr("Solo"), tr("Outro")];
export const TUNINGS = [
  { name: tr("Standard"), notes: 'E A D G B E' },
  { name: tr("Drop D"), notes: 'D A D G B E' },
  { name: tr("Halbton tiefer"), notes: 'Eb Ab Db Gb Bb Eb' },
  { name: 'D-Standard', notes: 'D G C F A D' },
  { name: tr("Drop C"), notes: 'C G C F A D' },
  { name: 'DADGAD', notes: 'D A D G A D' },
  { name: tr("Open G"), notes: 'D G D G B D' },
  { name: tr("Open D"), notes: 'D A D F# A D' },
  { name: tr("Open E"), notes: 'E B E G# B E' },
];
export const UKE_TUNINGS = [
  { name: tr("Standard"), notes: 'G C E A' },
  { name: tr("D-Stimmung"), notes: 'A D F# B' },
  { name: tr("Bariton"), notes: 'D G B E' },
  { name: tr("Halbton tiefer"), notes: 'F# B D# G#' },
];
// Instrument pro Song. Fehlt das Feld (ältere Daten), ist es eine Gitarre.
export const INSTRUMENTS = {
  guitar: { label: tr("Gitarre"), strings: 6, tunings: TUNINGS },
  ukulele: { label: tr("Ukulele"), strings: 4, tunings: UKE_TUNINGS },
};
export const instrumentOf = (song) => (song?.instrument === 'ukulele' ? 'ukulele' : 'guitar');
export const stringsOf = (inst) => INSTRUMENTS[inst === 'ukulele' ? 'ukulele' : 'guitar'].strings;
export const defaultTuning = (inst) => INSTRUMENTS[inst === 'ukulele' ? 'ukulele' : 'guitar'].tunings[0].notes;
export const songTuning = (song) => song?.tuning || defaultTuning(instrumentOf(song));
export const TIME_SIGS = ['4/4', '3/4', '6/8', '2/4', '12/8', '5/4', '7/8'];
export const BLOCK_TYPES = ['chords', 'strum', 'tab', 'notes'];

export function newSong(title = '', instrument = 'guitar') {
  const t = now();
  return {
    id: uid(), title: title || tr("Neuer Song"), artist: '', instrument: instrument === 'ukulele' ? 'ukulele' : 'guitar', tuning: '', capo: 0, bpm: null, timeSig: '',
    notes: '', favorite: false, sample: false, createdAt: t, updatedAt: t, sections: [],
  };
}

// Abschnittstyp für die Farbmarkierung (Verse, Chorus, …) anhand des Namens
export function sectionKind(name) {
  const n = String(name || '').toLowerCase();
  if (/pre-?chorus|pre-?refrain|vor-?refrain|build/.test(n)) return 'pre';
  if (/chorus|refrain|hook/.test(n)) return 'chorus';
  if (/verse|strophe|vers\b/.test(n)) return 'verse';
  if (/bridge|zwischenteil|interlude/.test(n)) return 'bridge';
  if (/outro|ende|coda|ending/.test(n)) return 'outro';
  if (/intro/.test(n)) return 'intro';
  if (/solo|riff|lick|instrumental|tab/.test(n)) return 'solo';
  return '';
}

// Kürzel für die Abschnittsleiste: „Strophe 2“ → „St2“, „Chorus x2“ → „Ch“, „Pre-Chorus“ → „PC“, „Teil B“ → „TeB“
export function sectionShort(name, i = 0, len = 2) {
  const clean = String(name || '').trim().replace(/\s*[x×]\s*\d+$/i, '');
  const m = clean.match(/^(.*\S)\s+(\d+|[A-Z])$/) || clean.match(/^(.*\D)(\d+)$/);
  const words = (m ? m[1] : clean).split(/[\s\-–/]+/).filter(Boolean);
  if (!words.length) return m ? m[2] : String(i + 1);
  const base = words.length > 1 ? words.slice(0, 3).map((w) => Array.from(w)[0].toUpperCase()).join('') : Array.from(words[0]).slice(0, len).join('');
  return base.charAt(0).toUpperCase() + base.slice(1) + (m ? m[2] : '');
}

// Kürzel für alle Abschnitte eines Songs: Verschiedene Namen bekommen nie dasselbe Kürzel
// („Intro“ und „Instrumental“ → „Int“ und „Ins“). Gleiche Namen (zweimal „Chorus“) behalten dasselbe.
export function sectionShorts(names) {
  const key = (n) => String(n || '').trim().replace(/\s*[x×]\s*\d+$/i, '').toLowerCase();
  const len = names.map(() => 2);
  const out = names.map((n, i) => sectionShort(n, i));
  const clashes = () => out.map((s, i) => out.some((t, j) => j !== i && t.toLowerCase() === s.toLowerCase() && key(names[j]) !== key(names[i])));
  for (let round = 0; round < 6; round++) {
    let changed = false;
    clashes().forEach((c, i) => {
      if (!c) return;
      const next = sectionShort(names[i], i, len[i] + 1);
      if (next !== out[i]) { len[i]++; out[i] = next; changed = true; }
    });
    if (!changed) break;
  }
  // Was sich so nicht trennen lässt (z. B. „Teil A“ und „Teil-A“), bekommt die Nummer dazu
  const left = clashes();
  return out.map((s, i) => (left[i] ? s + (i + 1) : s));
}

export const newSection =(name = tr("Verse")) => ({ id: uid(), name, blocks: [] });

export function newBlock(type, extra = {}) {
  const base = { id: uid(), type };
  if (type === 'chords') return { ...base, items: [], repeat: 1, ...extra };
  if (type === 'strum') return { ...base, name: '', grid: 8, strokes: [], repeat: 1, ...extra };
  if (type === 'tab') return { ...base, tabId: null, ...extra };
  return { ...base, text: '', ...extra };
}

export const newChordItem = (name, chordId) => ({ id: uid(), name, ...(chordId ? { chordId } : {}) });

export function tuningLabel(t, inst = 'guitar') {
  if (!t) return tr("Standard");
  const p = INSTRUMENTS[inst === 'ukulele' ? 'ukulele' : 'guitar'].tunings.find((x) => x.notes === t);
  return p ? p.name : t;
}

// Vermerke: Was wurde am Song gegenüber dem Original geändert? Steht überall, wo die Angaben des Songs stehen.
export function changeNotes(song) {
  const parts = [];
  if (song.transposed) parts.push(tr("Transponiert {0}{1}", song.transposed > 0 ? '+' : '', song.transposed));
  if (song.simplified) parts.push(tr("Vereinfacht"));
  if (song.reharmonized) parts.push(tr("Akkorde per KI geändert"));
  return parts;
}

export function metaParts(song) {
  const parts = [];
  const inst = instrumentOf(song);
  if (inst === 'ukulele') parts.push(tr("Ukulele"));
  if (song.capo) parts.push(tr("Capo {0}", song.capo));
  if (song.tuning && song.tuning !== defaultTuning(inst)) parts.push(tuningLabel(song.tuning, inst));
  if (song.bpm) parts.push(`${song.bpm} BPM`);
  if (song.timeSig) parts.push(song.timeSig);
  return parts.concat(changeNotes(song));
}

// Alle verwendeten Akkordnamen eines Songs in Reihenfolge des ersten Auftretens.
export function songChordItems(song) {
  const seen = new Map();
  for (const sec of song.sections) for (const b of sec.blocks) {
    if (b.type !== 'chords') continue;
    for (const it of b.items) if (it.name && !seen.has(it.name)) seen.set(it.name, it);
  }
  return [...seen.values()];
}

export function firstProgression(song, max = 6) {
  return songChordItems(song).slice(0, max).map((i) => i.name).join(' · ');
}

export const tabIdsOf = (song) => song.sections.flatMap((s) => s.blocks.filter((b) => b.type === 'tab' && b.tabId).map((b) => b.tabId));

// Kopie eines Blocks mit neuen IDs. Tab-Daten werden separat dupliziert.
export function cloneBlock(block) {
  const c = clone(block);
  c.id = uid();
  if (c.items) c.items.forEach((i) => { i.id = uid(); });
  return c;
}

// Benachrichtigt z. B. den Editor (Rückgängig), wenn ein Song geändert wurde
const touchHooks = new Set();
export function onTouch(fn) { touchHooks.add(fn); return () => touchHooks.delete(fn); }

export function touch(song) {
  song.updatedAt = now();
  db.saveLater('songs', song);
  for (const fn of touchHooks) fn(song);
}

export async function createSong(title, instrument) {
  const song = newSong(title, instrument);
  await db.put('songs', song);
  return song;
}

export async function duplicateSong(song, tabsById, { media = true } = {}) {
  await db.flush();
  const copy = clone(song);
  copy.id = uid();
  copy.title = song.title + tr(' (Kopie)');
  copy.favorite = false;
  copy.sample = false;
  copy.createdAt = copy.updatedAt = now();
  const entries = [];
  for (const sec of copy.sections) {
    sec.id = uid();
    for (const b of sec.blocks) {
      b.id = uid();
      if (b.items) b.items.forEach((i) => { i.id = uid(); });
      if (b.type === 'tab' && b.tabId) {
        const src = tabsById?.get(b.tabId) || await db.get('tabs', b.tabId);
        if (src) {
          const t = clone(src);
          t.id = uid();
          t.songId = copy.id;
          t.createdAt = t.updatedAt = now();
          b.tabId = t.id;
          entries.push(['tabs', t]);
        } else b.tabId = null;
      }
    }
  }
  // Songeigene Griffe für die Kopie mitkopieren, damit sie unabhängig vom Original bleiben
  const own = (await db.getAll('chords')).filter((c) => c.songId === song.id);
  if (own.length) {
    const remap = new Map();
    for (const c of own) { const n = { ...clone(c), id: 'u' + uid(), songId: copy.id, createdAt: now(), updatedAt: now() }; remap.set(c.id, n.id); entries.push(['chords', n]); }
    for (const sec of copy.sections) for (const b of sec.blocks) if (b.type === 'chords') b.items.forEach((i) => { if (remap.has(i.chordId)) i.chordId = remap.get(i.chordId); });
  }
  entries.push(['songs', copy]);
  await db.putMany(entries);
  if (own.length) await (await import('./chords.js')).loadUserChords();
  // Fotos und Aufnahmen einzeln kopieren (können groß sein)
  if (media) for (const m of await db.getAllByIndex('media', 'songId', song.id)) {
    await db.put('media', { ...m, id: 'm' + uid(), songId: copy.id, createdAt: now() });
  }
  return copy;
}

export async function deleteSong(song) {
  const media = await db.getKeysByIndex('media', 'songId', song.id);
  const own = (await db.getAll('chords')).filter((c) => c.songId === song.id).map((c) => ['chords', c.id]);
  await db.deleteMany([['songs', song.id], ...tabIdsOf(song).map((id) => ['tabs', id]), ...media.map((id) => ['media', id]), ...own]);
}

// ---------- Zuletzt gelöscht ----------
// Ein gelöschter Song bleibt 30 Tage wiederherstellbar: Song, Tabs und eigene Griffe liegen zusammen in einem
// Eintrag im Store „trash“; Fotos und Aufnahmen bleiben im Store „media“, bis der Song endgültig gelöscht wird.
// Zusätzlich merkt ein kleiner Eintrag in „tombstones“ ID und Zeitpunkt – so erfährt das andere Gerät beim Sync davon.
export const TRASH_DAYS = 30;
const TOMBSTONE_DAYS = 365;

export async function trashSong(song) {
  await db.flush();
  const tabIds = tabIdsOf(song);
  const allTabs = await db.getAll('tabs');
  const tabs = allTabs.filter((t) => t.songId === song.id || tabIds.includes(t.id));
  const chords = (await db.getAll('chords')).filter((c) => c.songId === song.id);
  const deletedAt = now();
  await db.applyBatch(
    [['trash', { id: song.id, deletedAt, song: clone(song), tabs, chords }], ['tombstones', { id: song.id, deletedAt }]],
    [['songs', song.id], ...tabs.map((t) => ['tabs', t.id]), ...chords.map((c) => ['chords', c.id])],
  );
}

// Löschen mit „Rückgängig“: Der Hinweis bleibt ein paar Sekunden stehen
export async function trashWithUndo(list, onUndo) {
  for (const s of list) await trashSong(s);
  const label = list.length === 1 ? tr("„{0}“ gelöscht", list[0].title) : tr("{0} Songs gelöscht", list.length);
  toast(label, 7000, { label: tr("Rückgängig"), onClick: async () => {
    for (const s of list) { const e = await db.get('trash', s.id); if (e) await restoreFromTrash(e); }
    onUndo?.();
  } });
}

export const listTrash = async () => (await db.getAll('trash')).sort((a, b) => b.deletedAt.localeCompare(a.deletedAt));

// Holt einen Song zurück. Sein Ordner kann inzwischen fehlen – dann liegt er ohne Ordner in der Liste.
export async function restoreFromTrash(entry) {
  // Kam der Song inzwischen auf anderem Weg zurück (Import), gewinnt die neuere Version
  const existing = await db.get('songs', entry.id);
  if (existing && existing.updatedAt > entry.song.updatedAt) {
    await db.applyBatch([], [['trash', entry.id], ['tombstones', entry.id]]);
    return existing;
  }
  const folders = await db.getAll('folders');
  const song = { ...clone(entry.song), updatedAt: now() };
  if (song.folderId && !folders.some((f) => f.id === song.folderId)) song.folderId = null;
  await db.applyBatch(
    [['songs', song], ...entry.tabs.map((t) => ['tabs', t]), ...entry.chords.map((c) => ['chords', c])],
    [['trash', entry.id], ['tombstones', entry.id]],
  );
  if (entry.chords.length) await (await import('./chords.js')).loadUserChords();
  return song;
}

// Endgültig: auch Fotos und Aufnahmen verschwinden. Der Tombstone bleibt für den Sync erhalten.
export async function purgeTrashEntry(entry) {
  const media = await db.getKeysByIndex('media', 'songId', entry.id);
  await db.applyBatch([], [['trash', entry.id], ...media.map((id) => ['media', id])]);
}

// Beim Start: abgelaufene Einträge entfernen
export async function cleanTrash() {
  const limit = Date.now() - TRASH_DAYS * 864e5;
  for (const e of await db.getAll('trash')) if (Date.parse(e.deletedAt) < limit) await purgeTrashEntry(e);
  const tombLimit = Date.now() - TOMBSTONE_DAYS * 864e5;
  const old = (await db.getAll('tombstones')).filter((t) => Date.parse(t.deletedAt) < tombLimit).map((t) => ['tombstones', t.id]);
  if (old.length) await db.deleteMany(old);
}

// ---------- Ordner (flach, ein Song liegt in höchstens einem Ordner) ----------
export const listFolders = async () => (await db.getAll('folders')).sort((a, b) => a.name.localeCompare(b.name, 'de', { sensitivity: 'base' }));
const folderNameTaken = (folders, name, exceptId) => folders.some((f) => f.id !== exceptId && f.name.trim().toLowerCase() === name.trim().toLowerCase());

export async function createFolder(name) {
  name = String(name || '').trim().slice(0, 100);
  if (!name) return null;
  if (folderNameTaken(await db.getAll('folders'), name)) throw new Error(tr("Ein Ordner „{0}“ existiert bereits.", name));
  const t = now();
  const f = { id: 'f' + uid(), name, createdAt: t, updatedAt: t };
  await db.put('folders', f);
  return f;
}

export async function renameFolder(folder, name) {
  name = String(name || '').trim().slice(0, 100);
  if (!name || name === folder.name) return folder;
  if (folderNameTaken(await db.getAll('folders'), name, folder.id)) throw new Error(tr("Ein Ordner „{0}“ existiert bereits.", name));
  const f = { ...folder, name, updatedAt: now() };
  await db.put('folders', f);
  return f;
}

// Löscht nur den Ordner. Seine Songs wandern zurück nach „Ohne Ordner“ und bleiben erhalten.
export async function deleteFolder(folder) {
  await db.flush();
  const moved = (await db.getAll('songs')).filter((s) => s.folderId === folder.id).map((s) => ({ ...s, folderId: null, updatedAt: now() }));
  if (moved.length) await db.putMany(moved.map((s) => ['songs', s]));
  await db.removeNow('folders', folder.id);
  return moved.length;
}

export function moveToFolder(song, folderId) {
  if ((song.folderId || null) === (folderId || null)) return;
  song.folderId = folderId || null;
  touch(song);
}

export function songMatches(song, q) {
  if (!q) return true;
  const hay = [song.title, song.artist, song.notes, song.versionName, ...(song.tags || []), ...song.sections.map((s) => s.name), ...songChordItems(song).map((i) => i.name)]
    .join(' ').toLowerCase();
  return q.toLowerCase().split(/\s+/).filter(Boolean).every((w) => hay.includes(w));
}

export const SORTS = {
  updated: { label: tr("Zuletzt bearbeitet"), fn: (a, b) => b.updatedAt.localeCompare(a.updatedAt) },
  title: { label: tr("Titel"), fn: (a, b) => a.title.localeCompare(b.title, 'de', { sensitivity: 'base' }) },
  artist: { label: tr("Künstler"), fn: (a, b) => (a.artist || '￿').localeCompare(b.artist || '￿', 'de', { sensitivity: 'base' }) || a.title.localeCompare(b.title, 'de') },
  created: { label: tr("Erstellt"), fn: (a, b) => b.createdAt.localeCompare(a.createdAt) },
};

// ---------- Schlagworte ----------
// Mehrere je Song, zusätzlich zum Ordner. Gespeichert nur, wenn vorhanden (song.tags fehlt sonst ganz).
export const MAX_TAGS = 20;
export const cleanTag = (t) => String(t || '').replace(/^#+/, '').replace(/\s+/g, ' ').trim().slice(0, 30);
export function setTags(song, list) {
  const seen = new Set(), out = [];
  for (const raw of list) {
    const t = cleanTag(raw);
    if (t && !seen.has(t.toLowerCase())) { seen.add(t.toLowerCase()); out.push(t); }
  }
  if (out.length) song.tags = out.slice(0, MAX_TAGS); else delete song.tags;
}
export const hasTag = (song, tag) => (song.tags || []).some((t) => t.toLowerCase() === String(tag).toLowerCase());
// Alle Schlagworte der Bibliothek mit Anzahl, alphabetisch
export function allTags(songs) {
  const m = new Map();
  for (const s of songs) for (const t of s.tags || []) {
    const k = t.toLowerCase();
    const e = m.get(k) || { name: t, n: 0 };
    e.n++;
    m.set(k, e);
  }
  return [...m.values()].sort((a, b) => a.name.localeCompare(b.name, 'de', { sensitivity: 'base' }));
}

// ---------- Versionen ----------
// Mehrere Fassungen eines Songs (z. B. „Original“, „Capo 2“, „vereinfacht“) sind eigene Songs mit versionOf = ID der ersten.
// In der Liste erscheint jede Gruppe nur einmal. Fehlt die erste (gelöscht), steht die älteste übrige für die Gruppe.
export const versionKey = (s) => s.versionOf || s.id;
export const versionLabel = (s) => s.versionName || (s.versionOf ? tr("Version") : tr("Original"));
const byAge = (a, b) => (a.versionOf ? 1 : 0) - (b.versionOf ? 1 : 0) || String(a.createdAt).localeCompare(String(b.createdAt));
export function versionGroups(songs) {
  const groups = new Map();
  for (const s of songs) { const k = versionKey(s); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(s); }
  for (const list of groups.values()) list.sort(byAge);
  return groups;
}
// Nur ein Eintrag je Gruppe; _versions = alle Fassungen (für Anzeige und Suche)
export function groupedSongs(songs) {
  return [...versionGroups(songs).values()].map((list) => {
    const head = list[0];
    if (list.length > 1) Object.defineProperty(head, '_versions', { value: list, configurable: true, enumerable: false });
    else if (head._versions) delete head._versions;
    return head;
  });
}
export async function listVersions(song) {
  const k = versionKey(song);
  return (await db.getAll('songs')).filter((s) => versionKey(s) === k).sort(byAge);
}
// Neue Fassung: Kopie mit Tabs und eigenen Griffen (ohne Fotos), gleicher Titel, eigener Name
export async function createVersion(song, name) {
  const copy = await duplicateSong(song, null, { media: false });
  copy.title = song.title;
  copy.versionOf = versionKey(song);
  copy.versionName = String(name || '').trim().slice(0, 40) || tr("Version");
  await db.put('songs', copy);
  return copy;
}
