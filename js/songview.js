// Plekto © 2026 Mads (github.com/Mads000). Alle Rechte vorbehalten, siehe LICENSE.
// Kompakte Leseansicht zum Spielen: dicht gesetzt, ohne Bearbeitungselemente,
// Akkorde aus „[G]Liedtext“ stehen über dem Text.
import { tr } from './i18n.js';
import { h, icon, toast, deviceScale, wideMode, wideQuer, chordLayoutOf, isSorell, sx, scrollX } from './ui.js';
import { metaParts, songChordItems, instrumentOf, sectionKind, INSTRUMENTS } from './songs.js';
import { findChord, diagramSVG, isChordName, chordsShownInText, songChordList, chordLabels } from './chords.js';
import { progressionView, blockLayout } from './progression.js';
import { strumView } from './strumming.js';
import { tabView, isEmptyTab } from './tabs.js';
import { openPlayer } from './tabplayer.js';
import { lyricsPanel } from './lyrics.js';

// In der Ansicht stehen die Akkorde oben, darunter Anschlag und Tabs, zuletzt Notizen und Liedtext
const ORDER = { chords: 0, strum: 1, tab: 2, notes: 3 }; // strum nur noch in alten, nicht umgewandelten Daten
export const byKind = (blocks) => blocks.slice().sort((a, b) => (ORDER[a.type] ?? 9) - (ORDER[b.type] ?? 9));

// Automatisch nebeneinander (nur PC und Handy quer), wenn es Platz spart und gut lesbar bleibt:
// eine Akkordfolge untereinander (schmal) und direkt danach ein kurzer Tab (bis 2 Takte), eine kurze Notiz
// ohne Akkorde oder eine weitere kurze Akkordfolge. beside: true erzwingt, beside: false verbietet es.
// Zurzeit ausgeschaltet (Wunsch: nur selbst gewählt). Zum Einschalten AUTO_BESIDE auf true setzen.
const AUTO_BESIDE = false;
export function autoBeside(prev, b, { tabs, layout }) {
  if (!AUTO_BESIDE) return false;
  if (!prev || prev.type !== 'chords' || blockLayout(prev, layout) === 'inline' || !prev.items.length || prev.items.length > 12) return false;
  if (b.type === 'tab') { const t = tabs.get(b.tabId); return !!t && t.measures.length <= 2; }
  if (b.type === 'chords') return b.items.length > 0 && b.items.length <= 12;
  if (b.type === 'notes') { const text = String(b.text || '').trim(); return !!text && text.length <= 400 && !text.split('\n').some(hasInlineChords); }
  return false;
}
export const wantsBeside = (prev, b, ctx) => b.beside === true || (b.beside !== false && autoBeside(prev, b, ctx));

const SPLIT_RE = /(\[[^\]\s]{1,14}\])/;
const URL_RE = /(https?:\/\/[^\s<>"]+|www\.[^\s<>"]+)/g;

// Text mit antippbaren Links (öffnen in Safari bzw. einem neuen Tab)
export function linkify(text) {
  const out = [];
  let last = 0;
  for (const m of String(text).matchAll(URL_RE)) {
    const url = m[0].replace(/[.,;:!?)\]]+$/, '');
    if (m.index > last) out.push(text.slice(last, m.index));
    const href = url.startsWith('www.') ? 'https://' + url : url;
    out.push(h('a', { class: 'link', href, target: '_blank', rel: 'noopener noreferrer' }, url));
    last = m.index + url.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export function hasInlineChords(line) {
  return line.split(SPLIT_RE).some((p) => p.startsWith('[') && isChordName(p.slice(1, -1)));
}

// Eine Textzeile mit Inline-Akkorden als Akkord-über-Text-Zeile
export function chordLyricLine(line) {
  if (!line.trim()) return h('div', { class: 'cl-gap' });
  if (!hasInlineChords(line)) return h('div', { class: 'cl-line plain' }, ...linkify(line));
  const el = h('div', { class: 'cl-line' });
  let chord = null;
  const flush = (text) => {
    if (chord == null && !text) return;
    el.append(h('span', { class: 'cl-seg' + (chord && !text.trim() ? ' only' : '') },
      h('b', { class: 'cl-chord' }, chord || ' '),
      h('span', { class: 'cl-text' }, text || ' ')));
    chord = null;
  };
  for (const part of line.split(SPLIT_RE)) {
    if (part.startsWith('[') && isChordName(part.slice(1, -1))) {
      if (chord != null) flush('');
      chord = part.slice(1, -1);
    } else if (part) flush(part);
  }
  if (chord != null) flush('');
  return el;
}

// Song-Notizen (Tonart, Quelle …): lange Texte zunächst gekürzt, „Mehr“ klappt auf
function notesEl(text) {
  const p = h('p', { class: 'sv-notes' }, ...linkify(text));
  if (text.length < 140 && text.split('\n').length <= 3) return p;
  p.classList.add('clamp');
  const more = h('button', { class: 'sv-more', onClick: () => { const open = p.classList.toggle('clamp'); more.textContent = open ? tr("Mehr") : tr("Weniger"); } }, tr("Mehr"));
  return h('div', { class: 'sv-notes-wrap' }, p, more);
}

// Großes Griffbild; ‹ › bzw. Wischen blättert durch die Griffe des Songs, Tippen daneben schließt
export function openChordZoom(list, start = 0) {
  let i = start;
  const stage = h('div', { class: 'cz-diagram' });
  const name = h('div', { class: 'cz-name' });
  const count = h('div', { class: 'cz-count' });
  const prev = h('button', { class: 'cz-nav', 'aria-label': tr("Vorheriger Griff"), onClick: (e) => { e.stopPropagation(); go(-1); } }, icon('back'));
  const next = h('button', { class: 'cz-nav', 'aria-label': tr("Nächster Griff"), onClick: (e) => { e.stopPropagation(); go(1); } }, icon('chevron'));
  const draw = () => {
    const x = list[i];
    stage.innerHTML = diagramSVG({ ...x.ch, name: '' }, { name: false });
    name.textContent = x.label;
    count.textContent = list.length > 1 ? `${i + 1} / ${list.length}` : '';
    prev.disabled = i === 0;
    next.disabled = i === list.length - 1;
  };
  const go = (d) => { const j = i + d; if (j < 0 || j >= list.length) return; i = j; draw(); };
  const close = () => { wrap.classList.add('closing'); document.removeEventListener('keydown', onKey); setTimeout(() => wrap.remove(), 160); };
  const onKey = (e) => { if (e.key === 'Escape') close(); if (e.key === 'ArrowLeft') go(-1); if (e.key === 'ArrowRight') go(1); };
  const card = h('div', { class: 'cz-card', onClick: (e) => e.stopPropagation() }, name, stage, h('div', { class: 'cz-bar' }, prev, count, next));
  const wrap = h('div', { class: 'chord-zoom', role: 'dialog', 'aria-label': tr("Griffbild"), onClick: close },
    card, h('button', { class: 'cz-close', 'aria-label': tr("Schließen"), onClick: close }, icon('close')));
  let sx = null;
  card.addEventListener('pointerdown', (e) => { sx = e.clientX; });
  card.addEventListener('pointerup', (e) => { if (sx != null && Math.abs(e.clientX - sx) > 50) go(e.clientX < sx ? 1 : -1); sx = null; });
  document.addEventListener('keydown', onKey);
  document.body.append(wrap);
  draw();
}

// Breite Ansicht: Abschnitte wie Zeitungsspalten – links der Reihe nach von oben nach unten, dann rechts weiter.
// Getrennt wird dort, wo beide Spalten möglichst gleich lang sind. Abschnitte mit langem Tab (data-wide)
// bekommen die volle Breite, damit der Tab nicht so klein wird wie auf dem Handy; davor und danach geht es zweispaltig weiter.
function masonry(box, lyrics = false, { forced = 0, hasWide = false } = {}) {
  const secs = [...box.children];
  let cols = null, seen = '';
  // Ein Block aus zwei ausgeglichenen Spalten
  const pair = (run) => {
    const wrap = h('div', { class: 'sv-pair' });
    const a = h('div', { class: 'sv-col' }), b = h('div', { class: 'sv-col' });
    wrap.append(a, b);
    return { wrap, fill: () => {
      a.append(...run); // in Spaltenbreite messen
      const hs = run.map((x) => x.offsetHeight + 12);
      const total = hs.reduce((x, y) => x + y, 0);
      let k = 1, best = Infinity, sum = 0;
      for (let i = 1; i <= run.length; i++) {
        sum += hs[i - 1];
        const worst = Math.max(sum, total - sum);
        if (worst < best) { best = worst; k = i; }
      }
      b.append(...run.slice(k));
    } };
  };
  const layout = () => {
    // Handy quer: lieber zwei Spalten, die Höhe reicht sonst für kaum eine Zeile
    // Nur ohne Songtext: mit Songtext gehört die rechte Seite dem Text
    const quer = matchMedia('(orientation: landscape) and (max-height: 560px)').matches;
    // Handy quer mit Songtext: eine Spalte Abschnitte (scrollt für sich), daneben Griffe links und Songtext rechts
    // Mit Songtext: eine Spalte Abschnitte, die für sich scrollt (quer: Griffe links, PC: Kopf oben), Songtext rechts
    const lyrQuer = lyrics && isSorell() && (quer ? wideQuer() : wideMode() && box.clientWidth >= 420);
    // Plekto entscheidet nach Platz (siehe unten); gleicher Platz = nichts tun, sonst verlören die Spalten ihre Scroll-Position
    const view = box.closest('.view');
    const ready = !!view?.classList.contains('cols-fixed'); // Spaltenhöhe steht erst nach layoutCols (playaids.js)
    const sig = `${view?.clientWidth}:${view?.style.getPropertyValue('--cols-h')}:${ready}:${quer}`;
    if (isSorell() && cols && !lyrics && sig === seen) return;
    seen = sig;
    box.classList.remove('solo'); // in voller Breite messen
    const two = !lyrics && (quer ? wideQuer() : wideMode()) && (box.clientWidth >= 760 || (box.clientWidth >= 560 && quer));
    // Plekto: Spalten wie in der Zeitung (erst links runter, dann rechts weiter), jede Spalte scrollt für sich.
    // Sehr breit drei Spalten. Die Höhe der Spalten setzt playaids.js (layoutCols).
    // Lange Tabs brauchen Breite: dann automatisch eine breite Spalte (quer) bzw. untereinander (PC).
    // Pro Song einstellbar (song.cols: 1 oder 2).
    let n = lyrQuer ? 1 : !two ? 0 : 2; // höchstens zwei Spalten, auch am PC (drei war zu viel)
    let auto = false; // so wenig Spalten wie möglich: die zweite kommt erst, wenn der Song in einer nicht ins Bild passt
    if (two && isSorell()) {
      // Nur ein Abschnitt: Notizen und Abschnitt untereinander, sonst stünden links nur die Notizen
      const single = secs.filter((x) => x.classList.contains('sv-sec')).length < 2;
      if (forced === 1 || single) n = quer ? 1 : 0;
      else if (forced === 2) n = 2;
      else if (hasWide) n = quer ? 1 : 0;
      else auto = ready;
    }
    // Am PC steht die Seite immer fest: ohne Spalten wird es eine einzelne Spalte, die für sich scrollt
    if (!n && isSorell() && !quer && matchMedia('(min-width: 900px) and (hover: hover)').matches) n = 1;
    // Eine Spalte ohne lange Tabs: Griffe stehen direkt daneben statt am Fensterrand (play.css)
    const solo = (k) => box.classList.toggle('solo', k === 1 && !quer && !lyrics && !hasWide);
    if (n === cols && cols !== null && !auto) { solo(n); return; }
    // Passt x[0…] in die Spalte? Gemessen wird in echten Pixeln, weil die Abschnitte am PC einen eigenen zoom haben
    const fitCount = (col) => {
      const lim = col.getBoundingClientRect().bottom - (quer ? 0 : 24);
      return secs.filter((x) => x.getBoundingClientRect().bottom <= lim).length;
    };
    const scrolled = [...box.querySelectorAll(':scope > .sv-colscroll')].map((c) => c.scrollTop);
    if (auto) {
      const one = h('div', { class: 'sv-colscroll' }, secs);
      box.classList.add('cols');
      box.replaceChildren(one);
      solo(1);
      if (fitCount(one) === secs.length) n = 1; else box.classList.remove('solo');
    } else solo(n);
    cols = n;
    box.classList.toggle('two', isSorell() ? n > 1 : two);
    if (isSorell()) {
      box.classList.toggle('cols', n > 0);
      if (!n) { box.replaceChildren(...secs); return; }
      const colEls = Array.from({ length: n }, () => h('div', { class: 'sv-colscroll' }));
      box.replaceChildren(...colEls);
      colEls[0].append(...secs); // in Spaltenbreite messen
      const hs = secs.map((x) => x.getBoundingClientRect().height + 10);
      // Zusammenhängend auf n Spalten verteilen, so dass die längste Spalte möglichst kurz ist
      const total = hs.reduce((a, b) => a + b, 0);
      const cuts = [];
      let acc = 0, part = 1;
      hs.forEach((v, i) => {
        if (part < n && acc + v / 2 > (total * part) / n && i > (cuts[cuts.length - 1] ?? 0)) { cuts.push(i); part++; }
        acc += v;
      });
      // Zweite Spalte nur mit dem, was links nicht mehr passt.
      // Reicht auch das nicht, bleibt es bei zwei gleich langen Spalten.
      if (auto && n === 2) {
        const room = colEls[0].getBoundingClientRect().height - (quer ? 0 : 24);
        let k = 0, sum = 0;
        while (k < hs.length - 1 && sum + hs[k] - 10 <= room) sum += hs[k++];
        if (secs.slice(0, k).some((x) => x.classList.contains('sv-sec')) && total - sum - 10 <= room) cuts.splice(0, cuts.length, k);
      }
      const bounds = [0, ...cuts, secs.length];
      colEls.forEach((c, k) => c.replaceChildren(...secs.slice(bounds[k], bounds[k + 1] ?? bounds[k])));
      // Am Ende einer Spalte ein kleiner Hinweis, wo es weitergeht (Antippen: nächste Spalte nach oben)
      colEls.forEach((c, k) => {
        const next = colEls[k + 1]?.querySelector(':scope > .sv-sec');
        if (!c.children.length || !next) return;
        const name = next.querySelector('.sec-label')?.textContent || '';
        c.append(h('button', { class: 'col-next', onClick: () => { colEls[k + 1].scrollTo({ top: 0, behavior: 'smooth' }); next.classList.remove('flash'); void next.offsetWidth; next.classList.add('flash'); setTimeout(() => next.classList.remove('flash'), 1100); } },
          tr("Weiter rechts mit {0}", name), ' →'));
        // Passt die Spalte nur ohne den Hinweis ins Bild, lieber keiner als ein Scrollbalken
        const hint = c.lastElementChild, end = c.getBoundingClientRect().bottom - (quer ? 0 : 24);
        if (hint.getBoundingClientRect().bottom > end && hint.previousElementSibling.getBoundingClientRect().bottom <= end) hint.remove();
      });
      if (scrolled.length === n) colEls.forEach((c, k) => { c.scrollTop = scrolled[k]; });
      box.dispatchEvent(new CustomEvent('cols', { bubbles: true }));
      return;
    }
    if (!two) { box.replaceChildren(...secs); return; }
    const parts = [], pairs = [];
    let run = [];
    const flush = () => {
      if (run.length === 1) parts.push(run[0]);
      else if (run.length) { const p = pair(run); parts.push(p.wrap); pairs.push(p); }
      run = [];
    };
    for (const s of secs) { if (s.dataset.wide) { flush(); parts.push(s); } else run.push(s); }
    flush();
    box.replaceChildren(...parts);
    pairs.forEach((p) => p.fill());
  };
  if (typeof ResizeObserver === 'function') {
    const ro = new ResizeObserver(() => { if (!box.isConnected) { ro.disconnect(); return; } if (box.clientWidth) layout(); });
    ro.observe(box);
    // Mit der richtigen Schrift noch einmal messen
    if (document.fonts?.status === 'loading') document.fonts.ready.then(() => { seen = ''; if (box.isConnected && box.clientWidth) layout(); });
  }
  return box;
}

// Fixierte Akkordleiste: Alle Griffe sollen gleichzeitig zu sehen sein und trotzdem wenig vom Song verdecken.
// Die Griffe werden deshalb nur so weit verkleinert, bis die Leiste höchstens ein Viertel des Bildschirms belegt.
function fitPinned(wrap) {
  const box = wrap.firstChild;
  let seen = '';
  const fit = () => {
    box.style.removeProperty('--pin-w');
    if (wrap.closest('.cols-quer')) return; // quer: Griffe stehen als Spalte, nicht verkleinern
    let w = box.firstChild?.offsetWidth || 0;
    while (w > 30 && box.offsetHeight > window.innerHeight * 0.24) {
      w -= 2;
      box.style.setProperty('--pin-w', `${w}px`);
    }
    seen = `${box.clientWidth}:${box.offsetHeight}:${window.innerHeight}`;
  };
  if (typeof ResizeObserver === 'function') {
    const ro = new ResizeObserver(() => {
      if (!wrap.isConnected) { ro.disconnect(); return; }
      if (`${box.clientWidth}:${box.offsetHeight}:${window.innerHeight}` !== seen) fit();
    });
    ro.observe(box);
  }
  return wrap;
}

// PC-Griffspalte: Griffe so weit verkleinern, dass alle ohne Scrollen hineinpassen (kleinere Griffe → mehr pro Reihe)
function fitRail(top) {
  let seen = '';
  const fit = () => {
    const box = top.querySelector('.sv-chords');
    if (!box || !top.clientHeight) return;
    if (seen.startsWith(`${top.clientWidth}:${top.clientHeight}:`) && top.scrollHeight <= top.clientHeight + 1) return;
    top.style.removeProperty('--rail-w');
    let w = box.firstElementChild?.offsetWidth || 0;
    while (w > 34 && top.scrollHeight > top.clientHeight + 1) {
      w -= 2;
      top.style.setProperty('--rail-w', `${w}px`);
    }
    seen = `${top.clientWidth}:${top.clientHeight}:`;
  };
  if (typeof ResizeObserver === 'function') {
    const ro = new ResizeObserver(() => {
      if (!top.isConnected) { ro.disconnect(); return; }
      fit();
    });
    ro.observe(top);
    requestAnimationFrame(() => { const box = top.querySelector('.sv-chords'); if (box) ro.observe(box); });
  }
}

// scale: gewählte Textgröße (Tabs wachsen mit). onMissing(name): Griff anlegen. notice: Hinweis über dem Song.
// extra: Zeile unter dem Kopf (Versionen, Schlagworte)
export function songView(song, tabs, { tapScroll = false, media, pinned = false, onPin, scale = 1, onMissing = null, notice = null, extra = null } = {}) {
  const meta = [song.artist, ...metaParts(song)].filter(Boolean);
  const inst = instrumentOf(song);
  const used = songChordList(song, inst, { unused: false });
  const labels = chordLabels(song, inst); // gleiche Nummern über den Griffen wie in den Akkordfolgen
  const chords = used.map((x) => ({ it: { name: labels.get(x.ch.id) || x.label }, ch: x.ch }));
  const layout = chordLayoutOf(song);
  // Akkorde ohne Griff: Platzhalter statt stillem Fehlen
  const missing = [...new Set(songChordItems(song).filter((it) => isChordName(it.name) && !findChord(it.name, it.chordId, inst)).map((it) => it.name))];

  // Abschnitt mit langem Tab (mehr als 2 Takte) – steht in der breiten Ansicht über die volle Breite
  const isWide = (sec) => sec.blocks.some((b) => b.type === 'tab' && (tabs.get(b.tabId)?.measures.length || 0) > 2);
  // Strumming des ganzen Songs gilt für jede Akkordfolge ohne eigenes – so steht es in jedem Abschnitt
  const songPlay = String(song.play || '').trim();
  const withPlay = (b) => (songPlay && !String(b.play || '').trim() ? { ...b, play: songPlay } : b);
  const block = (b, sec) => {
    if (b.type === 'chords') return b.items.length && !chordsShownInText(sec) ? h('div', { class: 'sv-block' }, progressionView(withPlay(b), inst, labels, layout, { viewing: true, repInHead: !!headRep(sec) })) : null;
    if (b.type === 'strum') return b.strokes.length ? h('div', { class: 'sv-block' }, strumView(b)) : null;
    if (b.type === 'tab') {
      const t = tabs.get(b.tabId);
      if (!t || isEmptyTab(t)) return null;
      const k = deviceScale() * scale;
      const tv = tabView(t, { tuning: song.tuning, colW: 24 * k, rowH: 20 * k, top: 28 * k, fs: Math.round(17 * k), fill: document.documentElement.dataset.design === 'sorell' });
      const play = h('button', { class: 'tab-play', 'aria-label': tr("„{0}“ abspielen", t.name || tr("Tab")), onClick: (e) => {
        openPlayer(t, { host: e.currentTarget.closest('.view') || document.body, tuning: song.tuning, capo: song.capo, bpm: song.bpm, onPos: (g) => tv.setPlay(g), onStop: () => tv.setPlay(null) });
      } }, icon('play', 'small'), h('span', { class: 'c-only' }, tr("Abspielen")));
      return h('div', { class: 'sv-block' },
        h('div', { class: 'sv-label tab-label-row' }, t.name, b.repeat > 1 && h('span', { class: 'pl-rep' }, '×' + b.repeat), play),
        tv);
    }
    const text = (b.text || '').replace(/\s+$/, '');
    if (!text) return null;
    // Liedtext mit Akkorden ist Hauptinhalt; reiner Text (Hinweise) tritt zurück, damit der Blick auf die Akkorde geht
    const lyric = text.split('\n').some(hasInlineChords);
    return h('div', { class: 'sv-block sv-text' + (lyric ? '' : ' note') }, text.split('\n').map(chordLyricLine));
  };

  // „Neben das vorige“ (block.beside): zwei Elemente stehen auf breiten Bildschirmen (PC, Handy quer)
  // nebeneinander, am Handy hochkant automatisch untereinander. Immer höchstens zwei nebeneinander.
  const paired = (sec) => {
    const out = [];
    let prevPair = false, prevBlock = null;
    for (const b of byKind(sec.blocks)) {
      const el = block(b, sec);
      if (!el) continue;
      const prev = out[out.length - 1];
      const want = wantsBeside(prevBlock, b, { tabs, layout }) && !(b.type === 'chords' && chordsShownInText(sec));
      prevBlock = b;
      if (want && prev && !prevPair) { out[out.length - 1] = h('div', { class: 'sv-duo' }, prev, el); prevPair = true; } else { out.push(el); prevPair = false; }
    }
    return out;
  };

  // Tipp auf ein Griffbild oder einen Akkord in einer Folge öffnet ihn groß
  const onTap = (e) => {
    // „Antippen blättert weiter“: Ein Tipp auf einen Akkordnamen blättert (wie überall im Abschnitt),
    // groß zeigen geht dann über die Griffbilder oben
    const el = e.target.closest(tapScroll ? '.chord-card.mini' : '.chord-card.mini, .prog-chord');
    if (!el) return;
    const id = el.dataset.chord;
    const idx = used.findIndex((x) => x.ch.id === id);
    if (idx >= 0) openChordZoom(used, idx);
    else if (id) { const ch = findChord(el.dataset.name, id, inst); if (ch) openChordZoom([{ ch, label: el.dataset.name }]); }
    else if (onMissing) onMissing(el.dataset.name);
    else toast(tr("Für {0} gibt es noch kein Griffbild.", el.dataset.name));
  };

  // Plekto: die Hülle lässt die Höhe beim Ein- und Ausklappen weich laufen
  const secBody = (kids) => (isSorell() ? h('div', { class: 'sv-body' }, h('div', { class: 'sv-body-in' }, kids)) : kids);

  // Plekto: rechts im Kopfband steht das Schlagmuster, wenn der Abschnitt genau eine Akkordfolge hat.
  // Es steht dann nicht noch einmal in der Folge (CSS: .play-in-head).
  const headPlay = (sec) => {
    const progs = sec.blocks.filter((b) => b.type === 'chords' && b.items.length);
    return progs.length === 1 ? String(withPlay(progs[0]).play || '').trim() : '';
  };

  // Plekto: Wird die einzige Akkordfolge mehrmals gespielt, steht „×n“ im Kopf neben dem Strumming (oder an dessen Stelle)
  const headRep = (sec) => {
    if (!isSorell() || chordsShownInText(sec)) return 0;
    const progs = sec.blocks.filter((b) => b.type === 'chords' && b.items.length);
    return progs.length === 1 && progs[0].repeat > 1 ? progs[0].repeat : 0;
  };

  // Am PC ohne Songtext stehen die Griffe rechts als eigene Spalte (styles/play.css) – dort ohne Fixieren-Verkleinerung
  const pcSide = isSorell() && typeof matchMedia === 'function' && matchMedia('(min-width: 1100px) and (hover: hover)').matches;
  const chordBar = (chords.length > 0 || missing.length > 0) && h('div', { class: 'sv-chords-wrap' + (pinned ? ' pinned' : '') },
    h('div', { class: 'sv-chords-cap s-only', 'aria-hidden': 'true' }, tr("Akkorde")),
    scrollX(h('div', { class: 'sv-chords' }, chords.map(({ it, ch }) => {
      // Wie in der fixierten Leiste: ganze Grafik, gleiche Namensgröße (styles/sorell.css)
      const svg = diagramSVG({ ...ch, name: it.name });
      return h('button', { class: 'chord-card mini', style: svg.match(/--dw:[\d.]+/)?.[0] || null, 'data-chord': ch.id, 'data-name': it.name, 'aria-label': tr("Griff {0} groß anzeigen", it.name), html: svg });
    }),
      // In der Nur-Anzeige lässt sich kein Griff anlegen: Der Platzhalter sagt dann nur, dass einer fehlt
      missing.map((name) => (onMissing
        ? h('button', { class: 'chord-missing', 'aria-label': tr("Griff für {0} fehlt, jetzt anlegen", name), onClick: (e) => { e.stopPropagation(); onMissing(name); } }, h('b', null, name), h('small', null, tr("Griff fehlt")), icon('plus', 'small'))
        : h('div', { class: 'chord-missing', 'aria-label': tr("Für {0} gibt es keinen Griff", name) }, h('b', null, name), h('small', null, tr("kein Griff"))))))),
    onPin && h('button', { class: 'sv-pin' + (pinned ? ' on' : ''), 'aria-pressed': String(pinned), 'aria-label': pinned ? tr("Akkordleiste lösen") : tr("Akkordleiste beim Scrollen fixieren"), onClick: onPin }, icon('pin', 'small')));
  // Spielmodus: Griffe wie in der normalen Ansicht (Ein-/Ausblenden-Knopf auf Wunsch entfernt, 1.59.61)
  const pmHide = false;
  const bar = chordBar;
  if (bar && pinned && !pcSide) fitPinned(bar);
  const notes = song.notes?.trim() && notesEl(song.notes.trim());
  // Plekto: Griffe und Notizen stehen als zwei Karten nebeneinander (am Handy untereinander).
  // Fixierte Griffe bleiben außerhalb, sonst könnten sie nicht oben haften.
  // Am PC ohne Songtext stehen die Griffe rechts als eigene Spalte (styles/play.css), dort auch fixiert in der Hülle
  const notesCard = notes && h('section', { class: 'sv-notes-card', 'aria-label': tr("Notizen") }, h('div', { class: 'sv-notes-cap' }, tr("Notizen")), notes);
  // PC-Griffspalte: Notizen stehen links über den Abschnitten (beim Scrollen ausgeblendet, playaids.js), rechts nur die Griffe
  // Mit Songtext daneben: Griffe klein oben im Songtext-Kopf (bleibt stehen), Abschnitte links behalten die ganze Breite
  const lyrChords = pcSide && bar && song.showLyrics;
  // PC: Notizen stehen als erste Karte in der Abschnitts-Spalte und scrollen mit ihr weg und wieder herein – ganz ohne Ruckeln
  const notesInCol = (lyrChords || (pcSide && (bar || pmHide))) && notesCard ? (notesCard.classList.add('sv-notes-top'), notesCard) : null;
  const top = lyrChords || (pcSide && pmHide) ? null
    : pcSide && bar ? [h('div', { class: 'sv-top' }, bar)]
    : !isSorell() ? [bar, notes]
    // Fixiert: Hülle ohne eigene Box (display: contents) – Handy quer macht daraus wie sonst die Griffspalte links
    : pinned && !pcSide ? [bar && h('div', { class: 'sv-pin-box' }, bar), notes]
    : (bar || notes) && h('div', { class: 'sv-top' }, bar, notesCard);
  if (pcSide && bar && !lyrChords) fitRail(top[0]);

  const root = h('div', { class: 'song-view' + (song.showLyrics ? ' has-lyrics' : ''), onClick: onTap },
    h('header', { class: 'sv-head' },
      h('h1', { class: 'sv-title' }, song.title, song.favorite && h('span', { class: 'sv-fav c-only', 'aria-label': tr("Favorit") }, '★')),
      meta.length > 0 && h('div', { class: 'sv-meta c-only' }, meta.join('  ·  ')),
      h('div', { class: 'sv-pills s-only' }, [INSTRUMENTS[inst].label, song.artist, ...metaParts(song).filter((p) => p !== INSTRUMENTS[inst].label)].filter(Boolean).map((p) => h('span', { class: 'sv-pill' }, p))),
      // Strumming für den ganzen Song (song.play); Abschnitte mit eigenem Anschlag zeigen weiter ihren
      song.play && h('div', { class: 'sv-songplay' }, h('span', { class: 'sv-songplay-cap' }, tr("Strumming")), h('span', { class: 'sv-songplay-val' }, song.play)),
      extra),
    notice,
    top,
    // Auf dem iPad (quer) und am PC stehen die Abschnitte in zwei Spalten nebeneinander
    masonry(h('div', { class: 'sv-secs' }, notesInCol, song.sections.map((sec, i) => h('section', { class: 'sv-sec' + (headPlay(sec) ? ' play-in-head' : ''), 'data-idx': i, 'data-kind': sectionKind(sec.name) || null, 'data-wide': isWide(sec) ? '1' : null },
      h('button', { class: 'sv-sec-name', 'aria-expanded': 'true', onClick: (e) => { if (isSorell() && !e.target.closest('.sec-label, .sec-fold, .sec-bars')) return; /* nur der Name klappt zu, nicht die ganze Leiste */ const s = e.currentTarget.parentElement; const c = s.classList.toggle('collapsed'); e.currentTarget.setAttribute('aria-expanded', String(!c)); } }, icon('chevron', 'small sec-chev c-only'), icon('bars', 'small sec-bars s-only'), h('span', { class: 'sec-label' }, sec.name), h('span', { class: 'sec-info s-only' }, headPlay(sec)), headRep(sec) ? h('span', { class: 'sec-rep repeat-badge s-only', 'aria-label': tr("{0}× spielen", headRep(sec)) }, '×' + headRep(sec)) : null, icon('fold', 'small sec-fold s-only')),
      secBody(paired(sec))))), !!song.showLyrics, { forced: song.cols || 0, hasWide: song.sections.some((x) => isWide(x)) }),
    !song.sections.length && h('p', { class: 'hint' }, sx(tr("Dieser Song hat noch keine Abschnitte. Wechsle zu „Bearbeiten“, um etwas hinzuzufügen."), tr("Noch keine Abschnitte."))),
    // Songtext nur auf Wunsch (Schalter in den Details), immer ganz unten unter allen Abschnitten
    song.showLyrics && (() => { const p = lyricsPanel(song); if (lyrChords) { chordBar.classList.add('lyr-chords'); const cap = p.querySelector('.lyr-cap'); /* fixiert: im klebenden Kopf; sonst scrollen die Griffe mit weg und der Songtext hat den ganzen Platz */ if (pinned) cap.append(chordBar); else cap.after(chordBar); } return p; })(),
    media);
  return root;
}
