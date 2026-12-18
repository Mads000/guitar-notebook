// Plekto © 2026 Mads (github.com/Mads000). Alle Rechte vorbehalten, siehe LICENSE.
// Controller-Design (Test): Die Handy-App im Stil der Fernbedienung (js/remote.js) – wenige, große Knöpfe,
// klar geordnet. Startseite mit Reitern, Song mit Steuerleiste unten, vereinfachte Einstellungen und ein
// Schnell-Editor mit Akkord-Tastatur. Nur am Handy/Tablet (unter 1000 px), das normale Design bleibt Standard.
// Zustand nur auf diesem Gerät (localStorage „gn-pad“), nicht in Backup, Sync oder Cloud.
import { tr } from './i18n.js';
import { h, icon, sheet, dialog, ask, confirmDialog, actionSheet, segmented, toggle, toast, haptic, anyOverlayOpen, chordLayoutPref, setChordLayoutPref, HANDBOOK } from './ui.js';
import * as db from './storage.js';
import { groupedSongs, touch, newSection, newBlock, newChordItem, SECTION_PRESETS, sectionKind, instrumentOf, firstProgression } from './songs.js';
import { findChord, diagramSVG } from './chords.js';

const KEY = 'gn-pad';
const DAY = 864e5;
const TEST_DAYS = 7;
const LAST = 'gn-pad-last';
try { localStorage.removeItem('gn-playmode'); } catch { /* alter Test (Spielmodus) ist vorbei */ }

function load() { try { return JSON.parse(localStorage.getItem(KEY) || 'null') || { on: false }; } catch { return { on: false }; } }
function save(s) { try { if (s.on) localStorage.setItem(KEY, JSON.stringify(s)); else localStorage.removeItem(KEY); } catch { /* egal */ } }

const wide = matchMedia('(min-width: 1000px)');
export const padOn = () => !!load().on;
export const padActive = () => padOn() && !wide.matches;
export function applyPadAttr() { document.documentElement.toggleAttribute('data-pad', padActive()); }
export function setPadOn(on) { save(on ? { on: true, start: Date.now(), kept: false } : { on: false }); applyPadAttr(); }
applyPadAttr();
wide.addEventListener?.('change', () => { applyPadAttr(); H?.showLibrary?.(); });

function daysLeft(now = Date.now()) {
  const s = load();
  if (!s.on || s.kept) return null;
  return Math.max(0, TEST_DAYS - Math.floor((now - (s.start || now)) / DAY));
}
export const padLabel = () => (load().kept ? tr("Controller-Design") : tr("Controller-Design (Test)"));
export function padSub() {
  const left = daysLeft();
  if (!padOn() || left == null) return tr("Große Knöpfe wie die Fernbedienung, nur am Handy");
  if (left <= 0) return tr("Testzeit vorbei");
  return left === 1 ? tr("Test läuft, noch 1 Tag") : tr("Test läuft, noch {0} Tage", left);
}

// Nach 7 Tagen einmal fragen, nur auf der Startseite
let asked = false;
async function askIfDue() {
  if (asked || !padActive() || load().kept || daysLeft() > 0) return;
  if (!document.querySelector('.pad-home') || anyOverlayOpen()) return;
  asked = true;
  const v = await dialog({
    title: tr("Controller-Design behalten?"),
    message: tr("Du testest das Controller-Design seit 7 Tagen. Wie soll es weitergehen?"),
    stacked: true,
    buttons: [
      { label: tr("Behalten"), value: 'keep', style: 'bold' },
      { label: tr("Noch eine Woche"), value: 'week' },
      { label: tr("Zurück zum normalen Design"), value: 'back' },
    ],
  });
  if (v === 'keep') { const s = load(); s.kept = true; delete s.start; save(s); }
  else if (v === 'week') { const s = load(); s.start = Date.now(); save(s); }
  else if (v === 'back') { setPadOn(false); H.showLibrary(); }
}

// App-Funktionen aus app.js (mount, openSong, Import, Einstellungen …)
let H = null;
export function initPad(hooks) { H = hooks; }

// Großer Knopf wie auf der Fernbedienung: Titel + Unterzeile
const tile = (label, sub, onClick, cls = '', ic = null) => {
  const subEl = h('span', { class: 'pad-tile-sub' }, sub);
  const b = h('button', { class: 'pad-tile ' + cls, onClick: () => { haptic(); onClick(); } }, ic && icon(ic), h('span', { class: 'pad-tile-label' }, label), subEl);
  b.sub = subEl;
  return b;
};
const segBar = (items, cur, onPick) => {
  const el = h('div', { class: 'pad-seg' });
  const draw = () => el.replaceChildren(...items.map(([v, label]) => h('button', { class: 'pad-seg-btn', 'aria-pressed': String(v === cur), onClick: () => { if (v === cur) return; haptic(); cur = v; draw(); onPick(v); } }, label)));
  draw();
  return el;
};

// ---------- Startseite ----------
let homeTab = 'songs', homeQuery = '';
export async function showPadHome(dir) {
  setTimeout(askIfDue, 1500);
  const all = groupedSongs(await db.getAll('songs')).sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
  let lastId = null;
  try { lastId = localStorage.getItem(LAST); } catch { /* egal */ }
  const last = all.find((s) => s.id === lastId) || all[0];
  const view = h('div', { class: 'view pad-view pad-home' });
  const body = h('div', { class: 'pad-body' });
  const search = h('input', { class: 'pad-search', type: 'search', placeholder: tr("Song suchen"), value: homeQuery, onInput: () => { homeQuery = search.value; drawList(); } });
  const list = h('div', { class: 'pad-list' });
  const songRow = (s) => {
    const meta = [s.artist, instrumentOf(s) === 'ukulele' && tr("Ukulele"), s.capo ? tr("Capo {0}", s.capo) : ''].filter(Boolean).join(' · ');
    const prog = firstProgression(s, 4);
    return h('button', { class: 'pad-songrow', onClick: () => H.openSong(s) },
      h('span', { class: 'pad-song-main' },
        h('span', { class: 'pad-song-t' }, s.title || tr("Ohne Titel")),
        meta && h('span', { class: 'pad-song-a' }, meta)),
      prog && h('span', { class: 'pad-song-c' }, prog),
      s.favorite && icon('star', 'small pad-star'));
  };
  function drawList() {
    const q = homeQuery.trim().toLowerCase();
    const src = homeTab === 'fav' ? all.filter((s) => s.favorite) : all;
    const hit = src.filter((s) => !q || [s.title, s.artist, ...(s.tags || [])].join(' ').toLowerCase().includes(q));
    list.replaceChildren(...hit.map(songRow));
    if (!hit.length) list.append(h('p', { class: 'pad-hint' }, q ? tr("Nichts gefunden.") : homeTab === 'fav' ? tr("Noch keine Favoriten. Im Song oben auf den Stern tippen.") : tr("Noch keine Songs. Leg unten deinen ersten an.")));
  }
  const tools = () => h('div', { class: 'pad-tiles' },
    tile(tr("Stimmgerät"), tr("Gitarre & Ukulele"), () => H.openTuner(), '', 'fork'),
    tile(tr("Metronom"), tr("Takt halten"), () => H.openMetronome(view), '', 'clock'),
    tile(tr("Setlisten"), tr("Songs für den Auftritt"), () => H.openSetlists(), '', 'list'),
    tile(tr("Musiktheorie"), tr("Tonarten & Akkorde"), () => { location.hash = '#/theory'; }, '', 'key'),
    tile(tr("Fernbedienung"), tr("PC vom Handy steuern"), () => H.openRemote(), '', 'sync'),
    tile(tr("Importieren"), tr("aus Text oder Foto"), () => H.importFlow('text'), '', 'doc'),
    tile(tr("Einstellungen"), tr("einfach & übersichtlich"), () => openPadSettings(), '', 'settings'),
    tile(tr("Neuigkeiten"), tr("Was ist neu?"), () => H.openNews(), '', 'info'));
  function drawBody() {
    if (homeTab === 'tools') { body.replaceChildren(tools()); return; }
    const hero = homeTab === 'songs' && last && !homeQuery && h('button', { class: 'pad-hero', onClick: () => H.openSong(last) },
      h('span', { class: 'pad-hero-k' }, tr("Weiterspielen")),
      h('span', { class: 'pad-hero-t' }, last.title || tr("Ohne Titel")),
      h('span', { class: 'pad-hero-c' }, firstProgression(last, 4) || last.artist || ''));
    body.replaceChildren(search, hero || '', list);
    drawList();
  }
  const seg = segBar([['songs', tr("Songs")], ['fav', tr("Favoriten")], ['tools', tr("Werkzeuge")]], homeTab, (v) => { homeTab = v; drawBody(); body.scrollTop = 0; });
  view.append(
    h('div', { class: 'pad-head' },
      h('h1', { class: 'pad-brand' }, 'Plekto'),
      h('button', { class: 'pad-round', 'aria-label': tr("Einstellungen"), onClick: () => openPadSettings() }, icon('settings'))),
    seg, body,
    h('div', { class: 'pad-dock' }, h('button', { class: 'pad-cta', onClick: newMenu }, icon('plus'), tr("Neuer Song"))));
  drawBody();
  H.mount(view, dir);
}

function newMenu() {
  actionSheet(tr("Neuer Song"), [
    { label: tr("Leerer Song"), quick: tr("Leer"), icon: 'compose', onClick: () => H.newSongFlow() },
    { label: tr("Aus Text oder Datei …"), quick: tr("Aus Text"), icon: 'doc', onClick: () => H.importFlow('text') },
    { label: tr("Aus Foto, PDF oder Video …"), quick: tr("Aus Foto"), icon: 'camera', onClick: () => H.importFlow('media') },
    { label: tr("KI-Idee …"), quick: tr("KI-Idee"), icon: 'magic', onClick: () => H.importFlow('ai') },
  ]);
}

// ---------- Einstellungen, vereinfacht ----------
export function openPadSettings() {
  const lbl = (t) => h('div', { class: 'pad-label' }, t);
  const body = h('div', { class: 'pad-settings' },
    lbl(tr("Aussehen")),
    segmented([{ value: 'system', label: tr("Automatisch") }, { value: 'light', label: tr("Hell") }, { value: 'dark', label: tr("Dunkel") }], H.theme(), (v) => { H.applyTheme(v); db.setSetting('theme', v); }),
    lbl(tr("Größe der App")),
    segmented(H.ZOOMS.map((z) => ({ value: z, label: `${Math.round(z * 100)} %` })), H.zoomLevel(), (v) => H.applyZoom(v)),
    lbl(tr("Akkorde im Song")),
    segmented([{ value: 'inline', label: tr("Nebeneinander") }, { value: 'rows', label: tr("Untereinander") }], chordLayoutPref(), (v) => setChordLayoutPref(v)),
    lbl(tr("Mehr")),
    h('div', { class: 'pad-tiles' },
      tile(tr("Backup"), tr("jetzt sichern"), () => H.backupNow(), '', 'download'),
      tile(tr("Handbuch"), tr("alles erklärt"), () => window.open(HANDBOOK, '_blank'), '', 'info'),
      tile(tr("Alle Einstellungen"), tr("Sync, Cloud, Details"), () => { s.close(); H.openSettings(); }, 'pad-wide', 'settings')),
    h('label', { class: 'pad-switch' },
      h('span', null, h('b', null, padLabel()), h('small', null, padSub())),
      toggle(true, (v) => { if (!v) { s.close(); setPadOn(false); H.showLibrary(); toast(tr("Normales Design ist zurück")); } })));
  const s = sheet({ title: tr("Einstellungen"), body, full: true, right: { label: tr("Fertig"), bold: true }, cls: 'pad-sheet' });
}

// ---------- Song: Steuerleiste unten ----------
// ctl: dieselben Befehle, die auch die Fernbedienung schickt (editor.js → setRemoteTarget)
export function padSongDock({ song, ctl, edit, more }) {
  try { localStorage.setItem(LAST, song.id); } catch { /* egal */ }
  const big = (label, sub, fn, cls) => h('button', { class: 'pad-big ' + cls, onClick: () => { haptic(); fn(); setTimeout(sync, 400); } },
    h('span', { class: 'pad-big-label' }, label), h('span', { class: 'pad-big-sub' }, sub));
  const lyr = big(tr("Text"), '', () => ctl.lyrics(), 'pad-lyr');
  const small = (ic, label, fn) => h('button', { class: 'pad-small', onClick: () => { haptic(); fn(); } }, icon(ic, 'small'), h('span', null, label));
  const dock = h('div', { class: 'pad-dock pad-song-dock' },
    h('div', { class: 'pad-pads' }, big(tr("Akkorde"), tr("weiter"), () => ctl.chords(1), 'pad-primary'), lyr),
    h('div', { class: 'pad-row' },
      small('left', tr("Zurück"), () => ctl.chords(-1)),
      small('up', tr("Anfang"), () => ctl.top()),
      small('more', tr("Mehr"), () => padMore({ ctl, edit, more }))));
  function sync() { lyr.lastChild.textContent = ctl.hasLyrics() ? tr("weiter") : tr("einblenden"); }
  sync();
  return dock;
}

function padMore({ ctl, edit, more }) {
  const metroT = tile(tr("Metronom"), tr("Start"), () => ctl.metro(), 'pad-sq');
  const tapT = tile(tr("Tap"), tr("Tempo antippen"), () => ctl.tap(), 'pad-sq');
  const recT = tile(tr("Aufnahme"), tr("starten"), () => ctl.rec(), 'pad-sq pad-rec');
  const lyrT = tile(tr("Songtext"), '', () => ctl.lyricsToggle(), 'pad-sq');
  const keyT = tile(tr("Tonart"), '', () => ctl.semis(0), 'pad-sq pad-wide');
  const mini = (l, sub, fn) => tile(l, sub, fn, 'pad-sq pad-mini');
  const body = h('div', { class: 'pad-tiles pad-more' },
    metroT, tapT,
    mini('−', tr("langsamer"), () => ctl.tempo(-1)), mini('+', tr("schneller"), () => ctl.tempo(1)),
    recT, lyrT,
    mini('♭', tr("Halbton tiefer"), () => ctl.semis(-1)), mini('♯', tr("Halbton höher"), () => ctl.semis(1)),
    keyT,
    tile(tr("Bearbeiten"), tr("einfach"), () => { s.close(); edit(); }, 'pad-sq', 'pencil'),
    tile(tr("Alles"), tr("weitere Aktionen"), () => { s.close(); more(); }, 'pad-sq', 'more'));
  function show() {
    let m = {};
    try { m = ctl.info(); } catch { /* egal */ }
    metroT.classList.toggle('on', !!m.metro);
    metroT.sub.textContent = (m.metro ? tr("Stopp") : tr("Start")) + (m.bpm ? ` · ${m.bpm} BPM` : '');
    recT.classList.toggle('on', !!m.rec);
    recT.sub.textContent = m.rec ? tr("läuft – tippen zum Sichern") : tr("starten");
    keyT.sub.textContent = m.semis ? `${m.semis > 0 ? '+' : ''}${m.semis} · ${tr("zurück auf Original")}` : tr("Original");
    lyrT.sub.textContent = m.lyrics ? tr("ausblenden") : tr("einblenden");
  }
  body.addEventListener('click', () => setTimeout(show, 450));
  show();
  const s = sheet({ title: tr("Mehr"), body, right: { label: tr("Fertig"), bold: true }, cls: 'pad-sheet' });
}

// ---------- Schnell-Editor ----------
// Titel, Abschnitte mit Akkorden, Anschlag und Wiederholung – mehr nicht. Alles andere im ausführlichen Editor.
const ROOTS = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const QUALS = [['', 'Dur'], ['m', 'm'], ['7', '7'], ['m7', 'm7'], ['maj7', 'maj7'], ['sus2', 'sus2'], ['sus4', 'sus4'], ['add9', 'add9'], ['dim', 'dim']];
const chordBlockOf = (sec, create) => {
  let b = sec.blocks.find((x) => x.type === 'chords');
  if (!b && create) { b = newBlock('chords', { items: [] }); sec.blocks.unshift(b); }
  return b;
};

export function openPadEditor({ song, onClose, onFull }) {
  const save = () => touch(song);
  const field = (key, ph) => {
    const i = h('input', { class: 'pad-input' + (key === 'title' ? ' pad-input-title' : ''), placeholder: ph, value: song[key] || '', onInput: () => { song[key] = i.value; save(); } });
    return i;
  };
  const list = h('div', { class: 'pad-secs' });
  const body = h('div', { class: 'pad-editor' },
    field('title', tr("Titel")), field('artist', tr("Künstler")),
    list,
    h('button', { class: 'pad-cta', onClick: addSection }, icon('plus'), tr("Abschnitt")),
    h('button', { class: 'btn pad-full', onClick: () => { s.close(); onFull(); } }, tr("Ausführlich bearbeiten")),
    h('p', { class: 'pad-hint' }, tr("Tabs, Notizen, Fotos und Details findest du im ausführlichen Editor.")));
  const s = sheet({ title: tr("Bearbeiten"), body, full: true, right: { label: tr("Fertig"), bold: true }, cls: 'pad-sheet', onClose });

  function secMenu(sec, i) {
    const secs = song.sections;
    const hasTab = sec.blocks.some((b) => b.type === 'tab');
    actionSheet(sec.name, [
      { label: tr("Umbenennen …"), quick: tr("Name"), icon: 'rename', onClick: () => rename(sec) },
      i > 0 && { label: tr("Nach oben"), quick: tr("Hoch"), icon: 'up', onClick: () => { secs.splice(i - 1, 0, ...secs.splice(i, 1)); save(); draw(); } },
      i < secs.length - 1 && { label: tr("Nach unten"), quick: tr("Runter"), icon: 'down', onClick: () => { secs.splice(i + 1, 0, ...secs.splice(i, 1)); save(); draw(); } },
      { label: tr("Verdoppeln"), icon: 'copy', onClick: () => { const c = JSON.parse(JSON.stringify(sec)); c.id = newSection().id; c.blocks = c.blocks.filter((b) => b.type !== 'tab'); for (const b of c.blocks) { b.id = newBlock('notes').id; for (const it of b.items || []) it.id = newChordItem('C').id; } secs.splice(i + 1, 0, c); save(); draw(); } },
      { section: ' ' },
      hasTab ? { label: tr("Mit Tab: im ausführlichen Editor löschen"), icon: 'info', onClick: () => {} }
        : { label: tr("Abschnitt löschen"), icon: 'trash', destructive: true, onClick: async () => { if (await confirmDialog(tr("„{0}“ löschen?", sec.name), '', { ok: tr("Löschen"), destructive: true })) { secs.splice(i, 1); save(); draw(); } } },
    ]);
  }
  async function rename(sec) {
    const v = await ask(tr("Abschnitt umbenennen"), { value: sec.name, ok: tr("Fertig") });
    if (v != null && v.trim()) { sec.name = v.trim(); save(); draw(); }
  }
  function addSection() {
    actionSheet(tr("Neuer Abschnitt"), [
      ...SECTION_PRESETS.map((n) => ({ label: n, quick: n, onClick: () => { const sec = newSection(n); sec.blocks.push(newBlock('chords', { items: [] })); song.sections.push(sec); save(); draw(); chordPad(sec); } })),
      { label: tr("Eigener Name …"), icon: 'rename', onClick: async () => { const v = await ask(tr("Neuer Abschnitt"), { placeholder: tr("Name"), ok: tr("Hinzufügen") }); if (v?.trim()) { const sec = newSection(v.trim()); sec.blocks.push(newBlock('chords', { items: [] })); song.sections.push(sec); save(); draw(); chordPad(sec); } } },
    ]);
  }
  function chipMenu(b, j) {
    const it = b.items[j];
    actionSheet(it.name, [
      j > 0 && { label: tr("Nach links"), quick: tr("Links"), icon: 'left', onClick: () => { b.items.splice(j - 1, 0, ...b.items.splice(j, 1)); save(); draw(); } },
      j < b.items.length - 1 && { label: tr("Nach rechts"), quick: tr("Rechts"), icon: 'right', onClick: () => { b.items.splice(j + 1, 0, ...b.items.splice(j, 1)); save(); draw(); } },
      { label: tr("Akkord löschen"), icon: 'trash', destructive: true, onClick: () => { b.items.splice(j, 1); save(); draw(); } },
    ]);
  }
  function draw() {
    list.replaceChildren(...song.sections.map((sec, i) => {
      const b = chordBlockOf(sec, false);
      const others = sec.blocks.filter((x) => x.type !== 'chords').length;
      const rep = b?.repeat > 1 ? b.repeat : 1;
      const play = h('input', { class: 'pad-play', placeholder: tr("Anschlag, z. B. D DU UDU"), value: b?.play || '', onInput: () => { chordBlockOf(sec, true).play = play.value; save(); } });
      return h('div', { class: 'pad-sec', 'data-kind': sectionKind(sec.name) },
        h('div', { class: 'pad-sec-head' },
          h('button', { class: 'pad-sec-name', onClick: () => rename(sec) }, sec.name),
          h('button', { class: 'pad-rep' + (rep > 1 ? ' on' : ''), 'aria-label': tr("Wiederholen"), onClick: () => { const cb = chordBlockOf(sec, true); const n = rep >= 4 ? 1 : rep + 1; if (n > 1) cb.repeat = n; else delete cb.repeat; save(); draw(); } }, '×' + rep),
          h('button', { class: 'pad-round small', 'aria-label': tr("Abschnitt-Menü"), onClick: () => secMenu(sec, i) }, icon('more', 'small'))),
        h('div', { class: 'pad-chips' },
          ...(b?.items || []).map((it, j) => h('button', { class: 'pad-chip', onClick: () => chipMenu(b, j) }, it.name)),
          h('button', { class: 'pad-chip pad-chip-add', onClick: () => chordPad(sec) }, icon('plus', 'small'), tr("Akkorde"))),
        play,
        others > 0 && h('p', { class: 'pad-hint' }, others === 1 ? tr("+ 1 weiteres Element (Tab, Notiz …)") : tr("+ {0} weitere Elemente (Tab, Notiz …)", others)));
    }));
    if (!song.sections.length) list.append(h('p', { class: 'pad-hint' }, tr("Noch leer. Leg unten den ersten Abschnitt an, z. B. Verse.")));
  }
  draw();

  // Akkord-Tastatur: Grundton tippen fügt ihn an, danach macht m, 7 … daraus Am, A7 …
  function chordPad(sec) {
    const b = chordBlockOf(sec, true);
    const inst = instrumentOf(song);
    let lastRoot = null;
    const show = h('div', { class: 'pad-cp-show' });
    const grip = h('div', { class: 'pad-cp-grip' });
    const drawShow = () => {
      show.replaceChildren(...b.items.map((it, j) => h('span', { class: 'pad-chip' + (j === b.items.length - 1 ? ' last' : '') }, it.name)));
      if (!b.items.length) show.append(h('span', { class: 'pad-hint' }, tr("Tippe Grundtöne, z. B. G, dann D …")));
      show.scrollLeft = show.scrollWidth;
      const ch = b.items.length && findChord(b.items[b.items.length - 1].name, null, inst);
      grip.innerHTML = ch ? diagramSVG(ch) : '';
    };
    const add = (r) => { b.items.push(newChordItem(r)); lastRoot = r; save(); drawShow(); };
    const qual = (q) => {
      const it = b.items[b.items.length - 1];
      if (!it) return;
      const root = lastRoot || (it.name.match(/^[A-G][#b]?/) || [it.name])[0];
      it.name = root + q; delete it.chordId; lastRoot = root; save(); drawShow();
    };
    const key = (l, fn, cls = '') => h('button', { class: 'pad-key ' + cls, onClick: () => { haptic(); fn(); } }, l);
    const body2 = h('div', { class: 'pad-cp' },
      h('div', { class: 'pad-cp-top' }, show, grip),
      h('div', { class: 'pad-keys pad-roots' }, ROOTS.map((r) => key(r, () => add(r), r.length > 1 ? 'acc' : ''))),
      h('div', { class: 'pad-keys pad-quals' }, QUALS.map(([q, l]) => key(q ? l : tr("Dur"), () => qual(q), 'q'))),
      h('div', { class: 'pad-keys pad-cp-act' },
        key('⌫ ' + tr("Löschen"), () => { b.items.pop(); lastRoot = null; save(); drawShow(); }, 'wide'),
        key(tr("Fertig"), () => cp.close(), 'wide pad-primary')));
    drawShow();
    const cp = sheet({ title: sec.name, body: body2, cls: 'pad-sheet pad-cp-sheet', onClose: draw });
  }
}
