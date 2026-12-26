// Plekto © 2026 Mads (github.com/Mads000). Alle Rechte vorbehalten, siehe LICENSE.
// Controller-Design (Standard ab 1.59.83, abschaltbar): Die Handy-App im Stil der Fernbedienung (js/remote.js). Alle Seiten und Funktionen
// bleiben, sie bekommen nur durchgehend den Kachel-Look (styles/pad.css). Dazu im Song eine Steuerleiste unten
// und ein einfacher Editor mit Akkord-Tastatur. Abschalten: Einstellungen → Darstellung → Controller-Design.
// Zustand nur auf diesem Gerät (localStorage „gn-pad“), nicht in Backup, Sync oder Cloud.
import { tr } from './i18n.js';
import { h, icon, sheet, actionSheet, haptic } from './ui.js';
import { newBlock, newChordItem, sectionKind, instrumentOf, metaParts } from './songs.js';
import { coverLookOn } from './cover.js';
import { findChord, diagramSVG, chordLabels, songChordList, linkChord } from './chords.js';
import { pickVariant } from './progression.js';

const KEY = 'gn-pad';
try { localStorage.removeItem('gn-playmode'); } catch { /* alter Test (Spielmodus) ist vorbei */ }

// Ab 1.59.83 ist das Controller-Design Standard. Wer es ausschaltet, bekommt das bisherige Design ({ on: false }).
function load() { try { return JSON.parse(localStorage.getItem(KEY) || 'null') || { on: true }; } catch { return { on: true }; } }
function save(s) { try { localStorage.setItem(KEY, JSON.stringify({ on: !!s.on })); } catch { /* egal */ } }

export const padOn = () => !!load().on;
export const padActive = () => padOn();
export function applyPadAttr() { document.documentElement.toggleAttribute('data-pad', padActive()); }
export function setPadOn(on) { save({ on }); applyPadAttr(); }
applyPadAttr();

export const padLabel = () => tr("Controller-Design");
export const padSub = () => (padOn() ? tr("Kachel-Look, aus = bisheriges Design") : tr("Aus: bisheriges Design"));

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
const DUP = () => [tr("Metronom"), tr("Aufnehmen beim Spielen"), tr("Songtext einblenden"), tr("Songtext ausblenden"), tr("Cover-Design einschalten"), tr("Cover-Design ausschalten")];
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
  const covT = tile(tr("Cover-Design"), '', () => { s.close(); ctl.cover(); }, 'pad-wide pad-cover' + (coverLookOn() ? ' on' : ''), 'photo');
  covT.sub.textContent = coverLookOn() ? tr("an für alle Songs, tippen zum Ausschalten") : tr("Farbverlauf aus dem Cover für alle Songs");
  const main = h('div', { class: 'pad-page' }, covT,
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
  const inst = instrumentOf(song), labels = chordLabels(song, inst);
  const chipMenu = (sec, b, j) => {
    const it = b.items[j];
    actionSheet(it.name, [
      { label: tr("Ändern"), quick: tr("Ändern"), icon: 'pencil', onClick: () => openChordPad({ song, block: b, title: sec.name, save, onClose: render, replace: j }) },
      { label: tr("Griff wählen"), quick: tr("Griff"), icon: 'grid', onClick: () => pickVariant(it, song, inst, () => { save(); render(); }) },
      j > 0 && { label: tr("Nach links"), quick: tr("Links"), icon: 'left', onClick: () => { b.items.splice(j - 1, 0, ...b.items.splice(j, 1)); save(); render(); } },
      j < b.items.length - 1 && { label: tr("Nach rechts"), quick: tr("Rechts"), icon: 'right', onClick: () => { b.items.splice(j + 1, 0, ...b.items.splice(j, 1)); save(); render(); } },
      { label: tr("Länge, Spielweise & mehr …"), icon: 'clock', onClick: () => E.editBlock(b) },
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
        ...b.items.map((it, j) => h('button', { class: 'pad-chip', onClick: () => chipMenu(sec, b, j) }, ...chipName(it, labels, inst))),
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

// Akkordname auf dem Chip; bei mehreren Griffen gleichen Namens mit kleiner Nummer wie in der Song-Ansicht
function chipName(it, labels, inst) {
  const ch = findChord(it.name, it.chordId, inst);
  const m = ((ch && labels.get(ch.id)) || '').match(/ \((\d+)\)$/);
  return m ? [it.name, h('sup', { class: 'prog-var', 'aria-label': tr("Variante {0}", m[1]) }, m[1])] : [it.name];
}

// Akkord-Tastatur: Grundton tippen fügt ihn an, danach macht m, 7 … daraus Am, A7 …
// Mit replace: ersetzt genau diesen Akkord und schließt sich danach.
export function openChordPad({ song, block: b, title, save, onClose, replace = null }) {
  const inst = instrumentOf(song);
  let lastRoot = null, cur = replace;
  const show = h('div', { class: 'pad-cp-show' });
  const grip = h('button', { class: 'pad-cp-grip', 'aria-label': tr("Griff wählen"), title: tr("Griff wählen"), onClick: () => {
    const it = b.items[curIdx()];
    if (it) pickVariant(it, song, inst, () => { save(); drawShow(); });
  } });
  const curIdx = () => (cur != null ? cur : b.items.length - 1);
  // Griffe des Songs zum direkten Antippen; Reihenfolge bleibt stehen, solange die Tastatur offen ist
  const own = h('div', { class: 'pad-cp-own', role: 'group', 'aria-label': tr("Griffe im Song") });
  const order = songChordList(song, inst).map((x) => x.ch.id);
  const drawOwn = (labels) => {
    const list = songChordList(song, inst);
    for (const x of list) if (!order.includes(x.ch.id)) order.push(x.ch.id);
    own.replaceChildren(...order.map((id) => list.find((x) => x.ch.id === id)).filter(Boolean).map((x) => h('button', {
      class: 'pad-chip', onClick: () => { haptic(); addGrip(x.ch); },
    }, ...chipName({ name: x.name, chordId: x.ch.id }, labels, inst))));
    own.hidden = !own.childElementCount;
  };
  const addGrip = (ch) => {
    let it = b.items[cur];
    if (cur == null) b.items.push(it = newChordItem(ch.name));
    linkChord(it, ch);
    lastRoot = null; save(); drawShow();
  };
  const drawShow = () => {
    const labels = chordLabels(song, inst);
    drawOwn(labels);
    show.replaceChildren(...b.items.map((it, j) => h('span', { class: 'pad-chip' + (j === curIdx() ? ' last' : '') }, ...chipName(it, labels, inst))));
    if (!b.items.length) show.append(h('span', { class: 'pad-hint' }, tr("Tippe Grundtöne, z. B. G, dann D …")));
    show.scrollTop = show.scrollHeight;
    const it = b.items[curIdx()];
    const ch = it && findChord(it.name, it.chordId, inst);
    grip.innerHTML = ch ? diagramSVG(ch) : '';
    grip.append(h('span', { class: 'pad-cp-griplbl' }, tr("Griff wählen")));
    grip.hidden = !it;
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
    own,
    h('div', { class: 'pad-keys pad-roots' }, ROOTS.map((r) => key(r, () => add(r), r.length > 1 ? 'acc' : ''))),
    h('div', { class: 'pad-keys pad-quals' }, QUALS.map(([q, l]) => key(q ? l : tr("Dur"), () => qual(q), 'q'))),
    h('div', { class: 'pad-keys pad-cp-act' },
      cur == null && key('⌫ ' + tr("Löschen"), () => { b.items.pop(); lastRoot = null; save(); drawShow(); }, 'wide'),
      key(tr("Fertig"), () => cp.close(), 'wide pad-primary' + (cur != null ? ' span2' : ''))));
  drawShow();
  const cp = sheet({ title: replace != null ? tr("Akkord ändern") : title, body, cls: 'pad-sheet pad-cp-sheet', onClose });
}

// Song ansehen: Zieht man oben am Anfang nach unten, bleibt die Kopfleiste stehen, Griffe und Abschnitte rutschen
// nach unten und darüber erscheinen Angaben und Schlagworte (wie früher unter dem Titel). Loslassen: alles gleitet
// von selbst wieder hoch. Am PC: Maus über dem Titel.
export function padPeek({ view, nav, main, isViewing, get }) {
  const peek = h('div', { class: 'pad-peek', 'aria-hidden': 'true' });
  view.append(peek);
  const atTop = () => view.scrollTop <= 0;
  let full = 0; // Höhe, die die Angaben brauchen
  const fill = () => {
    const { info = [], tags = [] } = get() || {};
    if (!info.length && !tags.length) return false;
    peek.replaceChildren(...info.map((t) => h('span', { class: 'pad-pill' }, t)), ...tags.map((t) => h('span', { class: 'pad-pill tag' }, icon('tag', 'small'), t)));
    const nb = nav.getBoundingClientRect(), vb = view.getBoundingClientRect();
    // Am PC direkt unter dem Titel, sonst linksbündig mit Griffen und Abschnitten
    const cl = (view.matches('.cols-fixed') && nav.querySelector('.nav-title') || main.querySelector('.sv-chords-wrap, .sv-sec') || main).getBoundingClientRect();
    const z = vb.width / view.offsetWidth || 1; // App-Größe (CSS-zoom): gemessene Werte zurückrechnen
    const left = Math.round(Math.max(12, (cl.left - vb.left) / z));
    Object.assign(peek.style, { top: Math.round((nb.bottom - vb.top) / z + 4) + 'px', left: left + 'px', maxWidth: Math.min(640, vb.width / z - left - 12) + 'px' });
    full = peek.offsetHeight + 16;
    return true;
  };
  const set = (y, anim) => {
    main.style.transition = peek.style.transition = anim ? 'transform .45s cubic-bezier(.2,.8,.2,1), opacity .3s ease' : 'none';
    main.style.transform = y ? `translateY(${y}px)` : '';
    peek.style.opacity = full ? String(Math.min(1, y / full)) : '0';
    peek.classList.toggle('show', y > 0);
  };
  const show = () => { if (isViewing() && atTop() && fill()) set(full, true); };
  const hide = () => set(0, true);
  let y0 = null, pulling = false;
  view.addEventListener('touchstart', (e) => { y0 = isViewing() && atTop() ? e.touches[0].clientY : null; pulling = false; }, { passive: true });
  view.addEventListener('touchmove', (e) => {
    if (y0 == null) return;
    const dy = e.touches[0].clientY - y0;
    if (dy <= 0 && !pulling) { y0 = null; return; }
    if (!pulling) { if (!fill()) { y0 = null; return; } pulling = true; }
    e.preventDefault(); // kein Gummiband der ganzen Seite: die Kopfleiste bleibt stehen
    // Bis die Angaben ganz zu sehen sind, folgt der Inhalt dem Finger, danach nur noch zäh
    const y = Math.max(0, dy * 0.6);
    set(y <= full ? y : full + (y - full) * 0.25, false);
  }, { passive: false });
  for (const ev of ['touchend', 'touchcancel']) view.addEventListener(ev, () => { if (pulling) hide(); y0 = null; pulling = false; }, { passive: true });
  const t = nav.querySelector('.nav-title');
  t?.addEventListener('mouseenter', show);
  t?.addEventListener('mouseleave', hide);
  return { show, hide };
}
