// Plekto © 2026 Mads (github.com/Mads000). Alle Rechte vorbehalten, siehe LICENSE.
// Controller-Design (Test): Die Handy-App im Stil der Fernbedienung (js/remote.js). Alle Seiten und Funktionen
// bleiben, sie bekommen nur durchgehend den Kachel-Look (styles/pad.css). Dazu im Song eine Steuerleiste unten
// und ein einfacher Editor mit Akkord-Tastatur. Nur am Handy/Tablet (unter 1000 px), das normale Design bleibt Standard.
// Zustand nur auf diesem Gerät (localStorage „gn-pad“), nicht in Backup, Sync oder Cloud.
import { tr } from './i18n.js';
import { h, icon, sheet, dialog, actionSheet, haptic, anyOverlayOpen } from './ui.js';
import { newBlock, newChordItem, sectionKind, instrumentOf, metaParts } from './songs.js';
import { findChord, diagramSVG } from './chords.js';

const KEY = 'gn-pad';
const DAY = 864e5;
const TEST_DAYS = 7;
try { localStorage.removeItem('gn-playmode'); } catch { /* alter Test (Spielmodus) ist vorbei */ }

function load() { try { return JSON.parse(localStorage.getItem(KEY) || 'null') || { on: false }; } catch { return { on: false }; } }
function save(s) { try { if (s.on) localStorage.setItem(KEY, JSON.stringify(s)); else localStorage.removeItem(KEY); } catch { /* egal */ } }

export const padOn = () => !!load().on;
export const padActive = () => padOn();
export function applyPadAttr() { document.documentElement.toggleAttribute('data-pad', padActive()); }
export function setPadOn(on) { save(on ? { on: true, start: Date.now(), kept: false } : { on: false }); applyPadAttr(); }
applyPadAttr();

function daysLeft(now = Date.now()) {
  const s = load();
  if (!s.on || s.kept) return null;
  return Math.max(0, TEST_DAYS - Math.floor((now - (s.start || now)) / DAY));
}
export const padLabel = () => (load().kept ? tr("Controller-Design") : tr("Controller-Design (Test)"));
export function padSub() {
  const left = daysLeft();
  if (!padOn() || left == null) return tr("Kachel-Look der Fernbedienung");
  if (left <= 0) return tr("Testzeit vorbei");
  return left === 1 ? tr("Test läuft, noch 1 Tag") : tr("Test läuft, noch {0} Tage", left);
}

// Nach 7 Tagen einmal fragen, nur auf der Startseite
let asked = false;
export async function padAskIfDue() {
  if (asked || !padActive() || load().kept || daysLeft() > 0) return;
  if (/^#\/(song|set)\//.test(location.hash) || !document.querySelector('.library-view') || anyOverlayOpen()) return;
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
// Das eine „Mehr“ im Song: oben die Steuerung wie auf der Fernbedienung, darunter alle Aktionen des Songs als Kacheln
const DUP = () => [tr("Metronom"), tr("Aufnehmen beim Spielen"), tr("Songtext einblenden"), tr("Songtext ausblenden")];
export function padMore({ ctl, title, items }) {
  const metroT = tile(tr("Metronom"), tr("Start"), () => ctl.metro(), 'pad-sq', 'clock');
  const tapT = tile(tr("Tap"), tr("Tempo"), () => ctl.tap(), 'pad-sq', 'music');
  const recT = tile(tr("Aufnahme"), tr("starten"), () => ctl.rec(), 'pad-sq pad-rec', 'mic');
  const lyrT = tile(tr("Songtext"), '', () => ctl.lyricsToggle(), 'pad-sq', 'doc');
  const keyT = tile(tr("Tonart"), '', () => ctl.semis(0), 'pad-sq', 'key');
  const mini = (l, sub, fn) => tile(l, sub, fn, 'pad-sq pad-mini');
  const lbl = (t) => h('div', { class: 'pad-label' }, t);
  const grid = (...k) => h('div', { class: 'pad-tiles pad-4' }, ...k);
  // Vorne nur das Wichtigste (Songtext, Aufnahme, Darstellung, Fernbedienung, Instrument, Als Version, Teilen),
  // alles andere liegt gebündelt unter „Werkzeuge“ auf derselben Fläche (kein Scrollen)
  const FRONT = ['text', 'sync', 'guitar', 'rows', 'share'];
  const act = (it) => tile(String(it.short || it.quick || it.label).replace(/\s*…$/, ''), '', () => { s.close(); it.onClick?.(); }, 'pad-sq pad-act' + (it.destructive ? ' danger' : ''), it.icon);
  const all = items.filter((it) => it && it.section === undefined && !DUP().includes(it.label) && it.icon !== 'star');
  const front = FRONT.map((ic) => all.find((it) => it.icon === ic)).filter(Boolean).map(act);
  const rest = all.filter((it) => !FRONT.includes(it.icon)).map(act);
  const toolsT = tile(tr("Werkzeuge"), tr("Tempo, Tonart"), () => flip(true), 'pad-sq', 'grid');
  const main = h('div', { class: 'pad-page' },
    grid(lyrT, recT, front[0], front[1], front[2], front[3], front[4], toolsT));
  const tools = h('div', { class: 'pad-page', hidden: true },
    h('button', { class: 'pad-back', onClick: () => flip(false) }, icon('back', 'small'), tr("Werkzeuge")),
    grid(metroT, mini('−', tr("langsamer"), () => ctl.tempo(-1)), mini('+', tr("schneller"), () => ctl.tempo(1)), tapT,
      keyT, mini('♭', tr("tiefer"), () => ctl.semis(-1)), mini('♯', tr("höher"), () => ctl.semis(1)), ...rest));
  function flip(on) { main.hidden = on; tools.hidden = !on; haptic(); }
  const body = h('div', { class: 'pad-more' }, main, tools);
  function show() {
    let m = {};
    try { m = ctl.info(); } catch { /* egal */ }
    metroT.classList.toggle('on', !!m.metro);
    metroT.sub.textContent = m.metro ? tr("Stopp") : (m.bpm ? `${m.bpm} BPM` : tr("Start"));
    recT.classList.toggle('on', !!m.rec);
    recT.sub.textContent = m.rec ? tr("Stopp & sichern") : tr("starten");
    keyT.sub.textContent = m.semis ? `${m.semis > 0 ? '+' : ''}${m.semis} · ${tr("zurück")}` : tr("Original");
    lyrT.sub.textContent = m.lyrics ? tr("ausblenden") : tr("einblenden");
  }
  body.addEventListener('click', () => setTimeout(show, 450));
  show();
  const s = sheet({ title: title || tr("Mehr"), body, right: { label: tr("Fertig"), bold: true }, cls: 'pad-sheet' });
}

// Kopf beim Bearbeiten: Titel, eine Kachel „Details“ mit allem in einer Zeile, Schlagworte, Versionen, Notizen
export function padHead({ song, save, setTitle, details, versions, versionMenu }) {
  const title = h('input', { class: 'pad-input pad-input-title', value: song.title || '', placeholder: tr("Titel"), 'aria-label': tr("Titel"), enterkeyhint: 'done' });
  title.addEventListener('input', () => { song.title = title.value.trim() || tr("Ohne Titel"); setTitle(song.title); save(); });
  title.addEventListener('keydown', (e) => { if (e.key === 'Enter') title.blur(); });
  const inst = instrumentOf(song) === 'ukulele' ? tr("Ukulele") : tr("Gitarre");
  const sum = [inst, song.artist, ...metaParts(song).filter((p) => p !== tr("Ukulele")), song.play].filter(Boolean).join(' · ');
  const notes = h('textarea', { class: 'pad-notes', rows: 2, placeholder: tr("Tippen und schreiben …"), 'aria-label': tr("Notizen zum Song") });
  notes.value = song.notes || '';
  notes.addEventListener('input', () => { song.notes = notes.value; save(); });
  return h('div', { class: 'pad-head-ed' },
    title,
    h('button', { class: 'pad-tile pad-wide pad-details', onClick: details },
      h('span', { class: 'pad-tile-sub' }, tr("Künstler, Capo, Tempo, Stimmung …")), h('span', { class: 'pad-tile-label' }, sum), icon('chevron', 'small pad-chev')),
    h('div', { class: 'pad-tiles' },
      h('label', { class: 'pad-tile pad-note-tile' }, h('span', { class: 'pad-tile-sub' }, icon('note', 'small'), tr("Notizen")), notes),
      tile(tr("Versionen"), versions > 1 ? tr("{0} Fassungen", versions) : tr("nur diese"), versionMenu, 'pad-act', 'rows')));
}

// ---------- Editor im Controller-Design ----------
// Derselbe Editor wie sonst (Kopf, Versionen, Schlagworte, Griffe, Fotos, Menüs, Rückgängig), nur die Abschnitte
// sind einfacher: Akkorde als große Chips mit Akkord-Tastatur, Anschlag und ×n direkt darunter.
// Tabs, Anschlagmuster und Notizen nutzen die normalen Bausteine aus editor.js (E.blockEl).
const ROOTS = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const QUALS = [['', 'Dur'], ['m', 'm'], ['7', '7'], ['m7', 'm7'], ['maj7', 'maj7'], ['sus2', 'sus2'], ['sus4', 'sus4'], ['add9', 'add9'], ['dim', 'dim']];

export function padSections(E) {
  const { song, save, render } = E;
  const chipMenu = (sec, b, j) => {
    const it = b.items[j];
    actionSheet(it.name, [
      { label: tr("Ändern"), quick: tr("Ändern"), icon: 'pencil', onClick: () => openChordPad({ song, block: b, title: sec.name, save, onClose: render, replace: j }) },
      j > 0 && { label: tr("Nach links"), quick: tr("Links"), icon: 'left', onClick: () => { b.items.splice(j - 1, 0, ...b.items.splice(j, 1)); save(); render(); } },
      j < b.items.length - 1 && { label: tr("Nach rechts"), quick: tr("Rechts"), icon: 'right', onClick: () => { b.items.splice(j + 1, 0, ...b.items.splice(j, 1)); save(); render(); } },
      { label: tr("Länge, Griff & mehr …"), icon: 'grid', onClick: () => E.editBlock(b) },
      { label: tr("Akkord löschen"), icon: 'trash', destructive: true, onClick: () => { b.items.splice(j, 1); save(); render(); } },
    ]);
  };
  const chordsEl = (sec, b, bi) => {
    // Ausführliche Akkordeingabe (Längen, Griffe, Text) läuft wie gewohnt im normalen Baustein
    if (E.editingId() === b.id) return E.blockEl(sec, b, bi);
    const rep = b.repeat > 1 ? b.repeat : 1;
    const play = h('input', { class: 'pad-play', placeholder: tr("Anschlag, z. B. D DU UDU"), value: b.play || '', autocapitalize: 'characters', autocomplete: 'off', onInput: () => { b.play = play.value; save(); } });
    return h('div', { class: 'pad-blk', 'data-block': b.id },
      b.name && h('div', { class: 'pad-blk-name' }, b.name),
      h('div', { class: 'pad-chips' },
        ...b.items.map((it, j) => h('button', { class: 'pad-chip', onClick: () => chipMenu(sec, b, j) }, it.name)),
        h('button', { class: 'pad-chip pad-chip-add', onClick: () => openChordPad({ song, block: b, title: sec.name, save, onClose: render }) }, icon('plus', 'small'), tr("Akkorde"))),
      h('div', { class: 'pad-blk-row' }, play,
        h('button', { class: 'pad-rep' + (rep > 1 ? ' on' : ''), 'aria-label': tr("Wiederholen"), onClick: () => { const n = rep >= 4 ? 1 : rep + 1; if (n > 1) b.repeat = n; else delete b.repeat; save(); render(); } }, '×' + rep),
        h('button', { class: 'pad-round small', 'aria-label': tr("Akkordfolge: Optionen"), onClick: () => E.blockMenu(sec, b, bi) }, icon('more', 'small'))));
  };
  const addMenu = (sec) => actionSheet(tr("Zu „{0}“ hinzufügen", sec.name), [
    { label: tr("Akkorde"), quick: tr("Akkorde"), icon: 'guitar', onClick: () => { const b = newBlock('chords', { items: [] }); sec.blocks.push(b); save(); render(); openChordPad({ song, block: b, title: sec.name, save, onClose: render }); } },
    { label: tr("Tab"), quick: tr("Tab"), icon: 'strings', onClick: () => E.addBlock(sec, 'tab') },
    { label: tr("Notiz"), quick: tr("Notiz"), icon: 'note', onClick: () => E.addBlock(sec, 'notes') },
    { label: tr("Anschlagmuster"), quick: tr("Anschlag"), icon: 'wave', onClick: () => E.addBlock(sec, 'strum') },
    E.paste && { label: tr("Kopiertes einfügen"), icon: 'paste', onClick: () => E.paste(sec) },
  ]);
  const secs = song.sections.map((sec, i) => {
    const folded = E.collapsed(sec);
    return h('section', { class: 'pad-sec' + (folded ? ' collapsed' : ''), 'data-sec': sec.id, 'data-kind': sectionKind(sec.name) },
      h('div', { class: 'pad-sec-head' },
        h('button', { class: 'pad-sec-name', onClick: () => E.rename(sec) }, sec.name || tr("Abschnitt")),
        h('button', { class: 'pad-round small', 'aria-label': tr("Optionen für {0}", sec.name), onClick: () => E.sectionMenu(sec, i) }, icon('more', 'small'))),
      [
        ...sec.blocks.map((b, bi) => (b.type === 'chords' ? chordsEl(sec, b, bi) : h('div', { class: 'pad-blk pad-blk-other' }, E.blockEl(sec, b, bi)))),
        h('button', { class: 'pad-add-el', onClick: () => addMenu(sec) }, icon('plus', 'small'), sec.blocks.length ? tr("Element") : tr("Akkorde, Tab oder Notiz"))]);
  });
  return h('div', { class: 'pad-secs' }, secs);
}

// Akkord-Tastatur: Grundton tippen fügt ihn an, danach macht m, 7 … daraus Am, A7 …
// Mit replace: ersetzt genau diesen Akkord und schließt sich danach.
export function openChordPad({ song, block: b, title, save, onClose, replace = null }) {
  const inst = instrumentOf(song);
  let lastRoot = null, cur = replace;
  const show = h('div', { class: 'pad-cp-show' });
  const grip = h('div', { class: 'pad-cp-grip' });
  const curIdx = () => (cur != null ? cur : b.items.length - 1);
  const drawShow = () => {
    show.replaceChildren(...b.items.map((it, j) => h('span', { class: 'pad-chip' + (j === curIdx() ? ' last' : '') }, it.name)));
    if (!b.items.length) show.append(h('span', { class: 'pad-hint' }, tr("Tippe Grundtöne, z. B. G, dann D …")));
    show.scrollTop = show.scrollHeight;
    const it = b.items[curIdx()];
    const ch = it && findChord(it.name, it.chordId, inst);
    grip.innerHTML = ch ? diagramSVG(ch) : '';
  };
  const add = (r) => {
    if (cur != null) { const it = b.items[cur]; it.name = r; delete it.chordId; }
    else b.items.push(newChordItem(r));
    lastRoot = r; save(); drawShow();
  };
  const qual = (q) => {
    const it = b.items[curIdx()];
    if (!it) return;
    const root = lastRoot || (it.name.match(/^[A-G][#b]?/) || [it.name])[0];
    it.name = root + q; delete it.chordId; lastRoot = root; save(); drawShow();
  };
  const key = (l, fn, cls = '') => h('button', { class: 'pad-key ' + cls, onClick: () => { haptic(); fn(); } }, l);
  const body = h('div', { class: 'pad-cp' },
    h('div', { class: 'pad-cp-top' }, show, grip),
    h('div', { class: 'pad-keys pad-roots' }, ROOTS.map((r) => key(r, () => add(r), r.length > 1 ? 'acc' : ''))),
    h('div', { class: 'pad-keys pad-quals' }, QUALS.map(([q, l]) => key(q ? l : tr("Dur"), () => qual(q), 'q'))),
    h('div', { class: 'pad-keys pad-cp-act' },
      cur == null && key('⌫ ' + tr("Löschen"), () => { b.items.pop(); lastRoot = null; save(); drawShow(); }, 'wide'),
      key(tr("Fertig"), () => cp.close(), 'wide pad-primary' + (cur != null ? ' span2' : ''))));
  drawShow();
  const cp = sheet({ title: replace != null ? tr("Akkord ändern") : title, body, cls: 'pad-sheet pad-cp-sheet', onClose });
}

// Song ansehen: Angaben und Schlagworte tauchen auf, solange man oben am Anfang nach unten zieht und hält
// (am PC: Maus über dem Titel). Loslassen – und sie sind wieder weg.
export function padPeek({ view, nav, isViewing, get }) {
  const peek = h('div', { class: 'pad-peek', 'aria-hidden': 'true' });
  view.append(peek);
  const atTop = () => [document.scrollingElement, view, ...view.querySelectorAll('main, .editor')].every((el) => !el || el.scrollTop <= 0);
  const show = () => {
    if (!isViewing() || peek.classList.contains('show')) return;
    const { info = [], tags = [] } = get() || {};
    if (!info.length && !tags.length) return;
    peek.replaceChildren(...info.map((t) => h('span', { class: 'pad-pill' }, t)), ...tags.map((t) => h('span', { class: 'pad-pill tag' }, icon('tag', 'small'), t)));
    // Links unter dem Titel, wie der Titel selbst linksbündig
    const tr0 = (nav.querySelector('.nav-title') || nav).getBoundingClientRect();
    peek.style.top = Math.round(nav.getBoundingClientRect().bottom + 6) + 'px';
    const left = Math.round(Math.max(8, tr0.left - 8));
    peek.style.left = left + 'px';
    peek.style.maxWidth = Math.min(640, window.innerWidth - left - 12) + 'px';
    peek.classList.add('show');
  };
  const hide = () => peek.classList.remove('show');
  let y0 = null;
  view.addEventListener('touchstart', (e) => { y0 = isViewing() && atTop() ? e.touches[0].clientY : null; }, { passive: true });
  view.addEventListener('touchmove', (e) => { if (y0 != null && e.touches[0].clientY - y0 > 50) show(); }, { passive: true });
  for (const ev of ['touchend', 'touchcancel']) view.addEventListener(ev, () => { y0 = null; hide(); }, { passive: true });
  const t = nav.querySelector('.nav-title');
  t?.addEventListener('mouseenter', show);
  t?.addEventListener('mouseleave', hide);
  return { show, hide };
}
