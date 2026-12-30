// Plekto © 2026 Mads (github.com/Mads000). Alle Rechte vorbehalten, siehe LICENSE.
// Hilfen beim Spielen in der Song-Ansicht:
// - Antippen blättert weiter (eine Seite bzw. bis zum nächsten Abschnitt), mit kurzer „weiter“-Linie
// - Abschnittsname klebt oben, mit Schatten und Fortschrittsbalken, solange man mitten im Abschnitt ist
// - Songtext als eigene, für sich scrollende Spalte rechts (PC und Handy quer), sonst unten
// Aus editor.js ausgelagert; die Werte des Editors kommen als Funktionen herein, damit sie immer aktuell sind.
import { tr } from './i18n.js';
import { h, haptic } from './ui.js';

// Fensterhöhe in den Einheiten der Seite (am PC verkleinert CSS-zoom die App)
const vpH = () => window.innerHeight / (parseFloat(document.documentElement.style.zoom) || 1);

const LINES = '.pl-row, .pl-chord, .pl-note, .tab-row, .lyr-line, .cl-line, .cl-gap, .prog-play, .prog-name, .sv-text, .sv-block';
// Blättern per Tipp: ruhiges, sichtbares Scrollen (langsamer als das Browser-„smooth“), damit das Auge folgen kann.
// Berührt man den Bildschirm oder dreht am Mausrad, hört es sofort auf.
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
// Am PC verkleinert CSS-zoom die App: Abstände aus getBoundingClientRect sind dann kleiner als scrollTop-Pixel
const zoomOf = () => parseFloat(document.documentElement.style.zoom) || 1;
const glideRect = (el, dy) => glide(el, dy / zoomOf());
function glide(el, dy, ms = Math.min(1000, Math.max(650, 450 + Math.abs(dy) * 0.6))) {
  if (!el || !dy) return;
  if (reduced()) { el.scrollTop += dy; return; }
  el._glide?.();
  const from = el.scrollTop, max = el.scrollHeight - el.clientHeight;
  const to = Math.max(0, Math.min(max, from + dy));
  const prev = el.style.scrollBehavior;
  el.style.scrollBehavior = 'auto';
  let raf = 0, t0 = 0;
  const stop = () => { cancelAnimationFrame(raf); el.style.scrollBehavior = prev; el.removeEventListener('touchstart', stop); el.removeEventListener('wheel', stop); el._glide = null; };
  el.addEventListener('touchstart', stop, { passive: true });
  el.addEventListener('wheel', stop, { passive: true });
  el._glide = stop;
  const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
  const step = (now) => {
    if (!t0) t0 = now;
    const k = Math.min(1, (now - t0) / ms);
    el.scrollTop = from + (to - from) * ease(k);
    if (k < 1) raf = requestAnimationFrame(step); else stop();
  };
  raf = requestAnimationFrame(step);
}

export function setupPlayAids({ view, main, nav, jump, isViewing, tapNext, jumpOffset }) {
  // Mitten im Abschnitt? Klebt der Abschnittsname oben, bekommt er einen Schatten und darunter einen
  // Fortschrittsbalken, wie weit man im Abschnitt schon ist. Am Anfang des Abschnitts ist beides weg.
  let stuckRaf = 0;
  // Griffe zum Abschnitt: Am Anfang ist nichts blass. Tippt man in einen Abschnitt (oder springt über die
  // Abschnittsleiste hin), werden die Griffbilder blasser, die dieser Abschnitt nicht braucht.
  // Es gilt immer der zuletzt angetippte Abschnitt, Scrollen allein ändert nichts.
  let gripIdx = null;
  function markGrips() {
    const cards = main.querySelectorAll('.sv-chords .chord-card.mini[data-name]');
    const sec = gripIdx == null ? null : main.querySelector(`.sv-sec[data-idx="${gripIdx}"]`);
    const names = new Set([...(sec?.querySelectorAll('[data-name]') || [])].map((x) => x.dataset.name));
    const any = [...cards].some((c) => names.has(c.dataset.name));
    for (const c of cards) c.classList.toggle('dim', any && !names.has(c.dataset.name));
  }
  function pickGrips(sec) {
    if (!sec?.classList.contains('sv-sec') || sec.dataset.idx == null) return;
    gripIdx = sec.dataset.idx;
    markGrips();
  }

  function markStuck() {
    stuckRaf = 0;
    if (!isViewing()) return;
    const line = view.getBoundingClientRect().top + jumpOffset() - 10;
    for (const sec of main.querySelectorAll('.sv-sec, .sv-lyrics')) {
      const head = sec.querySelector(':scope > .sv-sec-name, :scope > .lyr-cap');
      if (!head) continue;
      const r = sec.getBoundingClientRect();
      const col = sec.closest('.sv-colscroll');
      const at = col ? col.getBoundingClientRect().top + 1 : line; // in Spalten klebt der Name oben an der Spalte
      // Songtext als eigene Spalte (scrollt für sich): Schatten, sobald er gescrollt ist
      const own = sec.classList.contains('sv-lyrics') && sec.scrollHeight > sec.clientHeight + 1 && getComputedStyle(sec).overflowY !== 'visible';
      const stuck = own ? sec.scrollTop > 2 : r.top < at - 2 && r.bottom > at + head.offsetHeight;
      head.classList.toggle('stuck', stuck);
      // Schatten folgt dem Scrollen: blendet am Anfang weich ein und vor dem Ende des Abschnitts weich aus
      if (stuck && !own) head.style.setProperty('--stuck-k', Math.max(0, Math.min(1, (at - r.top) / 28, (r.bottom - at - head.offsetHeight) / 36)).toFixed(3));
      else head.style.removeProperty('--stuck-k');
      if (stuck) head.style.setProperty('--sec-prog', Math.min(1, (at - r.top) / Math.max(1, r.height - head.offsetHeight)).toFixed(3));
    }
  }
  view.addEventListener('scroll', () => { if (!stuckRaf) stuckRaf = requestAnimationFrame(markStuck); }, { passive: true });
  // Auch eigene Scroller (Songtext daneben) melden sich – sonst stimmte der Schatten nur zufällig
  main.addEventListener('scroll', (e) => { if (e.target.classList?.contains('sv-lyrics') && !stuckRaf) stuckRaf = requestAnimationFrame(markStuck); }, { capture: true, passive: true });
  // Nach Song-Reihenfolge (in zwei Spalten weicht die Reihenfolge im Dokument davon ab)
  const secEls = () => [...main.querySelectorAll('.sv-sec')].sort((a, b) => a.dataset.idx - b.dataset.idx);
  main.addEventListener('click', (e) => { if (isViewing()) pickGrips(e.target.closest('.sv-sec')); });
  let force = false; // Fernbedienung: blättert auch, wenn „Antippen blättert“ aus ist
  main.addEventListener('click', (e) => {
    if (!isViewing() || !(tapNext() || force)) return;
    // Abschnittskopf: nur der Name klappt zu, der Rest der Leiste blättert weiter wie der Abschnitt
    const hit = e.target.closest('button, a, input, textarea, select, label, [role="button"], .chord-card, .sv-chords-wrap');
    if (hit && !(hit.classList.contains('sv-sec-name') && !e.target.closest('.sec-label, .sec-fold, .sec-bars, .sec-chev'))) return;
    if (String(window.getSelection?.() || '')) return;
    // Der Songtext unten blättert genauso wie ein Abschnitt
    const sec = e.target.closest('.sv-sec, .sv-lyrics');
    // Tipp daneben (zwischen den Abschnitten, Rand): blättert die Akkorde trotzdem weiter
    if (!sec) { if (!force) pageChords(); return; }
    // Am PC steht der Songtext rechts daneben und scrollt für sich: Tippen blättert nur dort
    if (lyricsSide(sec)) {
      // Wie bei den Akkorden: die erste Zeile, die unten abgeschnitten war, rückt nach oben unter „Songtext“,
      // darüber steht kurz die „weiter“-Linie
      const pr = sec.getBoundingClientRect();
      const cap = sec.querySelector(':scope > .lyr-cap')?.offsetHeight || 0;
      if (sec.scrollTop + sec.clientHeight >= sec.scrollHeight - 2) return;
      const lineTop = firstHiddenLine(sec, pr.bottom - 1);
      const target = pr.top + cap + 8;
      let step = Math.max(80, sec.clientHeight - cap - 40), markY = null;
      let lineEl = null;
      if (lineTop != null && lineTop - target > 40) { step = lineTop - target; markY = lineTop - 5; lineEl = hiddenEl; }
      haptic();
      if (lineEl) markLine(lineEl); else if (markY != null) showTapMark(markY - pr.top + sec.scrollTop, sec);
      glideRect(sec, step);
      return;
    }
    // Sichtbarer Bereich: unter Kopfleiste und fixierten Griffen, über der Abschnittsleiste.
    // In Spalten (Abschnitte nebeneinander) blättert nur die Spalte, in der getippt wurde.
    const col = sec.closest('.sv-colscroll');
    if (col) snapCols();
    const scroller = col || view;
    const vr = view.getBoundingClientRect();
    const cr = col?.getBoundingClientRect();
    const top = col ? cr.top : vr.top + jumpOffset();
    const bottom = col ? Math.min(cr.bottom, vr.bottom - (view.classList.contains('has-jump') ? jump.offsetHeight + 16 : 0)) : vr.bottom - (view.classList.contains('has-jump') ? jump.offsetHeight + 16 : 0);
    const r = sec.getBoundingClientRect();
    // Der Abschnittsname bleibt oben stehen (sticky) und verdeckt dort Platz
    const head = sec.querySelector(':scope > .sv-sec-name, :scope > .lyr-cap')?.offsetHeight || 0;
    const page = Math.max(80, bottom - top - head - 40);
    let step, markY = null, nextSec = null, lineEl = null;
    if (r.bottom > bottom + 2) {
      // Erste Zeile, die unten nicht mehr ganz zu sehen war (Akkordzeile, Tab-Zeile, Liedzeile).
      // Sie rückt direkt unter den Abschnittsnamen; die Linie „weiter“ steht genau darüber.
      const lineTop = firstHiddenLine(sec, bottom);
      const target = top + head + 8 - (col ? 0 : 0); // nach dem Blättern klebt der Abschnittsname oben
      if (lineTop != null && lineTop - target > 40) { step = lineTop - target; markY = lineTop - 5; lineEl = hiddenEl; }
      else { step = Math.min(r.bottom - bottom, page); markY = bottom; } // sehr hohe Zeile: eine Seite weiter
    } else {
      // Abschnitt ist ganz zu sehen: Der nächste rückt nach oben, damit weiteres Tippen nicht ins Leere geht
      const list = col ? [...col.querySelectorAll(':scope > .sv-sec')] : [...secEls(), ...[...main.querySelectorAll('.sv-lyrics')].filter((x) => !lyricsSide(x))];
      const next = list[list.indexOf(sec) + 1];
      // Ende der Spalte: weiter in der nächsten Spalte (Anfang nach oben, Abschnitt blinkt auf)
      if (!next) { if (col) toNextCol(col); return; }
      step = Math.min(next.getBoundingClientRect().top - top, page);
      nextSec = next;
    }
    // Schon ganz unten: in Spalten geht es rechts weiter, sonst nichts zu tun
    if (step < 4 || scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 2) { if (col) toNextCol(col); return; }
    haptic();
    // Der nächste Abschnitt rückt hoch: sein erster Akkord (bzw. seine erste Zeile) leuchtet blau, sonst blinkt der Abschnitt
    if (nextSec) { const first = firstLine(nextSec); if (first) markLine(first); else blink(nextSec); }
    if (lineEl) markLine(lineEl); // die Zeile, mit der es weitergeht, leuchtet kurz blau wie ein Textmarker
    else if (markY != null) { if (col) showTapMark(markY - cr.top + col.scrollTop, col); else showTapMark(markY - main.getBoundingClientRect().top); }
    glideRect(scroller, step);
  });
  // Abschnitt kurz aufblinken lassen (gleiche Animation wie beim Sprung über die Abschnittsleiste)
  function blink(el) { el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 1100); }
  function toNextCol(col) {
    const nextCol = col.nextElementSibling;
    const first = nextCol?.querySelector(':scope > .sv-sec');
    if (!first) return;
    haptic();
    nextCol.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    col.parentElement.dataset.lastCol = String([...col.parentElement.children].indexOf(nextCol));
    blink(first);
  }
  // Am PC: Leertaste oder Bild ↓ blättert wie ein Klick (mit „weiter“-Linie), ausgehend vom Abschnitt oben im Bild
  const onKey = (e) => {
    if (!view.isConnected) { document.removeEventListener('keydown', onKey); return; }
    if (!isViewing() || !tapNext() || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key !== ' ' && e.key !== 'PageDown') return;
    if (e.target.closest?.('input, textarea, select, [contenteditable], button, .sheet, dialog') || document.querySelector('.sheet-backdrop, .sheet.open')) return;
    if (pageChords()) e.preventDefault();
  };
  document.addEventListener('keydown', onKey);
  // Akkorde eine Seite weiter, ausgehend vom Abschnitt oben im Bild (Leertaste, Fernbedienung)
  function pageChords() {
    const vr = view.getBoundingClientRect();
    const y = vr.top + jumpOffset() + 30;
    const list = secEls();
    const sec = list.find((x) => { const r = x.getBoundingClientRect(); return r.top <= y && r.bottom > y; }) || list.find((x) => x.getBoundingClientRect().top > y);
    if (!sec) return false;
    click(sec);
    return true;
  }
  const click = (el) => { force = true; try { el.dispatchEvent(new MouseEvent('click', { bubbles: true })); } finally { force = false; } };
  // Fernbedienung: Songtext weiter (eigene Spalte oder unten), Akkorde zurück, alles nach oben
  const smooth = () => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth');
  function pageLyrics() {
    const lyr = main.querySelector('.sv-lyrics');
    if (!lyr) return false;
    if (lyricsSide(lyr)) { click(lyr); return true; }
    const vr = view.getBoundingClientRect();
    if (lyr.getBoundingClientRect().top > vr.bottom - 80) { glideRect(view, lyr.getBoundingClientRect().top - vr.top - jumpOffset()); return true; }
    click(lyr);
    return true;
  }
  function pageBack() {
    const col = main.querySelector('.sv-colscroll');
    const scroller = view.classList.contains('cols-fixed') && col ? [...main.querySelectorAll('.sv-colscroll')].find((c) => c.scrollTop > 0) || col : view;
    glide(scroller, -Math.max(80, scroller.clientHeight * 0.6));
  }
  // Fernbedienung: der Abschnitt, der gerade oben steht, mit seinen Griffbildern (fürs Handy)
  function currentGrips() {
    if (!isViewing()) return null;
    const box = main.querySelector('.song-view .sv-secs.cols');
    let list = secEls(), lim = view.getBoundingClientRect().top + jumpOffset() + 40;
    if (box && view.classList.contains('cols-fixed')) {
      const col = box.children[Number(box.dataset.lastCol || 0)] || box.firstChild;
      list = [...col.querySelectorAll(':scope > .sv-sec')];
      lim = col.getBoundingClientRect().top + 40;
    }
    let sec = list[0];
    for (const el of list) if (el.getBoundingClientRect().top <= lim) sec = el;
    if (!sec) return null;
    const cards = new Map([...main.querySelectorAll('.sv-chords .chord-card.mini[data-name]')].map((c) => [c.dataset.name, c.innerHTML]));
    const names = [...new Set([...sec.querySelectorAll('[data-name]')].map((x) => x.dataset.name))].filter((n) => cards.has(n));
    return { idx: sec.dataset.idx, name: (sec.querySelector('.sec-label') || sec.querySelector('.sv-sec-name'))?.textContent.trim() || '', play: [sec.querySelector('.sec-info')?.textContent.trim(), sec.querySelector('.sec-rep')?.textContent.trim()].filter(Boolean).join('  '), grips: names.map((n) => cards.get(n)) };
  }
  function toTop() {
    for (const el of [view, ...main.querySelectorAll('.sv-colscroll, .sv-lyrics')]) el.scrollTo?.({ top: 0, behavior: smooth() });
  }
  const lyricsSide = (el) => el.classList.contains('sv-lyrics') && getComputedStyle(el).overflowY === 'auto';
  // Oberkante der ersten Zeile, die über den unteren Rand hinausragt (Zeilen nebeneinander zählen als eine)
  function firstHiddenLine(sec, bottom) {
    let best = null;
    hiddenEl = null;
    for (const el of sec.querySelectorAll(LINES)) {
      // Blöcke nur, wenn sie keine eigenen Zeilen haben (z. B. Strumming-Bild)
      if (el.classList.contains('sv-block') && el.querySelector(LINES)) continue;
      const rr = el.getBoundingClientRect();
      if (!rr.height || rr.bottom <= bottom + 1) continue;
      if (best == null || rr.top < best) { best = rr.top; hiddenEl = el; }
    }
    return best;
  }
  // Akkorde, Tabs, Notizen, Songtext: Die Zeile, mit der es weitergeht, leuchtet kurz blau wie mit einem Textmarker (statt der „weiter“-Linie)
  let hiddenEl = null, markedLine = null, lineTimer = 0;
  const firstLine = (sec) => [...sec.querySelectorAll(LINES)].find((el) => el.getBoundingClientRect().height && !(el.classList.contains('sv-block') && el.querySelector(LINES)));
  function markLine(el) {
    // Akkorde untereinander: die ganze Zeile markieren wie beim Songtext (die Zeile selbst hat kein eigenes Kästchen,
    // display: contents – dann bekommen Akkord und Notiz daneben die Farbe)
    el = el.closest('.prog-list:not(.inline) > .pl-row') || el;
    const els = getComputedStyle(el).display === 'contents' ? [...el.children].filter((c) => c.textContent.trim() || c.classList.contains('pl-chord')) : [el];
    for (const m of markedLine || []) m.classList.remove('tap-next', 'gone');
    clearTimeout(lineTimer);
    markedLine = els;
    for (const m of els) { m.classList.remove('gone'); m.classList.add('tap-next'); }
    lineTimer = setTimeout(() => { for (const m of els) m.classList.add('gone'); lineTimer = setTimeout(() => { for (const m of els) m.classList.remove('tap-next', 'gone'); }, 900); }, 3200);
  }
  // Markierung nach dem Blättern: Bis hier war vorher zu sehen, darunter geht es weiter. Blendet sich nach kurzer Zeit aus.
  let tapMark = null, tapMarkTimer = 0;
  function showTapMark(y, host = main) {
    tapMark?.remove();
    clearTimeout(tapMarkTimer);
    tapMark = h('div', { class: 'tap-mark', style: `top:${Math.round(y)}px`, 'aria-hidden': 'true' }, h('span', null, tr("weiter")));
    host.append(tapMark);
    tapMarkTimer = setTimeout(() => { tapMark?.classList.add('gone'); tapMarkTimer = setTimeout(() => { tapMark?.remove(); tapMark = null; }, 600); }, 2600);
  }
  // Abschnittsnamen kleben beim Scrollen oben unter der Kopfleiste (und den fixierten Griffen)
  // ---------- Abschnitte nebeneinander: jede Spalte scrollt für sich ----------
  // Die Spalten kleben unter Kopfleiste (und fixierten Griffen) und füllen den Bildschirm bis zur Abschnittsleiste.
  // Scrollt man in einer Spalte, rutscht zuerst der Kopf (Titel, Griffe) weg, damit die Spalten den Platz bekommen.
  const colsBox = () => (isViewing() && main.querySelector('.song-view .sv-secs.cols')) || null;
  const colsTarget = (box) => box.getBoundingClientRect().top - view.getBoundingClientRect().top + view.scrollTop - (jumpOffset() - 10);
  function snapCols() {
    const box = colsBox();
    if (!box || view.classList.contains('cols-fixed')) return;
    const t = colsTarget(box);
    if (view.scrollTop < t - 2) view.scrollTo({ top: t, behavior: 'smooth' });
  }
  // Passt eine Spalte ganz ins Bild, fällt das Polster am Ende weg – sonst ließe sie sich ins Leere scrollen (mit Scrollbalken)
  function fitCols() {
    const box = colsBox();
    if (!box) return;
    const quer = view.classList.contains('cols-quer');
    const room = quer ? 0 : view.classList.contains('has-jump') ? jump.offsetHeight + 24 : 12; // unten schwebt die Abschnittsleiste
    for (const col of box.children) {
      const end = col.lastElementChild;
      // In echten Pixeln messen: Die Abschnitte haben am PC einen eigenen zoom, offsetTop zählt dann anders
      const cr = col.getBoundingClientRect();
      col.classList.toggle('fits', !!end && end.getBoundingClientRect().bottom + col.scrollTop - cr.top + room <= cr.height);
    }
  }
  // Auf- und Zuklappen ändert die Höhe der Abschnitte
  const fitObs = typeof ResizeObserver === 'function' ? new ResizeObserver(() => fitCols()) : null;
  function layoutCols() {
    const box = colsBox();
    // Handy quer: Spalten gleich bildschirmfüllend, Titel und Griffe aus (Griffe über den Knopf oben)
    const quer = !!box && matchMedia('(orientation: landscape) and (max-height: 560px)').matches;
    view.classList.toggle('cols-quer', quer);
    // Mit Spalten scrollt die Seite selbst nie, nur die Spalten (und der Songtext) – am PC wie quer
    view.classList.toggle('cols-fixed', !!box);
    if (!quer) view.classList.remove('show-grips');
    // Quer: die Griffe stehen von Anfang an als schmale dritte Spalte links (Knopf oben blendet sie aus)
    else if (!view.dataset.gripsInit) { view.dataset.gripsInit = '1'; view.classList.add('show-grips'); }
    if (!box) return;
    // PC: Spalten laufen bis zum Fensterrand unter der Abschnittsleiste weiter (Leiste schwebt darüber;
    // das Polster unten in .sv-colscroll hält das Ende frei)
    const under = !quer && matchMedia('(hover: hover) and (pointer: fine)').matches;
    const bottom = under ? 0 : view.classList.contains('has-jump') ? jump.offsetHeight + 24 : 12;
    {
      // Nur die Spalten scrollen, die Seite selbst steht fest (kein Verrutschen beim Wischen daneben).
      // Kopf und Griffe stehen darüber (quer: Griffe links), die Spalten füllen den Rest bis zur Abschnittsleiste.
      view.scrollTop = 0;
      const top = box.getBoundingClientRect().top - view.getBoundingClientRect().top;
      const h = Math.max(140, view.clientHeight - top - bottom);
      view.style.setProperty('--cols-h', `${h}px`);
      // PC-Griffspalte rechts: genau bis zum Fensterrand, nie darüber hinaus (sonst nicht erreichbar)
      const rail = main.querySelector('.song-view > .sv-top');
      if (rail) view.style.setProperty('--rail-h', `${Math.max(140, Math.floor(view.clientHeight - (rail.getBoundingClientRect().top - view.getBoundingClientRect().top) - 12))}px`);
      // Songtext rechts: gleiche Ober- und Unterkante wie die Spalten (einheitlich über der Abschnittsleiste)
      if (main.querySelector('.song-view > .sv-lyrics')) {
        const t = Math.round(box.getBoundingClientRect().top);
        if (quer) view.style.setProperty('--lyr-top', `${t}px`); // am PC beginnt der Songtext oben neben dem Titel
        view.style.setProperty('--lyr-bottom', `${Math.max(12, Math.round(vpH() - t - h))}px`);
      }
    }
    fitCols();
    if (box.dataset.wired) return;
    box.dataset.wired = '1';
    box.addEventListener('scroll', (e) => {
      const col = e.target;
      if (!col.classList?.contains('sv-colscroll')) return;
      box.dataset.lastCol = String([...box.children].indexOf(col));
      if (col.scrollTop > 0) snapCols();
      // PC: Notizen über den Abschnitten beim Scrollen ausblenden, oben wieder einblenden – Spalten wachsen mit
      const sv = main.querySelector('.song-view');
      if (sv?.querySelector(':scope > .sv-notes-top')) {
        const off = col.scrollTop > 40 ? true : col.scrollTop <= 0 ? false : sv.classList.contains('notes-off');
        if (off !== sv.classList.contains('notes-off')) {
          // Echte Höhe der Notizen, damit Ein- und Ausblenden gleichmäßig laufen (nicht nur am Ende sichtbar)
          const nt = sv.querySelector(':scope > .sv-notes-top');
          if (nt) sv.style.setProperty('--notes-h', `${nt.scrollHeight + 24}px`);
          sv.classList.toggle('notes-off', off);
          // Spaltenhöhe läuft mit der Animation der Notizen mit (kein Sprung am Ende)
          const end = performance.now() + 340;
          const step = () => { layoutCols(); if (performance.now() < end) requestAnimationFrame(step); };
          requestAnimationFrame(step);
        }
      }
      if (!stuckRaf) stuckRaf = requestAnimationFrame(markStuck);
      view.dispatchEvent(new Event('scroll')); // Abschnittsleiste unten aktualisieren
    }, { capture: true, passive: true });
  }
  main.addEventListener('cols', () => {
    fitObs?.disconnect();
    main.querySelectorAll('.sv-colscroll > *').forEach((x) => fitObs?.observe(x));
    requestAnimationFrame(layoutCols);
  });
  const setStickyTop = () => { view.style.setProperty('--sec-sticky', `${jumpOffset() - 10}px`); layoutLyrics(); layoutCols(); markGrips(); requestAnimationFrame(markStuck); };
  if (typeof ResizeObserver === 'function') new ResizeObserver(setStickyTop).observe(nav);
  // Songtext daneben: Ist genug Platz (PC ab 860 px Inhaltsbreite, Handy quer ab 520 px), steht er als feste
  // Spalte rechts und scrollt für sich. Die Akkorde links scrollen mit der Seite – beide unabhängig voneinander.
  function layoutLyrics() {
    if (!view.isConnected) return;
    const landscape = matchMedia('(orientation: landscape) and (max-height: 560px)').matches;
    const panel = isViewing() && main.querySelector('.song-view > .sv-lyrics');
    view.classList.remove('lyr-side', 'wide-col');
    if (!panel) {
      // Ohne Spalte rechts: Akkorde trotzdem so breit wie mit Songtext (gleiche Rechnung), rechts bleibt frei
      const rowsOnly = isViewing() && !landscape && main.querySelector('.song-view .prog-list:not(.inline)') && !main.querySelector('.song-view .prog-list.inline');
      if (!rowsOnly || main.clientWidth < 860) return;
      const padL = parseFloat(getComputedStyle(main).paddingLeft) || 16;
      const avail = main.clientWidth - padL - 24 - 16;
      view.style.setProperty('--lyr-col', `${Math.round(Math.min(900, Math.max(480, avail * 0.55)))}px`);
      view.classList.add('wide-col');
      return;
    }
    // Breite ohne getBoundingClientRect: Beim Hereinschieben der Seite (Animation) wären die Werte verschoben
    const width = main.clientWidth;
    if (width < (landscape ? 520 : 860)) return;
    const w = Math.round(Math.min(480, Math.max(230, width * (landscape ? 0.4 : 0.38))));
    const jumpTop = view.classList.contains('has-jump') && jump.offsetHeight ? jump.getBoundingClientRect().top : vpH();
    const probe = h('div', { style: 'position:fixed;visibility:hidden;padding-right:var(--sar)' });
    document.body.append(probe);
    const sar = parseFloat(getComputedStyle(probe).paddingRight) || 0;
    probe.remove();
    view.style.setProperty('--lyr-w', `${w}px`);
    view.style.setProperty('--lyr-top', `${Math.round(nav.getBoundingClientRect().bottom + 6)}px`);
    view.style.setProperty('--lyr-bottom', `${Math.round(vpH() - jumpTop + 12)}px`);
    let right = Math.round(Math.max(16, sar + 12)), pad = null;
    // PC mit Akkorden untereinander: Akkord-Spalte und Songtext teilen sich den ganzen Bildschirm
    // (Akkorde ca. 55 %, Songtext den Rest bis zum rechten Rand) – keine Lücke, kein leerer Rand.
    const rows = main.querySelector('.song-view .prog-list:not(.inline)') && !main.querySelector('.song-view .prog-list.inline');
    view.style.removeProperty('--lyr-col');
    if (!landscape && rows) {
      const padL = parseFloat(getComputedStyle(main).paddingLeft) || 16;
      const gap = 24;
      const avail = width - padL - gap - right;
      const col = Math.round(Math.min(900, Math.max(480, avail * 0.55)));
      const lw = avail - col;
      if (lw >= 300) {
        view.style.setProperty('--lyr-w', `${lw}px`);
        view.style.setProperty('--lyr-col', `${col}px`);
        pad = Math.round(width - padL - col);
      }
    }
    view.style.setProperty('--lyr-right', `${right}px`);
    if (pad != null) view.style.setProperty('--lyr-pad', `${pad}px`); else view.style.removeProperty('--lyr-pad');
    view.classList.add('lyr-side');
    // Beim Hereinschieben der Seite (Animation) sitzt die feste Spalte kurz verschoben und springt danach.
    // Deshalb bleibt sie bis zum Ende der Animation unsichtbar, wird dann neu gemessen und blendet ein.
    const moving = document.getAnimations?.().filter((a) => a.playState === 'running' && a.effect?.target instanceof Element && a.effect.target.contains(panel)) || [];
    if (moving.length) {
      view.classList.add('lyr-wait');
      Promise.all(moving.map((a) => a.finished.catch(() => {}))).then(() => { view.classList.remove('lyr-wait'); layoutLyrics(); });
    }
    layoutCols(); // Handy quer: Songtext an die Spalten angleichen
  }
  window.addEventListener('resize', () => requestAnimationFrame(() => { layoutLyrics(); layoutCols(); }));

  return { setStickyTop, layoutLyrics, layoutCols, snapCols, pickGrips, pageChords, pageLyrics, pageBack, toTop, currentGrips };
}
