// Plekto © 2026 Mads (github.com/Mads000). Alle Rechte vorbehalten, siehe LICENSE.
// Spielmodus (Test): zweite Song-Ansicht für Abstand (Handy ca. 1 m entfernt).
// Akkorde als Raster mit gleich breiten Feldern und großer Schrift, Anschlag groß, Griffe eingeklappt.
// Die bisherige Ansicht bleibt Standard.
// Zustand nur auf diesem Gerät (localStorage „gn-playmode“), nicht in Backup, Sync oder Cloud.
// { on, start (ms), kept, old (im Song kurz zur alten Ansicht gewechselt) }
import { tr } from './i18n.js';
import { h, dialog, anyOverlayOpen, isSorell } from './ui.js';
import { findChord } from './chords.js';
import { durLabel } from './progression.js';

const KEY = 'gn-playmode';
const DAY = 864e5;
export const TEST_DAYS = 7;

function load() { try { return JSON.parse(localStorage.getItem(KEY) || 'null') || { on: false }; } catch { return { on: false }; } }
function save(s) { try { if (s.on) localStorage.setItem(KEY, JSON.stringify(s)); else localStorage.removeItem(KEY); } catch { /* egal */ } }

export const pmOn = () => !!load().on;
// Im Song gerade die neue Ansicht? (Schalter an und nicht über das Song-Menü zur alten gewechselt)
export const pmActive = () => { const s = load(); return !!s.on && !s.old; };
export const pmKept = () => !!load().kept;
export function setPmOn(on) { save(on ? { on: true, start: Date.now(), kept: false } : { on: false }); }
export function setPmOld(old) { const s = load(); if (!s.on) return; if (old) s.old = true; else delete s.old; save(s); }

// Resttage der Testzeit: Tag 1 → 7, Tag 7 → 1, danach 0
export function pmDaysLeft(now = Date.now()) {
  const s = load();
  if (!s.on || s.kept) return null;
  return Math.max(0, TEST_DAYS - Math.floor((now - (s.start || now)) / DAY));
}
export const pmLabel = () => (pmKept() ? tr("Spielmodus") : tr("Spielmodus (Test)"));
export function pmSub() {
  const left = pmDaysLeft();
  if (!pmOn() || left == null) return pmKept() ? tr("Große Akkorde für Abstand") : tr("Neue Ansicht, 7 Tage testen");
  if (left <= 0) return tr("Testzeit vorbei");
  return left === 1 ? tr("Test läuft, noch 1 Tag") : tr("Test läuft, noch {0} Tage", left);
}

// Nach 7 Tagen einmal fragen, nur in der Songliste. Ohne Antwort bleibt alles, wie es ist (nächster Start fragt wieder).
let asked = false;
export async function pmAskIfDue() {
  if (asked || !pmOn() || pmKept() || pmDaysLeft() > 0) return;
  if (/^#\/(song|set)\//.test(location.hash) || !document.querySelector('.library-view') || anyOverlayOpen()) return;
  asked = true;
  const v = await dialog({
    title: tr("Spielmodus behalten?"),
    message: tr("Du testest die neue Spielansicht seit 7 Tagen. Wie soll es weitergehen?"),
    stacked: true,
    buttons: [
      { label: tr("Behalten"), value: 'keep', style: 'bold' },
      { label: tr("Noch eine Woche"), value: 'week' },
      { label: tr("Zurück zur alten Ansicht"), value: 'back' },
    ],
  });
  if (v === 'keep') { const s = load(); s.kept = true; delete s.start; delete s.old; save(s); }
  else if (v === 'week') { const s = load(); s.start = Date.now(); save(s); }
  else if (v === 'back') setPmOn(false);
}

// Griffbilder: zu Beginn eingeklappt, gilt bis die App geschlossen wird
let gripsOpen = false;
export const pmGripsOpen = () => gripsOpen;
export function pmGripsButton(names, onToggle) {
  return h('button', { class: 'pm-grips-btn' + (gripsOpen ? ' open' : ''), 'aria-expanded': String(gripsOpen), onClick: (e) => { e.stopPropagation(); gripsOpen = !gripsOpen; onToggle(); } },
    h('span', { class: 'pm-grips-cap' }, gripsOpen ? tr("Griffe ausblenden") : tr("Griffe")),
    !gripsOpen && h('span', { class: 'pm-grips-names' }, names.join('  ')));
}

// Ein Hinweis ist ein Anschlagmuster, wenn er nur aus Schlagzeichen besteht (D, U, X, H, M, Pfeile, Pausen, Akzente)
const STRUM_RE = /^[\sDUXHMdu↓↑\-–—.·_>|/()x×0-9]+$/;
export const isStrum = (s) => !!s && STRUM_RE.test(s) && /[DUdu↓↑]/.test(s);

// Akkordfolge als Raster: ein Feld pro Akkord, gleich breit; Breite richtet sich nach dem längsten Namen
export function pmProgression(block, inst = 'guitar', labels = null, { repInHead = false } = {}) {
  const notes = block.items.map((it) => String(it.note || '').trim());
  let common = String(block.play || '').trim();
  // Alle Akkorde mit demselben Anschlag: einmal groß oben statt in jedem Feld
  if (!common && notes.length > 1 && notes.every((n) => n && n === notes[0] && isStrum(n))) common = notes[0];
  let longest = 1;
  const cells = block.items.map((it, i) => {
    const ch = findChord(it.name, it.chordId, inst);
    const label = (ch && labels?.get(ch.id)) || it.name;
    const m = label.match(/^(.*) \((\d+)\)$/);
    const name = m ? m[1] : label;
    longest = Math.max(longest, name.length + (m ? 1 : 0));
    const note = notes[i] && notes[i] !== common ? notes[i] : '';
    const strum = isStrum(note);
    const dur = durLabel(it.dur);
    // Lange Hinweise bekommen mehr Platz statt abgeschnitten oder mitten im Wort getrennt zu werden
    const word = Math.max(0, ...note.split(/\s+/).map((w) => w.length));
    const wide = !strum && note.length > 30 ? ' pm-full' : !strum && (note.length > 14 || word > 7) ? ' pm-span2' : '';
    return h('div', { class: 'pm-cell' + wide },
      h('span', { class: 'prog-chord pm-chord' + (ch ? '' : ' nodiagram'), 'data-name': it.name, 'data-chord': ch?.id || null },
        h('b', null, name, m && h('sup', { class: 'prog-var', 'aria-label': tr("Variante {0}", m[2]) }, m[2]))),
      (dur || it.rep > 1) && h('span', { class: 'pm-meta' }, dur && h('span', { class: 'pm-dur' }, dur), it.rep > 1 && h('span', { class: 'repeat-badge' }, '×' + it.rep)),
      note && h('span', { class: strum ? 'pm-strum' : 'pm-hint' }, note));
  });
  const rep = block.repeat > 1 && !repInHead;
  return h('div', { class: 'pm-prog' },
    block.name && h('div', { class: 'prog-name' }, block.name),
    (common || rep) && h('div', { class: 'pm-head' }, common && h('span', { class: 'pm-play' }, common), rep && h('span', { class: 'repeat-badge' }, '×' + block.repeat)),
    h('div', { class: 'pm-grid', 'data-n': longest }, cells));
}

// Raster gleichmäßig: im ganzen Song gleich viele Felder pro Reihe. Maßgeblich ist der längste Akkordname des Songs.
// Erst wird die Schrift verkleinert (bis 80 %), reicht das nicht, gibt es eine Spalte weniger. Höchstens 4 (schmal) bzw. 8.
export function pmFit(root) {
  const fit = () => {
    const grids = [...root.querySelectorAll('.pm-grid')];
    if (!grids.length) return;
    const n = Math.max(1, ...grids.map((g) => Number(g.dataset.n) || 1));
    for (const g of grids) {
      const w = g.clientWidth;
      if (!w) continue;
      const base = parseFloat(getComputedStyle(g).fontSize) || 32;
      const max = w >= 560 ? 8 : 4;
      let cols = 1, fs = Math.min(base, (w - 22) / (n * 0.6));
      for (let c = max; c >= 1; c--) {
        const f = (w / c - 22) / (n * 0.6);
        if (f >= base * 0.8 || c === 1) { cols = c; fs = Math.min(base, f); break; }
      }
      g.style.setProperty('--pm-cols', cols);
      g.style.setProperty('--pm-fit', `${Math.floor(fs)}px`);
      g.classList.toggle('pm-one', cols < 2);
    }
  };
  if (typeof ResizeObserver === 'function') {
    const ro = new ResizeObserver(() => { if (!root.isConnected) { ro.disconnect(); return; } fit(); });
    ro.observe(root);
  }
  requestAnimationFrame(fit);
  return root;
}
