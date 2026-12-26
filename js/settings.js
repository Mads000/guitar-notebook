// Plekto © 2026 Mads (github.com/Mads000). Alle Rechte vorbehalten, siehe LICENSE.
// Einstellungen (alle Seiten) – aus app.js ausgelagert. App-eigene Funktionen und Zustand kommen über initSettings().
import { tr, lang, langChosen, setLang, switchLang } from './i18n.js';
import * as db from './storage.js';
import { h, fill, icon, navBtn, sheet, actionSheet, ask, confirmDialog, alertDialog, toast, banner, segmented, actionRow, formRow, offerFile, relDate, relDay, fullDate, toggle, longPress, slideSel, note, sx, handbookLink } from './ui.js';
import { createSong, duplicateSong, trashWithUndo, listTrash, restoreFromTrash, purgeTrashEntry, cleanTrash, TRASH_DAYS, songChordItems, SORTS, touch, newSection, newBlock, newChordItem, groupedSongs, hasTag, allTags, INSTRUMENTS, instrumentOf, listFolders, createFolder, renameFolder, deleteFolder, moveToFolder } from './songs.js';
import { searchSongs, QUICK_KEYWORDS, toggleKeyword, keywordActive } from './search.js';
import { showEditor } from './editor.js';
import { loadUserChords, openChordLibrary } from './chords.js';
import { exportBackupFile, importBackupFile, importRaw, restoreInternalBackup, internalBackupFile, describeCounts, counts, markFileExported, exportSongsFile, autoBackup, repairMissingFolders, folderRestorePlan, applyFolderRestore, canPickFolder, getBackupFolder, pickBackupFolder, clearBackupFolder, saveToBackupFolder } from './backup.js';
import { openSync, syncStatusText } from './sync.js';
import { cloudPage, cloudSub, cloudWarn } from './cloud.js';
import { configured as cloudReady } from './gdrive.js';
import { openTextShare } from './textexport.js';
import { shareSongLink, decodeSongs, appBase, isLocal } from './sharelink.js';
import { qrSvg } from './qrcode.js';
import { openTagEditor } from './tags.js';
import { mailBackup, editBackupEmail, getBackupEmail } from './mailbackup.js';
import { openSetlists, addToSetlist, setlistSongs, newSetlist } from './setlists.js';
import { startTour } from './tour.js';
import { showTheory, detectKey, keyShort } from './theory.js';
import { haptic, hapticsEnabled, setHaptics, wideMode, setWideMode, wideQuer, setWideQuer, chordLayoutPref, setChordLayoutPref, deviceScale as deviceScaleOf } from './ui.js';
import { coversOn, setCoversOn, coverLookOn, setCoverLookOn } from './cover.js';
import { padOn, setPadOn, padLabel, padSub } from './pad.js';
import { openNews, showNewsOnce, NEWS } from './news.js';
import { openTuner } from './tuner.js';
import { seedSamples, removeSamples } from './samples.js';
import { exportSongsPDF } from './pdf.js';
import { openImporter } from './importer.js';
import { mediaStats } from './media.js';
import { loadAiConfig, aiConfig, setAiKey, setAiModel, listModels, testKey, DEFAULT_MODEL, KEY_URL, loadAiUsage, aiUsage } from './ai.js';

let A = null; // Verbindung zur App (Funktionen + Zustand wie Theme, Sortierung, offenes Seitenfenster)
let CLASSIC_IN_APP, ZOOMS, applyDesign, applyTheme, applyZoom, backupNow, deleteAppInfo, designChoice, drawSidebar, importFlow, openSongbook, openTrash, showLibrary, splitOn, storedDesign, updateSplit, wide, zoomLevel;
export function initSettings(hooks) { A = hooks; ({ CLASSIC_IN_APP, ZOOMS, applyDesign, applyTheme, applyZoom, backupNow, deleteAppInfo, designChoice, drawSidebar, importFlow, openSongbook, openTrash, showLibrary, splitOn, storedDesign, updateSplit, wide, zoomLevel } = hooks); }

function shortcutGuide() {
  const step = (n, title, text) => h('li', { class: 'guide-step' }, h('span', { class: 'guide-num' }, String(n)), h('div', null, h('b', null, title), text && h('p', null, text)));
  const body = h('div', { class: 'guide' },
    note(tr("Safari lässt Web-Apps keinen Ordner merken. Die Kurzbefehle-App von Apple kann das: Du richtest einmal einen Kurzbefehl ein, der jede geteilte Datei ohne Nachfrage in deinen Ordner legt."), tr("Per Kurzbefehl automatisch in einen Ordner sichern."), { tag: 'p', cls: 'hint' }),
    h('div', { class: 'form-label' }, tr("Einmal einrichten (ca. 2 Minuten)")),
    h('ol', { class: 'guide-list' },
      step(1, tr("App „Kurzbefehle“ öffnen"), tr("Unten „Kurzbefehle“ → oben rechts auf „+“.")),
      step(2, tr("Namen geben"), tr("Oben auf den Namen tippen → „Umbenennen“ → z. B. „In Plekto-Ordner sichern“.")),
      step(3, tr("Im Teilen-Menü anzeigen"), tr("Unten auf ⓘ (Details) → „Im Share-Sheet anzeigen“ einschalten. Bei „Empfängt“ reicht „Dateien“.")),
      step(4, tr("Aktion „Datei sichern“ hinzufügen"), tr("Unten in der Suche „Datei sichern“ eingeben und antippen. Als Eingabe steht „Kurzbefehleingabe“ – so lassen.")),
      step(5, tr("Ordner festlegen"), tr("In der Aktion auf den Pfeil › tippen: „Fragen, wo gesichert werden soll“ ausschalten, dann auf den Ordner tippen und z. B. iCloud Drive → neuen Ordner „Plekto“ wählen.")),
      step(6, tr("Fertig tippen"), null)),
    h('div', { class: 'form-label' }, tr("Danach bei jedem Backup")),
    h('ol', { class: 'guide-list' },
      step(1, tr("Backup-Knopf in Plekto"), tr("Einstellungen → Backups → „Backup als Datei sichern“.")),
      step(2, tr("„Teilen / In Dateien sichern“"), null),
      step(3, tr("„In Plekto-Ordner sichern“ antippen"), tr("Die Datei liegt sofort im Ordner, ohne Nachfrage."))),
    note(tr("Tipp: Im Teilen-Menü ganz unten „Aktionen bearbeiten“ → den Kurzbefehl zu den Favoriten hinzufügen, dann steht er ganz oben. Liegt der Ordner in iCloud Drive, sind die Backups auch außerhalb des iPhones sicher und erscheinen am PC (iCloud für Windows bzw. icloud.com) – dort kannst du sie direkt in Plekto importieren."), tr("Tipp: Kurzbefehl als Favorit ablegen."), { tag: 'p', cls: 'form-foot' }));
  sheet({ title: tr("Fester Backup-Ordner"), body, full: true, right: { label: tr("Fertig"), bold: true } });
}

// ---------- Einstellungen ----------
async function appVersion() {
  try {
    const keys = await caches.keys();
    const k = keys.find((x) => x.startsWith('gn-app-'));
    return k ? k.slice(7) : tr("nicht installiert");
  } catch { return tr("nicht installiert"); }
}

// Plekto weitergeben: QR-Codes zur App und zur Website (die Adressen selbst werden nirgends angezeigt)
const SITE_URL = 'https://mads000.github.io/plekto/';
const appUrl = () => (isLocal() ? 'https://mads000.github.io/guitar-notebook/' : appBase());
function openQr(title, url, caption) {
  const body = h('div', { class: 'qr-wrap' }, h('div', { class: 'qr-card' }, qrSvg(url)), h('p', { class: 'qr-cap' }, caption));
  return sheet({ title, body, right: { label: tr("Fertig"), bold: true } });
}

export async function openSettings() {
  const songs = await db.getAll('songs');
  const sampleCount = songs.filter((s) => s.sample).length;
  const backups = await db.listBackups();
  const lastFile = await db.getSetting('lastBackupAt');
  const backupDir = canPickFolder() ? await getBackupFolder() : null;
  const lastInternal = await db.getSetting('lastInternalBackupAt') || backups[0]?.createdAt;
  const syncStatus = await syncStatusText();
  const trashCount = (await db.getAll('trash')).length;
  const version = await appVersion();
  // Beim Spielen (dieselben Schalter wie im Song unter ··· → Darstellung & Tonart)
  const play = {
    chordPin: (await db.getSetting('chordPin', false)) === true,
    jumpBar: (await db.getSetting('jumpBar', true)) !== false,
    tapNext: (await db.getSetting('tapNext', true)) !== false,
    secProgress: (await db.getSetting('secProgress', true)) !== false,
  };
  let usage = '–';
  try { const e = await navigator.storage?.estimate?.(); if (e && e.usage != null) usage = `${(e.usage / 1048576).toFixed(1)} MB`; } catch { /* ignorieren */ }
  let persisted = false;
  try { persisted = await navigator.storage?.persisted?.(); } catch { /* ignorieren */ }
  const offlineReady = !!navigator.serviceWorker?.controller;
  const media = await mediaStats();
  let withMedia = await db.getSetting('backupMedia', true);
  const backupEmail = await getBackupEmail();
  const lastInst = (await db.getSetting('lastInstrument', 'guitar')) === 'ukulele' ? 'ukulele' : 'guitar';
  const fileAge = lastFile ? (Date.now() - Date.parse(lastFile)) / 864e5 : Infinity;
  const sizes = { view: Number(await db.getSetting('viewScale', 1)) || 1, chord: Number(await db.getSetting('chordScale', 1)) || 1 };

  const refresh = () => { deep?.close(); sub?.close(); s.close(); showLibrary(); };
  const fileInput = h('input', { type: 'file', accept: 'application/json,.json', class: 'hidden' });
  fileInput.addEventListener('change', async () => {
    const f = fileInput.files[0];
    fileInput.value = '';
    if (f && await importBackupFile(f)) { await loadUserChords(); await loadAiConfig(); A.setSortKey(await db.getSetting('sort', A.sortKey)); applyTheme((await db.getSetting('theme', A.theme)) || 'system'); applyZoom(zoomLevel()); applyDesign(storedDesign()); refresh(); }
  });
  const label = (t) => h('div', { class: 'form-label' }, t);
  // Wie bei Apple: Seltenes liegt eine Ebene tiefer auf einer eigenen Seite (Zeile mit Pfeil)
  let deep = null;
  const openSub = (title, parent, build) => {
    if (desk) { fill(pane, h('button', { class: 'link-btn set-up', onClick: () => openPage(parent, parent.row) }, icon('back', 'small'), parent.title), h('h2', { class: 'set-h' }, title), ...build()); return; }
    const top = sorell && h('div', { class: 'set-top sub' }, backBtn(() => deep?.close()), h('div', { class: 'set-crumb' }, h('span', null, parent.title), h('h1', { class: 'set-big' }, title)));
    deep = sheet({ title, body: h('div', null, top, ...build()), full: true, push: true, cls: sorell ? 'settings-phone' : '', left: { label: tr("Zurück") }, right: { label: tr("Fertig"), bold: true, onClick: () => closeAll() } });
  };
  const subRow = (title, iconName, subText, parent, build) => linkRow(title, iconName, subText, () => openSub(title, parent, build));
  const sorell = designChoice() === 'sorell';
  const desk = sorell && wide.matches;
  // Plekto: Design, Erscheinungsbild und Akzentfarbe stehen gemeinsam in einer Karte
  const lookCard = () => h('div', { class: 'form-group look-card' },
    CLASSIC_IN_APP && formRow(tr("Design"), segmented([{ value: 'sorell', label: tr("Plekto") }, { value: 'classic', label: tr("Klassisch") }], designChoice(), (v) => { applyDesign(v); updateSplit(A.sideSong); }), desk ? tr("Plekto ist schwarz-weiß, Klassisch nutzt Farbakzente.") : null),
    formRow(tr("Erscheinungsbild"), segmented([{ value: 'system', label: tr("Automatisch") }, { value: 'light', label: tr("Hell") }, { value: 'dark', label: tr("Dunkel") }], A.theme, (v) => { applyTheme(v); db.setSetting('theme', v); })),
    formRow(tr("Schriftart"), segmented([{ value: 'new', label: tr("Neu") }, { value: 'classic', label: tr("Klassisch") }], document.documentElement.dataset.headfont === 'classic' ? 'classic' : 'new', (v) => { if (v === 'classic') document.documentElement.dataset.headfont = 'classic'; else delete document.documentElement.dataset.headfont; try { if (v === 'classic') localStorage.setItem('gn-headfont', 'classic'); else localStorage.removeItem('gn-headfont'); } catch { /* egal */ } }), desk ? tr("Schrift für Text, Überschriften und Akkorde") : null));
  // Plekto: Beispiel-Abschnitt im aktuellen Stil. Er folgt Erscheinungsbild, Akzentfarbe und Schriftgröße sofort.
  let prevEl = null;
  const preview = () => (prevEl = h('div', { class: 'song-view set-preview', style: `--ts:${sizes.view}` },
    h('section', { class: 'sv-sec', 'data-kind': 'chorus', 'aria-label': tr("Vorschau") },
      h('div', { class: 'sv-sec-name' }, icon('bars', 'small sec-bars'), h('span', { class: 'sec-label' }, tr("Chorus")), h('span', { class: 'sec-info' }, 'D DU UDU')),
      h('div', { class: 'set-prev-row' }, ['G', 'D', 'Em', 'C'].map((c) => h('span', { class: 'prog-chord' }, h('b', null, c))), h('span', { class: 'set-prev-gap' }), h('span', { class: 'repeat-badge' }, '×2')))));
  // Plekto: Demo-Song mit den echten Bausteinen der Song-Ansicht. Er zeigt sofort, was die Einstellungen ändern,
  // ohne dass man in einen Song wechseln muss (Akkord-Layout, Griffbilder, Schrift, Hell/Dunkel).
  let demoEl = null;
  const demoSong = () => {
    const chords = (names, repeat = 1, play = '') => ({ id: 'd' + Math.random().toString(36).slice(2), type: 'chords', items: names.split(' ').map((n) => ({ id: 'i' + n + Math.random(), name: n, chordId: null })), repeat, play });
    return { id: 'demo', title: tr("Beispiel"), artist: '', instrument: 'guitar', capo: 0, tuning: '', tags: [], notes: '',
      sections: [{ id: 'ds1', name: 'Verse', blocks: [chords('G D Em C', 2, 'D DU UDU')] }, { id: 'ds2', name: 'Chorus', blocks: [chords('C G D', 1, 'D DU UDU')] }] };
  };
  const drawDemo = async () => {
    if (!demoEl) return;
    const { songView } = await import('./songview.js');
    const ds = deviceScaleOf();
    demoEl.style.setProperty('--vs', sizes.view * ds);
    demoEl.style.setProperty('--cs', sizes.chord * ds);
    demoEl.replaceChildren(songView(demoSong(), new Map(), { scale: sizes.chord }));
  };
  const demo = () => { demoEl = h('div', { class: 'set-demo', 'aria-hidden': 'true', inert: '' }); drawDemo(); return demoEl; };
  // Regler für Griffbilder und Schrift, Wert in Prozent
  const sizeRow = (text, key, prop, min, max, step) => {
    const out = h('span', { class: 'size-val' }, `${Math.round(sizes[prop] * 100)}%`);
    const r = h('input', { type: 'range', class: 'slider', min, max, step, value: sizes[prop], 'aria-label': text });
    r.addEventListener('input', () => {
      sizes[prop] = Number(r.value);
      out.textContent = `${Math.round(sizes[prop] * 100)}%`;
      prevEl?.style.setProperty('--ts', sizes.view);
      const ds = deviceScaleOf();
      demoEl?.style.setProperty('--vs', sizes.view * ds);
      demoEl?.style.setProperty('--cs', sizes.chord * ds);
      db.setSetting(key, sizes[prop]);
    });
    return h('label', { class: 'form-row size-row' }, h('span', { class: 'lbl' }, text), r, out);
  };
  // Teile der Seite „Darstellung“, die das klassische Design weiter an derselben Stelle zeigt
  const zoomPart = () => [
    label(tr("App-Größe")),
    h('div', { class: 'seg-block' }, segmented(ZOOMS.map((z) => ({ value: z, label: `${Math.round(z * 100)} %` })), zoomLevel(), (v) => applyZoom(v))),
    note(tr("Verkleinert oder vergrößert die ganze App, wie Zoomen im Browser. Falls sich nichts ändert: App einmal neu starten."), tr("Zoomt die ganze App."), { tag: 'p', cls: 'form-foot' })];
  // Controller-Design (Standard, abschaltbar): Kachel-Look wie die Fernbedienung, nur auf diesem Gerät (js/pad.js)
  const pmRow = () => {
    const row = formRow(padLabel(), toggle(padOn(), (v) => { setPadOn(v); row.querySelector('.lbl').firstChild.textContent = padLabel(); row.querySelector('.lbl small').textContent = padSub(); showLibrary(); }), padSub(), 'grid');
    return row;
  };
  // Coverbilder: Titel und Künstler gehen dafür an die Cover-Suche, deshalb abschaltbar (js/cover.js).
  // Das Cover-Design (Farbverlauf) braucht die Bilder: Die beiden Schalter ziehen sich gegenseitig nach
  const coverRows = () => {
    const make = () => [
      formRow(tr("Coverbilder"), toggle(coversOn(), (v) => { setCoversOn(v); after(); }), tr("in Liste und Song, sucht online nach Titel und Künstler"), 'photo'),
      formRow(tr("Cover-Design"), toggle(coverLookOn(), (v) => { setCoverLookOn(v); after(); }), tr("Farbverlauf aus dem Cover hinter dem Song"), 'magic')];
    const rows = make();
    // Nach der Schalter-Animation beide Schalter auf den echten Stand bringen
    const after = () => { showLibrary(); setTimeout(() => { rows[0].querySelector('.switch').checked = coversOn(); rows[1].querySelector('.switch').checked = coverLookOn(); }, 200); };
    return rows;
  };
  const songPart = () => [
    label(tr("Songs")),
    h('div', { class: 'form-group' },
      formRow(tr("Akkorde"), segmented([{ value: 'auto', label: tr("Automatisch") }, { value: 'inline', label: tr("Nebeneinander") }, { value: 'rows', label: tr("Untereinander") }], chordLayoutPref(), (v) => setChordLayoutPref(v)), tr("Automatisch: untereinander nur mit Anschlag am Akkord"), 'guitar')),
    note(tr("Ein einzelner Song kann abweichen: im Song unter ••• → Darstellung."), tr("Pro Song änderbar unter •••."), { tag: 'p', cls: 'form-foot' }),
    label(tr("Beim Spielen")),
    h('div', { class: 'form-group' },
      formRow(tr("Griffe fixieren"), toggle(play.chordPin, (v) => { play.chordPin = v; db.setSetting('chordPin', v); }), tr("bleiben beim Scrollen oben"), 'pin'),
      formRow(tr("Abschnitte unten"), toggle(play.jumpBar, (v) => { play.jumpBar = v; db.setSetting('jumpBar', v); }), tr("zum Springen beim Spielen"), 'list'),
      formRow(tr("Antippen blättert weiter"), toggle(play.tapNext, (v) => { play.tapNext = v; db.setSetting('tapNext', v); }), tr("auch auf Tabs und Akkorden"), 'down'),
      formRow(tr("Fortschrittsbalken"), toggle(play.secProgress, (v) => { play.secProgress = v; db.setSetting('secProgress', v); }), tr("zeigt, wie weit du im Abschnitt bist"), 'bars'),
      ...coverRows(), pmRow()),
    note(tr("Auch im Song unter ••• → Darstellung & Tonart."), tr("Auch im Song unter •••."), { tag: 'p', cls: 'form-foot' }),
    label(tr("PC und Querformat")),
    h('div', { class: 'form-group' },
      formRow(tr("Abschnitte"), segmented([{ value: true, label: tr("Nebeneinander") }, { value: false, label: tr("Untereinander") }], wideMode(), (v) => setWideMode(v)), tr("nutzt den Platz, wenn der Songtext aus ist"), 'app')),
    note(tr("Nebeneinander: Abschnitte stehen in zwei Spalten, die Akkorde darin bleiben untereinander. Mit Songtext immer untereinander. Gilt beim nächsten Öffnen eines Songs."), tr("Ohne Songtext zwei Spalten. Gilt beim nächsten Song."), { tag: 'p', cls: 'form-foot' })];
  const feelPart = () => [
    label(tr("Rückmeldung")),
    h('div', { class: 'form-group' },
      formRow(tr("Vibration beim Tippen"), toggle(hapticsEnabled(), (v) => { setHaptics(v); if (v) haptic(); }), tr("iPhone ab iOS 18"), 'wave')),
  ];

  // Unterseiten wie in iOS: Übersicht mit Kategorien, jede Kategorie öffnet eine eigene Seite
  // Plekto am Handy: Aktionen einer Seite als Kacheln oben (wie in den Menüs), sonst wie bisher als Zeilen.
  // Eintrag: [Kachel-Text, Symbol, Aktion, langer Text für die Zeile]
  const tileRow = (items) => (sorell && !desk)
    ? h('div', { class: 'as-tiles set-tiles', style: `--n:${items.length}` }, items.map(([t, ic, fn]) => h('button', { class: 'as-tile set-tile', onClick: fn }, icon(ic), h('span', null, t))))
    : h('div', { class: 'form-group' }, items.map(([t, ic, fn, long]) => actionRow(long || t, fn, { iconName: ic })));
  const appPack = async () => {
    if (!navigator.onLine) { alertDialog(tr("Keine Internetverbindung"), tr("Das App-Paket wird frisch aus dem Internet geladen. Verbinde dich mit dem WLAN und versuch es dann noch einmal.")); return; }
    try { (await import('./apppack.js')).downloadAppPack(); } catch (e) { alertDialog(tr("App-Paket fehlgeschlagen"), tr("Bitte später noch einmal versuchen. ({0})", String(e.message || e))); }
  };
  const PAGES = {
    look: { title: tr("Darstellung"), icon: sorell ? 'palette' : 'sun', keys: tr("design erscheinungsbild hell dunkel automatisch vorschau griffbilder größe schrift app-größe zoom vibration haptik song-ansicht akkorde nebeneinander untereinander abschnitte spielen blättern fortschritt spalten ipad pc"), sub: { system: tr("Automatisch"), light: tr("Hell"), dark: tr("Dunkel") }[A.theme], build: () => (sorell ? [
      // Aufgeräumt: oben die Vorschau, darunter nach Bereichen – Aussehen, Song, Spielen, große Bildschirme, App
      h('div', { class: 'set-demo-wrap' }, demo()),
      label(tr("Aussehen")), lookCard(),
      label(tr("Song-Ansicht")),
      h('div', { class: 'form-group' },
        formRow(tr("Akkorde"), segmented([{ value: 'auto', label: tr("Automatisch") }, { value: 'inline', label: tr("Nebeneinander") }, { value: 'rows', label: tr("Untereinander") }], chordLayoutPref(), (v) => { setChordLayoutPref(v); drawDemo(); }), tr("Automatisch: untereinander nur mit Anschlag am Akkord"), 'guitar'),
        sizeRow(tr("Griffbilder"), 'chordScale', 'chord', 0.8, 2.2, 0.1),
        sizeRow(tr("Schrift"), 'viewScale', 'view', 0.8, 1.6, 0.05)),
      label(tr("Beim Spielen")),
      h('div', { class: 'form-group' },
        formRow(tr("Griffe fixieren"), toggle(play.chordPin, (v) => { play.chordPin = v; db.setSetting('chordPin', v); }), tr("bleiben beim Scrollen oben"), 'pin'),
        formRow(tr("Abschnitte unten"), toggle(play.jumpBar, (v) => { play.jumpBar = v; db.setSetting('jumpBar', v); }), tr("zum Springen beim Spielen"), 'list'),
        formRow(tr("Antippen blättert weiter"), toggle(play.tapNext, (v) => { play.tapNext = v; db.setSetting('tapNext', v); }), tr("mit „weiter“-Linie"), 'down'),
        formRow(tr("Fortschrittsbalken"), toggle(play.secProgress, (v) => { play.secProgress = v; db.setSetting('secProgress', v); }), tr("wie weit du im Abschnitt bist"), 'bars'),
        ...coverRows(), pmRow()),
      h('div', { class: 'form-group' }, subRow(tr("Bildschirm & App"), 'app', '', PAGES.look, () => [
        label(tr("PC und Querformat")),
      h('div', { class: 'form-group' },
        formRow(tr("Am PC"), segmented([{ value: true, label: tr("Nebeneinander") }, { value: false, label: tr("Untereinander") }], wideMode(), (v) => setWideMode(v)), null, 'app'),
        formRow(tr("Handy quer"), segmented([{ value: true, label: tr("Nebeneinander") }, { value: false, label: tr("Untereinander") }], wideQuer(), (v) => setWideQuer(v)), null, 'columns')),
      h('p', { class: 'form-foot' }, tr("Nur ohne Songtext."), ' ', handbookLink('spalten', tr("So funktioniert's"))),
      label(tr("App")),
      h('div', { class: 'form-group' },
        formRow(tr("App-Größe"), segmented(ZOOMS.map((z) => ({ value: z, label: `${Math.round(z * 100)} %` })), zoomLevel(), (v) => applyZoom(v)), tr("wie Zoomen im Browser"), 'text'),
        formRow(tr("Vibration beim Tippen"), toggle(hapticsEnabled(), (v) => { setHaptics(v); if (v) haptic(); }), tr("iPhone ab iOS 18"), 'wave'))])),
    ] : [
      label(tr("Design")),
      h('div', { class: 'seg-block' }, segmented([{ value: 'sorell', label: tr("Plekto") }, { value: 'classic', label: tr("Klassisch") }], designChoice(), (v) => { applyDesign(v); updateSplit(A.sideSong); })),
      label(tr("Erscheinungsbild")),
      h('div', { class: 'seg-block' }, segmented([{ value: 'system', label: tr("Automatisch") }, { value: 'light', label: tr("Hell") }, { value: 'dark', label: tr("Dunkel") }], A.theme, (v) => { applyTheme(v); db.setSetting('theme', v); })),
      ...zoomPart(), ...songPart(), ...feelPart(),
    ]) },
    inst: { title: tr("Instrumente & Akkorde"), icon: sorell ? 'music' : 'grid', keys: tr("gitarre ukulele stimmgerät akkorde griffe"), sub: INSTRUMENTS[lastInst].label, build: () => [
      tileRow([[tr("Stimmgerät"), 'fork', () => openTuner({ instrument: lastInst })], [tr("Akkorde"), 'grid', () => openChordLibrary()]]),
      h('div', { class: 'form-group' },
        formRow(tr("Neue Songs"), segmented(Object.entries(INSTRUMENTS).map(([value, i]) => ({ value, label: i.label })), lastInst, (v) => db.setSetting('lastInstrument', v)), null, 'guitar')),
      h('p', { class: 'form-foot' }, tr("Griffe nur für einen Song legst du im Song über „+ Griff“ an.")),
    ] },
    backup: { title: tr("Backups"), icon: 'download', keys: tr("sichern datei wiederherstellen import ordner speicher mail email e-mail"), sub: lastFile ? relDay(lastFile) : tr("noch keine Datei"), warn: fileAge > 14, build: () => [
      tileRow([
        [tr("Als Datei"), 'download', backupNow, tr("Backup als Datei sichern")],
        [tr("Per Mail"), 'mail', mailBackup, tr("Backup per Mail senden")],
        [tr("Importieren"), 'doc', () => fileInput.click(), tr("Backup oder Song-Datei importieren …")],
      ]),
      label(tr("Sichern")),
      h('div', { class: 'form-group' },
        h('button', { class: 'form-row action', onClick: async () => { if (await editBackupEmail() != null) { refresh(); openSettings(); } } }, icon('mail', 'row-icon'), h('span', { class: 'action-label' }, tr("E-Mail für Backups")), h('span', { class: 'muted' }, backupEmail || tr("nicht hinterlegt")), icon('chevron', 'small chev')),
        formRow(tr("Letzte Datei"), h('span', { class: 'muted' }, lastFile ? fullDate(lastFile) : tr("noch keine")), null, 'doc'),
        formRow(tr("Fotos & Aufnahmen im Backup"), toggle(withMedia, (v) => { withMedia = v; db.setSetting('backupMedia', v); }), media.count ? tr("{0} Dateien, {1} MB", media.count, (media.bytes / 1048576).toFixed(1)) : tr("noch keine"), 'photo'),
        actionRow(tr("Vor dem Löschen der App …"), deleteAppInfo, { iconName: 'info' })),
      h('div', { class: 'form-group' },
        subRow(tr("Backup-Ordner"), 'folder', backupDir?.name || '', PAGES.backup, () => [h('div', { class: 'form-group' },
        canPickFolder() && formRow(tr("Backup-Ordner"), h('span', { class: 'muted' }, backupDir?.name || tr("nicht festgelegt")), null, 'folder'),
        canPickFolder() && actionRow(backupDir ? tr("Anderen Backup-Ordner wählen …") : tr("Backup-Ordner wählen …"), async () => {
          try { const d = await pickBackupFolder(); toast(tr("Backups werden in „{0}“ gespeichert", d.name)); refresh(); openSettings(); } catch (e) { if (e?.name !== 'AbortError') alertDialog(tr("Ordner nicht gesetzt"), String(e.message || e)); }
        }, { iconName: 'folder' }),
        canPickFolder() && backupDir && actionRow(tr("Backup-Ordner entfernen"), async () => { await clearBackupFolder(); refresh(); openSettings(); }, { danger: true, iconName: 'trash' }),
        !canPickFolder() && actionRow(tr("Fester Backup-Ordner auf dem iPhone …"), shortcutGuide, { iconName: 'folder' }))]),
        backups.length > 0 && subRow(tr("Automatische Sicherungen"), 'clock', String(backups.length), PAGES.backup, () => [
      label(tr("Wiederherstellen")),
      h('div', { class: 'form-group' },
        actionRow(tr("Ordner aus Sicherung wiederherstellen …"), () => restoreFolders(backups), { iconName: 'folder' })),
      label(tr("Interne Sicherungen")),
      h('div', { class: 'form-group' }, backups.map((b) => actionRow(`${fullDate(b.createdAt)} – ${b.reason}`, () => actionSheet(describeCounts(counts(b.data)), [
        { label: tr("Als Datei exportieren"), icon: 'download', onClick: () => { const f = internalBackupFile(b); offerFile(f.blob, f.filename, { title: tr("Sicherung"), onSaved: () => markFileExported() }); } },
        { label: tr("Wiederherstellen (Vorschau) …"), icon: 'undo', onClick: async () => { if (await restoreInternalBackup(b)) { await loadUserChords(); refresh(); } } },
        { label: tr("Nur Ordner wiederherstellen …"), icon: 'folder', onClick: () => restoreFolders([b]) },
      ]), { iconName: 'clock' }))),
      note(tr("Entstehen automatisch, die letzten 10 bleiben. Sie liegen im selben Speicher wie die Songs und schützen nicht, wenn iOS die App-Daten löscht. Dafür braucht es die Datei."), tr("Automatisch, die letzten 10. Ersetzen keine Datei."), { tag: 'p', cls: 'form-foot' })]),
        subRow(tr("Speicher"), 'storage', usage, PAGES.backup, () => [
      label(tr("Speicher")),
      h('div', { class: 'form-group' },
        formRow(tr("Speicherort"), h('span', { class: 'muted' }, tr("Nur auf diesem Gerät")), null, 'storage'),
        formRow(tr("Belegt"), h('span', { class: 'muted' }, usage), null, 'grid'),
        formRow(tr("Dauerhafter Speicher"), h('span', { class: 'muted' }, persisted ? tr("Aktiv") : tr("Vom System verwaltet")), null, 'check'),
        media.orphans.length > 0 && actionRow(tr("Verwaiste Medien entfernen ({0})", media.orphans.length), async () => {
          if (!(await confirmDialog(tr("Verwaiste Medien entfernen?"), sx(tr("Diese Fotos und Aufnahmen gehören zu keinem vorhandenen Song mehr (z. B. nach „Alles ersetzen“ beim Import)."), tr("Gehören zu keinem Song mehr.")), { ok: tr("Entfernen"), destructive: true }))) return;
          await db.deleteMany(media.orphans.map((m) => ['media', m.id]));
          toast(tr("Entfernt"));
          refresh();
        }, { danger: true, iconName: 'trash' }))]),
        actionRow(tr("App-Paket herunterladen (Notfall)"), appPack, { iconName: 'app' })),
    ] },
    io: { title: tr("Import & Export"), icon: sorell ? 'swap' : 'doc', keys: 'text pdf songbook json export import', build: () => [
      tileRow([
        [tr("Aus Text"), 'magic', () => { closeAll(); importFlow(); }, tr("Aus Text erstellen (Apple Notizen …)")],
        [tr("Alle als JSON"), 'download', async () => { const f = await exportSongsFile(songs); offerFile(f.blob, f.filename, { title: tr("Songs-Datei") }); }, tr("Alle Songs als JSON exportieren")],
        [tr("Songbook"), 'doc', () => { closeAll(); openSongbook(); }, tr("Songbook als PDF …")],
      ]),
    ] },
    cloud: cloudReady() && { title: tr("Cloud-Backup"), icon: 'sync', keys: tr("google drive cloud online automatisch abgleichen geräte passwort"), sub: cloudSub(), warn: cloudWarn(), build: () => [cloudPage()] },
    ai: { title: tr('KI-Funktionen'), icon: 'magic', keys: tr("gemini schlüssel modell"), sub: aiConfig().key ? (sorell ? tr("An") : tr("Aktiv")) : tr("Aus"), build: () => [aiSettings()] },
    info: { title: tr("Über Plekto"), icon: 'info', keys: tr("version neuigkeiten handbuch anleitung hilfe beispiel offline datenformat website") + ' datenschutz privacy', sub: version, build: () => [
      tileRow([
        [tr("Neuigkeiten"), 'star', openNews, tr("Neuigkeiten (Version {0})", NEWS[0].v)],
        [tr("QR App"), 'app', () => openQr(tr("Plekto-App"), appUrl(), sx(tr("Mit der Kamera scannen – Plekto öffnet sich direkt im Browser. Auf dem iPhone dann „Teilen → Zum Home-Bildschirm“ wählen."), tr("Scannen, Plekto öffnet sich. Dann „Zum Home-Bildschirm“."))), tr("QR-Code zur App")],
        [tr("Handbuch"), 'doc', () => window.open(SITE_URL + 'handbuch.html', '_blank', 'noopener'), tr("Handbuch öffnen")],
        [tr("Website"), 'open', () => window.open(SITE_URL, '_blank', 'noopener'), tr("Website öffnen")],
      ]),
      h('div', { class: 'form-group' },
        actionRow(tr("Datenschutz"), openPrivacy, { iconName: 'info' }),
        actionRow(tr("QR-Code zur Website"), () => openQr(tr("Plekto-Website"), SITE_URL, sx(tr("Mit der Kamera scannen, um die Plekto-Website zu öffnen."), tr("Scannen, die Website öffnet sich."))), { iconName: 'globe' })),
      h('div', { class: 'form-group' },
        formRow(tr("Entwickelt von"), h('span', { class: 'muted' }, 'Mads · © 2026'), null, 'info'),
        formRow(tr("App-Version"), h('span', { class: 'muted' }, version), null, 'tag'),
        formRow(tr("Datenformat"), h('span', { class: 'muted' }, 'v' + db.DATA_VERSION), null, 'doc'),
        formRow(tr("Offline verfügbar"), h('span', { class: 'muted' }, offlineReady ? tr("Ja") : tr("Noch nicht")), null, 'check'),
        sampleCount
          ? actionRow(tr("Beispieldaten entfernen ({0})", sampleCount), async () => {
            if (!(await confirmDialog(tr("Beispieldaten entfernen?"), sx(tr("Alle mit „Beispiel“ markierten Songs und ihre Tabs werden gelöscht. Deine eigenen Songs bleiben unberührt."), tr("Nur Beispiel-Songs, deine bleiben.")), { ok: tr("Entfernen"), destructive: true }))) return;
            const n = await removeSamples();
            toast(tr("{0} Beispiel-Songs entfernt", n));
            refresh();
          }, { danger: true, iconName: 'trash' })
          : actionRow(tr("Beispiel-Songs hinzufügen"), async () => { await seedSamples(); toast(tr("Beispiel-Songs hinzugefügt")); refresh(); }, { iconName: 'music' })),
      note(tr("Kein Plekto-Konto. Alle Songs liegen in der lokalen Datenbank dieses Geräts. Was für einzelne Funktionen ins Internet geht, steht unter „Datenschutz“."), tr("Songs liegen auf deinem Gerät. Mehr unter „Datenschutz“."), { tag: 'p', cls: 'form-foot' }),
    ] },
  };
  // Ordner und Ordner-Zuordnungen aus der neuesten passenden Sicherung zurückholen (ändert sonst nichts)
  async function restoreFolders(list) {
    for (const b of list) {
      const plan = await folderRestorePlan(b);
      if (!plan.add.length && !plan.moves.length) continue;
      const msg = [tr("Sicherung vom {0}:", fullDate(b.createdAt)),
        plan.add.length ? tr("• {0} Ordner anlegen: {1}", plan.add.length, plan.add.map((f) => f.name).join(', ')) : '',
        plan.moves.length ? tr("• {0} {1} zurück in {2} Ordner", plan.moves.length, plan.moves.length === 1 ? tr("Song kommt") : tr("Songs kommen"), plan.moves.length === 1 ? 'seinen' : 'ihre') : '',
      ].filter(Boolean).join('\n') + tr("\n\nNur Songs ohne Ordner werden zugeordnet. Inhalte werden nicht verändert, vorher entsteht eine Sicherung.");
      if (!(await confirmDialog(tr("Ordner wiederherstellen?"), msg, { ok: tr("Wiederherstellen") }))) return;
      try { await applyFolderRestore(plan); toast(tr("Ordner wiederhergestellt")); refresh(); } catch (e) { alertDialog(tr("Nicht wiederhergestellt"), String(e.message || e)); }
      return;
    }
    alertDialog(tr("Nichts wiederherzustellen"), list.length === 1 ? sx(tr("In dieser Sicherung gibt es keine Ordner, die jetzt fehlen."), tr("Keine fehlenden Ordner.")) : sx(tr("Keine interne Sicherung enthält Ordner, die jetzt fehlen. Falls du eine Backup-Datei mit den Ordnern hast, importiere sie – der Import ergänzt fehlende Ordner."), tr("Keine fehlenden Ordner in den Sicherungen.")));
  }

  let sub = null;
  const closeAll = () => { deep?.close(); sub?.close(); s.close(); };
  // Plekto am PC: Die Unterseiten erscheinen rechts neben der Liste statt als eigenes Blatt
  const pane = desk && h('div', { class: 'set-pane' });
  const openPage = (p, row) => {
    if (desk) {
      fill(pane, h('h2', { class: 'set-h' }, p.title), ...p.build());
      navBox.querySelectorAll('.on').forEach((x) => x.classList.remove('on'));
      row?.classList.add('on');
      return;
    }
    const top = sorell && h('div', { class: 'set-top sub' }, backBtn(() => sub?.close()), h('div', { class: 'set-crumb' }, h('span', null, tr("Einstellungen")), h('h1', { class: 'set-big' }, p.title)));
    sub = sheet({ title: p.title, body: h('div', null, top, ...p.build()), full: true, push: true, cls: sorell ? 'settings-phone' : '', left: { label: tr("Zurück") }, right: { label: tr("Fertig"), bold: true, onClick: closeAll } });
  };
  const backBtn = (onClick) => h('button', { class: 'glass-btn set-back', 'aria-label': tr("Zurück"), onClick }, icon('back'));
  const linkRow = (title, iconName, subText, onClick, warn) => h('button', { class: 'form-row action settings-nav', onClick },
    icon(iconName), h('span', { class: 'set-title' }, title), subText && h('span', { class: 'muted nav-sub' + (warn ? ' warn' : '') }, subText), icon('chevron', 'small chev'));
  const navRow = (p) => { const row = linkRow(p.title, p.icon, p.sub, (e) => openPage(p, e.currentTarget), p.warn); row.dataset.keys = p.keys || ''; p.row = row; return row; };
  // Drei Gruppen: Allgemein, Daten, Hilfe & Extras
  const syncRow = linkRow(tr("Sync"), 'sync', syncStatus, () => openSync({ onDone: async () => { await loadUserChords(); refresh(); } }));
  const trashRow = linkRow(tr("Zuletzt gelöscht"), 'trash', trashCount ? String(trashCount) : '', () => openTrash(() => refresh()));
  const GROUPS = [
    [tr("Allgemein"), [linkRow('Sprache · Language', 'globe', lang === 'en' ? 'English' : 'Deutsch', async () => {
      const v = await actionSheet('Sprache · Language', [{ label: 'Deutsch', value: 'de' }, { label: 'English', value: 'en' }]);
      if (v && v !== lang) switchLang(v);
    }), navRow(PAGES.look), navRow(PAGES.inst)]],
    // Platz für „Cloud-Backup“: eine Seite PAGES.cloud erscheint automatisch direkt nach Sync
    [tr("Daten"), [syncRow, ...(PAGES.cloud ? [navRow(PAGES.cloud)] : []),
      // Controller-Design: die Fernbedienung wohnt hier statt im Menü der Startseite
      ...(padOn() ? [linkRow(tr("Handy als Fernbedienung"), 'sync', '', () => import('./remote.js').then((r) => r.openRemoteHost()))] : []),
      navRow(PAGES.backup),
      navRow(PAGES.io),
      trashRow]],
    [tr("Hilfe & Extras"), [linkRow(sorell ? tr("Einführung") : tr("Interaktive Einführung"), 'play', '', () => { closeAll(); startTour(); }),
      linkRow(tr("Anleitung"), 'doc', '', () => window.open(SITE_URL + 'handbuch.html', '_blank', 'noopener')),
      navRow(PAGES.ai),
      navRow(PAGES.info)]],
  ];
  const groups = GROUPS.map(([, rows]) => rows);
  // Plekto am Handy: die vier meistgenutzten Seiten als Kacheln oben, wie in den Menüs; in der Liste stehen sie dann nicht mehr
  const phoneTiles = sorell && !desk;
  const tile = (label, iconName, onClick, keys = '', warn = false) => {
    const b = h('button', { class: 'as-tile set-tile' + (warn ? ' warn' : ''), onClick }, icon(iconName), h('span', null, label));
    b.dataset.keys = keys;
    return b;
  };
  const tiles = phoneTiles ? [
    tile(PAGES.look.title, PAGES.look.icon, (e) => openPage(PAGES.look, e.currentTarget), PAGES.look.keys),
    tile(tr("Sync"), 'sync', () => openSync({ onDone: async () => { await loadUserChords(); refresh(); } }), 'sync geräte'),
    tile(PAGES.backup.title, PAGES.backup.icon, (e) => openPage(PAGES.backup, e.currentTarget), PAGES.backup.keys, PAGES.backup.warn),
    tile(tr("Gelöscht"), 'trash', () => openTrash(() => refresh()), tr("zuletzt gelöscht papierkorb")),
  ] : [];
  const tileBox = phoneTiles && h('div', { class: 'as-tiles set-tiles', style: '--n:4' }, tiles);
  const tiled = new Set(phoneTiles ? [PAGES.look.row, PAGES.backup.row, syncRow, trashRow] : []);
  const navBox = desk ? h('nav', { class: 'form-group set-nav' }, GROUPS.map(([title, rows]) => [h('div', { class: 'set-nav-cap' }, title), rows])) : null;
  // Plekto am Handy: Suchfeld filtert die Zeilen (auch nach Begriffen auf der jeweiligen Seite)
  const groupEls = sorell && !desk ? GROUPS.map(([title, rows]) => h('section', { class: 'set-group' }, label(title), h('div', { class: 'form-group' }, rows.filter((r) => !tiled.has(r))))) : [];
  const findIn = h('input', { type: 'search', placeholder: tr("Einstellung suchen"), 'aria-label': tr("Einstellung suchen"), autocomplete: 'off', enterkeyhint: 'search' });
  findIn.addEventListener('input', () => {
    const q = findIn.value.trim().toLowerCase();
    for (const g of groupEls) {
      let any = false;
      for (const r of g.querySelectorAll('.settings-nav')) {
        const hit = !q || r.textContent.toLowerCase().includes(q) || (r.dataset.keys || '').includes(q);
        r.hidden = !hit;
        any = any || hit;
      }
      g.hidden = !any;
    }
    let anyTile = false;
    for (const t of tiles) { const hit = !q || t.textContent.toLowerCase().includes(q) || t.dataset.keys.includes(q); t.hidden = !hit; anyTile = anyTile || hit; }
    if (tileBox) { tileBox.hidden = !anyTile; tileBox.style.setProperty('--n', String(Math.max(1, tiles.filter((t) => !t.hidden).length))); }
  });
  findIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') findIn.blur(); });
  const body = desk
    ? h('div', { class: 'set-layout' }, navBox, pane, fileInput)
    : sorell
      ? h('div', { class: 'set-home' },
        h('div', { class: 'set-top' }, backBtn(() => closeAll()), h('h1', { class: 'set-big' }, tr("Einstellungen"))),
        h('label', { class: 'set-find' }, icon('search', 'small'), findIn),
        tileBox,
        groupEls,
        h('p', { class: 'set-version' }, tr("Plekto {0}", version)),
        fileInput)
      : h('div', null, groups.map((g) => h('div', { class: 'form-group' }, g)), fileInput);

  // Plekto am Handy: eine eigene Seite, die von rechts kommt (wie die Unterseiten), kein Fenster von unten
  const s = sheet({ title: tr("Einstellungen"), body, full: true, push: sorell && !desk, cls: desk ? 'settings-desk' : sorell ? 'settings-phone' : '', right: { label: tr("Fertig"), bold: true }, onClose: () => { A.setSettings(false, null); if (splitOn()) drawSidebar(); } });
  A.setSettings(true, () => { sub?.close(); s.close(); });
  if (splitOn()) drawSidebar();
  if (desk) openPage(PAGES.look, PAGES.look.row);
}

// Verbrauchsanzeige: unterscheidet klar zwischen Angaben von Google und lokaler Zählung
function aiUsagePanel() {
  const u = aiUsage();
  const c = aiConfig();
  const today = u.day === new Date().toISOString().slice(0, 10);
  const muted = (t) => h('span', { class: 'muted' }, t);
  return h('details', { class: 'disclosure' },
    h('summary', null, tr("Details")),
    h('div', { class: 'form-group' },
      formRow(tr("Anbieter"), muted(tr("Google Gemini"))),
      formRow(tr("Modell"), muted(c.model)),
      formRow(tr("Anfragen heute"), muted(String(today ? u.requests || 0 : 0))),
      formRow(tr("Token heute"), muted(String(today ? u.tokens || 0 : 0))),
      formRow(tr("Gesamt"), muted(tr("{0} Anfragen, {1} Token", u.totalRequests || 0, u.totalTokens || 0))),
      formRow(tr("Letzte Anfrage"), muted(u.lastOkAt ? fullDate(u.lastOkAt) : '–')),
      u.rateLimitedAt && formRow(tr("Limit zuletzt erreicht"), muted(fullDate(u.rateLimitedAt)))),
    note(tr("Die Zahlen zählt dieses Gerät selbst. Das tatsächliche Limit deines Schlüssels siehst du nur in Google AI Studio."), tr("Gezählt auf diesem Gerät."), { tag: 'p', cls: 'form-foot' }));
}

// KI-Assistent: Schlüssel und Modell. Der Schlüssel bleibt in der lokalen Datenbank und kommt in kein Backup.
function aiSettings() {
  const c = aiConfig();
  const keyIn = h('input', { type: 'password', class: 'ai-key', value: c.key, placeholder: tr("AIza…"), autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', 'aria-label': tr("Gemini-API-Schlüssel") });
  const modelSel = h('select', { 'aria-label': tr("Modell") });
  const status = h('p', { class: 'form-foot' });
  const connection = () => {
    const u = aiUsage(), k = aiConfig().key;
    if (!k) return tr("Kein Schlüssel");
    if (!navigator.onLine) return tr("Offline");
    if (u.lastError && (!u.lastOkAt || u.lastErrorAt > u.lastOkAt)) return tr("Fehler: {0}", u.lastError);
    return u.lastOkAt ? tr("Verbunden") : tr("Noch nicht verwendet");
  };
  const setModels = (list, current) => {
    const ids = [...new Set([current, ...list.map((m) => m.id)])];
    modelSel.replaceChildren(...ids.map((id) => h('option', { value: id }, list.find((m) => m.id === id)?.label || id)));
    modelSel.value = current;
  };
  setModels([{ id: DEFAULT_MODEL, label: DEFAULT_MODEL }], c.model);
  modelSel.addEventListener('change', async () => { await setAiModel(modelSel.value); status.textContent = tr("Modell: {0}", modelSel.value); });
  const show = () => { status.textContent = aiConfig().key ? tr("Aktiv · Modell {0}. Ohne Internet arbeitet die App wie gewohnt lokal.", aiConfig().model) : tr("Aus. Ohne Schlüssel nutzt die App ausschließlich die lokale Erkennung."); };
  show();
  keyIn.addEventListener('change', async () => { await setAiKey(keyIn.value); show(); });
  const busy = (t) => { status.textContent = t; };
  return h('div', null,
    h('div', { class: 'form-group' },
      formRow(tr("Schlüssel"), keyIn, null, 'key'),
      formRow(tr("Status"), h('span', { class: 'muted' }, connection()), null, 'info'),
      formRow(tr("Modell"), modelSel, null, 'magic'),
      actionRow(tr("Modelle laden"), async () => {
        await setAiKey(keyIn.value);
        if (!aiConfig().key) { toast(sx(tr("Bitte zuerst einen Schlüssel eintragen."), tr("Erst Schlüssel eintragen."))); return; }
        busy(tr("Lade Modelle …"));
        try {
          const list = await listModels();
          if (!list.length) { busy(tr("Keine passenden Modelle gefunden.")); return; }
          // Vorschau-Modelle sind oft noch nicht frei nutzbar: dann das erste stabile Modell nehmen
          const keep = list.some((m) => m.id === aiConfig().model) && !/preview|exp/i.test(aiConfig().model);
          const current = keep ? aiConfig().model : list[0].id;
          setModels(list, current);
          await setAiModel(current);
          busy(tr("{0} Modelle verfügbar · gewählt: {1}", list.length, current));
        } catch (e) { busy(String(e.message || e)); }
      }, { iconName: 'download' }),
      actionRow(tr("Verbindung testen"), async () => {
        await setAiKey(keyIn.value);
        if (!aiConfig().key) { toast(sx(tr("Bitte zuerst einen Schlüssel eintragen."), tr("Erst Schlüssel eintragen."))); return; }
        busy(tr("Teste …"));
        try { await testKey(aiConfig().key); busy(tr("Verbindung funktioniert ({0}).", aiConfig().model)); } catch (e) { busy(String(e.message || e)); }
      }, { iconName: 'magic' }),
      actionRow(tr("Schlüssel erstellen (Google AI Studio)"), () => window.open(KEY_URL, '_blank', 'noopener'), { iconName: 'share' }),
      c.key && actionRow(tr("Schlüssel entfernen"), async () => {
        if (!(await confirmDialog(tr("Schlüssel entfernen?"), sx(tr("Der KI-Assistent wird abgeschaltet. Die App arbeitet weiter vollständig offline."), tr("KI wird abgeschaltet.")), { ok: tr("Entfernen"), destructive: true }))) return;
        await setAiKey('');
        keyIn.value = '';
        show();
      }, { danger: true })),
    status,
    aiUsagePanel(),
    note(tr("Was du mit einer KI-Funktion abschickst, geht an Google. Sende keine privaten Daten."), tr("KI-Texte gehen an Google."), { tag: 'p', cls: 'form-foot' }),
    h('details', { class: 'disclosure' },
      h('summary', null, tr("Datenschutz im Detail")),
      h('div', { class: 'disclosure-text' },
        h('p', null, tr("Der Schlüssel wird nur auf diesem Gerät gespeichert und nie in Backups exportiert.")),
        h('p', null, tr("Anfragen gehen direkt an Google, und nur, wenn du „Mit KI analysieren“, „KI-Idee“, „Alternativen vorschlagen“ oder „Mit KI bearbeiten“ antippst. Im kostenlosen Tarif darf Google Eingaben zur Verbesserung seiner Dienste verwenden.")))));
}

// ---------- Datenschutz: was wohin geht. Neue Dienste hier und im Handbuch (Repo plekto, #datenschutz) ergänzen ----------
function openPrivacy() {
  const item = (title, text) => [h('dt', null, title), h('dd', null, text)];
  sheet({ title: tr("Datenschutz"), right: { label: tr("Fertig"), bold: true }, body: h('div', { class: 'privacy' },
    h('p', null, tr("Deine Songs liegen auf deinem Gerät. Plekto hat kein eigenes Konto, keine Werbung und keine Auswertung. Einige Funktionen brauchen aber das Internet. Der jeweilige Dienst sieht dann wie bei jeder Internetseite auch deine IP-Adresse:")),
    h('dl', null,
      item(tr("Coverbilder (von Anfang an ein)"), tr("Titel und Künstler deiner Songs gehen an die Apple-iTunes-Suche. Findet sie nichts, und am iPhone und iPad von Anfang an, an Deezer, zuletzt an MusicBrainz. Die Bilder kommen direkt von Apple, Deezer oder dem Cover Art Archive. Akkorde, Notizen und eigene Fotos werden dabei nicht gesendet. Ausschalten: Einstellungen → Darstellung → Coverbilder.")),
      item(tr("Songtext (nur wenn eingeschaltet)"), tr("Titel und Künstler gehen an LRCLIB. Der Text wird nicht gespeichert.")),
      item(tr("KI-Funktionen (nur mit eigenem Schlüssel)"), tr("Was du abschickst, also Text, Fotos oder Video-Links, geht an Google Gemini.")),
      item(tr("Cloud-Backup (nur wenn verbunden)"), tr("Deine Daten liegen in deinem eigenen Google Drive, auf Wunsch mit Passwort verschlüsselt.")),
      item(tr("Sync und Fernbedienung (nur wenn benutzt)"), tr("Ein Vermittlungsserver (PeerJS) bringt die Geräte zusammen, die Daten gehen verschlüsselt von Gerät zu Gerät.")),
      item(tr("App und Updates"), tr("Plekto wird über GitHub Pages geladen.")))) });
}

// ---------- Service Worker (Offline-Betrieb & Updates) ----------
