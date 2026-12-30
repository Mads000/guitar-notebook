// Plekto © 2026 Mads (github.com/Mads000). Alle Rechte vorbehalten, siehe LICENSE.
// Songeditor: Kopfbereich, Abschnitte und frei kombinierbare Blöcke (Akkorde, Anschlag, Tab, Notiz).
import { tr } from './i18n.js';
import * as db from './storage.js';
import { isSorell, longPress, removeAnimated, slideSel, wideMode, note, sx, scrollX } from './ui.js';
import { h, fill, icon, sheet, actionSheet, popMenu, haptic, anyOverlayOpen, ask, confirmDialog, alertDialog, toast, autogrow, stepper, formRow, saveIndicator, offerFile, clone, fullDate, segmented, dragSort, toggle, deviceScale, chordLayoutOf } from './ui.js';
import { SECTION_PRESETS, INSTRUMENTS, TIME_SIGS, newSection, newBlock, newChordItem, cloneBlock, touch, trashWithUndo, metaParts, songChordItems, uid, now, instrumentOf, stringsOf, defaultTuning, onTouch, sectionKind, sectionShorts, listVersions, createVersion, versionLabel, versionKey, groupedSongs } from './songs.js';
import { openTagEditor } from './tags.js';
import { progressionView, progressionEditor } from './progression.js';
import { strumView, openStrumEditor } from './strumming.js';
import { tabView, newTab, cloneTab, loadTabsOf, saveTab, isEmptyTab, tabStrings } from './tabs.js';
import { openTabEditor } from './tabeditor.js';
import { findChord, diagramSVG, openDiagramEditor, openChordLibrary, songChords, deleteUserChord, songChordList, chordLabels, linkChord, sameGrip, saveUserChord, isChordName } from './chords.js';
import { exportSongsPDF } from './pdf.js';
import { songView, byKind, wantsBeside, autoBeside } from './songview.js';
import { padActive, padSections, padMore, padHead, padPeek } from './pad.js';
import { mediaSection, addPhotoMenu, openRecorder, openLiveRecorder, closeLiveRecorder } from './media.js';
import { openImporter, compressChords } from './importer.js';
import { setupPlayAids } from './playaids.js';
import { openSync } from './sync.js';
import { closePlayer } from './tabplayer.js';
// Zurück aus der Musiktheorie: wieder im Bearbeiten öffnen, wenn man von dort kam
const RESUME_EDIT = 'gn-resume-edit';
import { openTransposer, mapSongChords, transposeChord, prefersFlats, allChordNames, simplifyChord, suggestCapo } from './transpose.js';
import { transposeTabNotes } from './notes.js';
import { openMetronome, closeMetronome } from './metronome.js';
import { openAiEdit } from './aiedit.js';
import { exportSongsFile } from './backup.js';
import { openTuner } from './tuner.js';
import { openTextShare } from './textexport.js';
import { shareSongLink } from './sharelink.js';
import { openRemoteHost, setRemoteTarget } from './remote.js';
import { coversOn, coverLookOn, setCoverLookOn, mountCover, cornerColor, openCoverPicker } from './cover.js';

const BLOCKS = {
  chords: { label: tr("Akkordfolge"), icon: 'guitar' },
  tab: { label: tr("Tab"), icon: 'strings' },
  strum: { label: tr("Anschlagmuster"), icon: 'wave' },
  notes: { label: tr("Notiz"), icon: 'note' },
};

// App-weite Zwischenablage für Blöcke (auch zwischen Songs)
const CLIP_KEY = 'gn-block-clipboard';
let blockClip = null;
try { blockClip = JSON.parse(localStorage.getItem(CLIP_KEY) || 'null'); } catch { blockClip = null; }

const blockIsEmpty = (b, tabs) => (b.type === 'chords' ? !b.items.length
  : b.type === 'strum' ? !b.strokes.length
    : b.type === 'tab' ? !tabs.get(b.tabId) || isEmptyTab(tabs.get(b.tabId))
      : !b.text.trim());

// Vom linken Bildschirmrand nach rechts wischen schließt den Song – wie „Zurück“ in iOS-Apps
function edgeSwipeBack(view, back) {
  let x0 = null, y0 = 0, dx = 0, on = false;
  view.addEventListener('touchstart', (e) => {
    const t = e.touches[0];
    x0 = e.touches.length === 1 && t.clientX < 24 && !anyOverlayOpen() ? t.clientX : null;
    y0 = t.clientY; dx = 0; on = false;
  }, { passive: true });
  view.addEventListener('touchmove', (e) => {
    if (x0 == null) return;
    const t = e.touches[0];
    dx = Math.max(0, t.clientX - x0);
    if (!on) {
      if (Math.abs(t.clientY - y0) > 12 && Math.abs(t.clientY - y0) > dx) { x0 = null; return; }
      if (dx < 10) return;
      on = true;
      view.style.transition = 'none';
    }
    e.preventDefault();
    view.style.transform = `translateX(${dx}px)`;
    view.style.boxShadow = '-10px 0 30px rgba(0,0,0,0.25)';
  }, { passive: false });
  const end = () => {
    if (x0 == null) return;
    x0 = null;
    if (!on) return;
    view.style.transition = 'transform 0.25s cubic-bezier(0.32, 0.72, 0, 1)';
    if (dx > window.innerWidth * 0.33) { haptic(); view.style.transform = 'translateX(100%)'; setTimeout(back, 200); }
    else { view.style.transform = ''; setTimeout(() => { view.style.boxShadow = ''; view.style.transition = ''; }, 260); }
  };
  view.addEventListener('touchend', end);
  view.addEventListener('touchcancel', end);
}

// Früher gemerkte Scroll-Positionen aufräumen: Songs starten jetzt immer oben
try { localStorage.removeItem('gn-song-pos'); } catch { /* egal */ }

// setlist: { name, pos, total, prev, next } – Song wird als Teil einer Setlist geöffnet (unten ‹ › zum Blättern)
// Cover-Hintergrund hinter Seitenleiste und Fensterrand (PC), einmal für die ganze App
let coverBack = null;
function coverBackBox() {
  if (!coverBack) { coverBack = h('div', { class: 'cover-back', 'aria-hidden': 'true' }, h('div', { class: 'cover-bg-in' })); document.body.prepend(coverBack); }
  return coverBack.firstChild;
}

export async function showEditor(song, { mount, goHome, setlist = null, sidebar = null, openTag = null }) {
  const tabs = new Map((await loadTabsOf(song.id)).map((t) => [t.id, t]));
  // Alle Fassungen dieses Songs (Original, Capo 2, vereinfacht …)
  let versions = await listVersions(song);
  const view = h('div', { class: 'view paper editor-view' });
  const status = saveIndicator();
  // Zwei Ansichten: „Bearbeiten“ und kompakt „Ansehen“ (die zuletzt gewählte wird gemerkt)
  let mode = song.sections.length || setlist ? 'view' : 'edit';
  try { if (!setlist && sessionStorage.getItem(RESUME_EDIT) === song.id) mode = 'edit'; sessionStorage.removeItem(RESUME_EDIT); } catch { /* egal */ }
  let scale = Number(await db.getSetting('viewScale', 1)) || 1;
  let cscale = Number(await db.getSetting('chordScale', 1)) || 1;
  let pinned = (await db.getSetting('chordPin', false)) === true;
  let jumpOn = (await db.getSetting('jumpBar', true)) !== false;
  // Beim Spielen: Tipp in einen zu langen Abschnitt blättert ihn weiter (Einstellung „Antippen blättert weiter“)
  let tapNext = (await db.getSetting('tapNext', true)) !== false;
  // Balken unter dem klebenden Abschnittsnamen: wie weit man im Abschnitt ist
  let secProg = (await db.getSetting('secProgress', true)) !== false;
  // Kopfzeile: links nur der Zurück-Pfeil, in der Mitte der Titel (erscheint beim Scrollen), rechts ein Menü.
  // Beim Bearbeiten kommen Rückgängig und „Fertig“ dazu.
  const undoBtn = h('button', { class: 'glass-btn nav-icon nav-undo', 'aria-label': tr("Rückgängig"), onClick: () => undo() }, icon('undo', 'small'));
  const doneBtn = h('button', { class: 'glass-btn text bold nav-done', onClick: () => setMode('view') }, tr("Fertig"));
  const favBtn = h('button', { class: 'glass-btn nav-icon nav-fav s-only', onClick: () => toggleFavorite() }, icon('star', 'small'));
  const navTitle = h('div', { class: 'nav-title' }, song.title);
  const navTitleBox = h('div', { class: 'nav-titlebox' }, navTitle, h('span', { class: 'nav-editing s-only' }, tr("Bearbeiten")));
  const navRight = h('div', { class: 'nav-right' });
  // Cover neben dem Titel; mit Cover-Design dahinter ein Farbverlauf aus dem Cover (js/cover.js, styles/cover.css)
  const coverBg = h('div', { class: 'cover-bg-in' }), backBox = coverBackBox(), pickCover = (e) => {
    e.stopPropagation();
    openCoverPicker(song, () => { save(); drawCover(); listCovers(); });
  };
  // PC: Die Songliste daneben zeigt dieselben Cover (js/app.js)
  const listCovers = () => db.flush().then(() => window.dispatchEvent(new Event('covers')));
  const navCover = h('button', { class: 'nav-cover', 'aria-label': tr("Cover ändern"), onClick: pickCover });
  const coverArt = h('button', { class: 'cover-art', 'aria-label': tr("Cover ändern"), onClick: pickCover });
  const coverTitle = h('div', { class: 'cover-title' }), coverArtist = h('div', { class: 'cover-artist' });
  const coverHero = h('div', { class: 'cover-hero' }, coverArt, h('div', { class: 'cover-names' }, coverTitle, coverArtist));
  let coverKey = '', coverCtl = null, coverSrc = '';
  // Läuft der Hintergrund bis hinter die Fensterknöpfe, bekommen sie die Farbe, die er dort hat (sonst ein Kasten in der Ecke)
  const frameColor = async () => {
    if (!coverSrc || !matchMedia('(display-mode: window-controls-overlay)').matches) return;
    const dark = getComputedStyle(view).getPropertyValue('--cv-blend').trim() === 'normal';
    try { const color = await cornerColor(coverSrc, backBox, dark); if (view.isConnected && view.classList.contains('viewing') && coverLookOn()) window.dispatchEvent(new CustomEvent('covercolor', { detail: color })); } catch { /* Bild nicht lesbar: einfarbig */ }
  };
  // Handy hochkant: das Cover steht klein neben dem Titel; mit mehr Platz (iPad) groß im Song
  const coverWide = matchMedia('(min-width: 700px)');
  const onCoverWide = () => { if (coversOn()) render(); };
  coverWide.addEventListener?.('change', onCoverWide);
  if (typeof ResizeObserver === 'function') new ResizeObserver(() => {
    view.style.setProperty('--cv-bgh', `${view.clientHeight}px`);
    // PC: Der Verlauf geht über das ganze Fenster; im Song liegt der passende Ausschnitt, links läuft er in .cover-back weiter
    const app = view.offsetParent || view.parentElement;
    view.style.setProperty('--cv-left', `${-(app?.offsetLeft || 0) - (app === view.parentElement ? view.offsetLeft : 0)}px`);
    view.style.setProperty('--cv-w', `${document.body.clientWidth}px`);
  }).observe(view);
  function drawCover() {
    const on = coversOn(), look = coverLookOn(), wide = coverWide.matches;
    view.classList.toggle('cover-look', look);
    view.classList.remove('hero-top', 'cover-nav');
    if (!on) { coverCtl?.stop(); coverCtl = null; coverKey = ''; coverHero.remove(); return; }
    if (mode !== 'view') return;
    coverTitle.textContent = song.title || '';
    coverArtist.textContent = song.artist || '';
    // Klein neben dem Titel; iPad mit Cover-Design: groß mit dem Titel oben im Song
    const small = !look || !wide || matchMedia('(min-width: 1000px) and (hover: hover)').matches;
    view.classList.toggle('cover-nav', small);
    view.classList.toggle('hero-top', !small);
    if (small) coverHero.remove(); else main.querySelector('.song-view')?.prepend(coverHero);
    const key = `${song.title}|${song.artist || ''}|${song.cover || ''}`;
    if (key === coverKey) return;
    coverKey = key;
    coverCtl?.stop();
    coverCtl = mountCover(song, [coverBg, navCover, coverArt, backBox], (hue) => {
      // Am Wurzelelement: Der Streifen hinter der Uhrzeit (body::before) braucht dieselbe Farbe
      const root = document.documentElement.style;
      root.setProperty('--cv-h', hue ?? 220);
      root.setProperty('--cv-s', hue == null ? '5%' : '32%');
      window.dispatchEvent(new Event('covercolor')); // Fensterleiste der installierten App (js/app.js)
      frameColor();
    }, (src) => { coverSrc = src; frameColor(); });
  }
  function toggleCover() { setCoverLookOn(!coverLookOn()); render(); listCovers(); }
  const nav = h('header', { class: 'navbar song-nav' },
    h('div', { class: 'nav-row' },
      h('div', { class: 'nav-left' }, h('button', { class: 'glass-btn nav-back', 'aria-label': tr("Zurück zu den Songs"), onClick: close }, icon('back')),
        // iPad quer / PC: Songliste daneben ein- und ausblenden
        sidebar && h('button', { class: 'glass-btn nav-icon nav-side', 'aria-label': tr("Songliste ein- oder ausblenden"), onClick: () => sidebar.toggle() }, icon('list', 'small')),
        navCover),
      navTitleBox,
      navRight));
  fill(navRight, status.el,
    h('div', { class: 'nav-pill' }, undoBtn,
      // Handy quer mit Spalten: Kopf und Griffe sind ausgeblendet, dieser Knopf blendet die Griffe ein
      h('button', { class: 'glass-btn nav-icon nav-grips', 'aria-label': tr("Griffe zeigen"), onClick: () => { view.classList.toggle('show-grips'); haptic(); requestAnimationFrame(layoutCols); } }, icon('grid', 'small')),
      favBtn,
      h('button', { class: 'glass-btn nav-icon nav-more', 'aria-label': tr("Weitere Aktionen"), onClick: moreMenu }, icon('more'))),
    h('button', { class: 'glass-btn nav-edit s-only', 'aria-label': tr("Bearbeiten"), onClick: () => setMode('edit') }, icon('pencil', 'small'), h('span', null, tr("Bearbeiten"))),
    doneBtn);
  const main = h('main', { class: 'editor' });
  const media = mediaSection(song, { onAnalyze: (photos) => openImporter({ intoSong: song, mode: 'media', photos, onDone: afterImport }) });
  function afterImport() { mode = 'edit'; render(); media.refresh(); }
  // Beim Spielen: eine schwebende Leiste, in der immer alle Abschnitte zu sehen und direkt antippbar sind, der aktuelle
  // ist markiert. Außen ↑ und ↓, in einer Setlist stattdessen voriger/nächster Song.
  // Passen die vollen Namen nicht, stehen dort Kürzel (St1, Ch, Br); reicht auch das nicht, gibt es eine zweite Reihe.
  const jump = h('nav', { class: 'sec-jump', 'aria-label': tr("Navigation im Song") });
  // Plekto am PC: Beim Bearbeiten stehen Song-Felder, Griffe, Anhänge und Notizen rechts
  const inspector = h('aside', { class: 'inspector', 'aria-label': tr("Song-Details") });
  const wideEdit = matchMedia('(min-width: 1000px)');
  const useInspector = () => isSorell() && wideEdit.matches;
  const onWideEdit = () => { if (mode === 'edit') render(); };
  wideEdit.addEventListener?.('change', onWideEdit);
  view.append(h('div', { class: 'cover-bg', 'aria-hidden': 'true' }, coverBg), nav, main, jump, inspector);
  view.addEventListener('scroll', () => nav.classList.toggle('scrolled', view.scrollTop > 10), { passive: true });
  // Controller-Design: Angaben und Schlagworte beim Herunterziehen oben (js/pad.js)
  if (padActive()) padPeek({ view, nav, main, isViewing: () => mode === 'view',
    get: () => ({ info: [INSTRUMENTS[inst()].label, song.artist, ...metaParts(song).filter((p) => p !== INSTRUMENTS[inst()].label)].filter(Boolean), tags: song.tags || [] }) });
  // Nach Song-Reihenfolge (in zwei Spalten weicht die Reihenfolge im Dokument davon ab)
  const secEls = () => [...main.querySelectorAll('.sv-sec')].sort((a, b) => a.dataset.idx - b.dataset.idx);
  // Hilfen beim Spielen (Blättern per Tippen, „weiter“-Linie, klebende Abschnittsnamen, Songtext daneben): js/playaids.js
  const { setStickyTop, layoutLyrics, layoutCols, snapCols, pickGrips, pageChords, pageLyrics, pageBack, toTop, currentGrips } = setupPlayAids({
    view, main, nav, jump,
    isViewing: () => mode === 'view',
    tapNext: () => tapNext,
    jumpOffset: () => jumpOffset(),
  });
  // Handy als Fernbedienung (js/remote.js): links Akkorde, rechts Songtext; ohne Songtext wird er eingeblendet
  const ctl = {
    cover: () => toggleCover(),
    alive: () => view.isConnected,
    title: () => song.title || '',
    hasLyrics: () => !!song.showLyrics,
    chords: (dir) => { if (mode !== 'view') return; if (dir < 0) pageBack(); else pageChords(); },
    lyrics: () => { if (mode !== 'view') return; if (!song.showLyrics) setLyrics(true); else pageLyrics(); },
    top: () => toTop(),
    grips: () => currentGrips(),
    // „Mehr“ auf dem Handy: Metronom, Tempo antippen, Aufnahme am PC, Transponieren, Songtext ein/aus
    metro: () => { const bar = document.querySelector('.tab-player.metronome'); if (bar) bar.querySelector('.tp-btn.main')?.click(); else { closePlayer(); openMetronome({ host: view, bpm: song.bpm, timeSig: song.timeSig }); document.querySelector('.tab-player.metronome .tp-btn.main')?.click(); } },
    tempo: (d) => { const b = document.querySelector(`.tab-player.metronome [aria-label="${d > 0 ? tr("Schneller") : tr("Langsamer")}"]`); if (b) b.click(); },
    tap: () => { if (!document.querySelector('.tab-player.metronome')) openMetronome({ host: view, bpm: song.bpm, timeSig: song.timeSig }); document.querySelector('.tab-player.metronome .mt-tap')?.click(); },
    rec: () => { const btn = document.querySelector('.live-rec .lr-rec'); if (btn) btn.click(); else openLiveRecorder({ host: view, songId: song.id, onSaved: () => media.refresh() }); }, // Öffnen startet die Aufnahme schon
    semis: (d) => { if (mode !== 'view') return; showSemis = d ? Math.max(-11, Math.min(11, showSemis + d)) : 0; render(); },
    lyricsToggle: () => setLyrics(!song.showLyrics),
    info: () => {
      const m = document.querySelector('.tab-player.metronome');
      return { metro: !!m && m.querySelector('.tp-btn.main')?.getAttribute('aria-label') === tr("Metronom anhalten"), bpm: m ? Number(m.querySelector('.mt-bpm')?.textContent) || 0 : song.bpm || 0,
        rec: !!document.querySelector('.live-rec .lr-rec')?.getAttribute('aria-label')?.startsWith(tr("Aufnahme stoppen")), semis: showSemis, lyrics: !!song.showLyrics };
    },
  };
  setRemoteTarget(ctl);
  // Controller-Design: große Steuerleiste unten (js/pad.js); der Editor zeichnet dann padSections (in render)
  if (padActive()) view.classList.add('pad-song');
  const jumpOffset = () => {
    const pin = main.querySelector('.sv-chords-wrap.pinned');
    return nav.offsetHeight + (pin && getComputedStyle(pin).position === 'sticky' ? pin.offsetHeight : 0) + 10;
  };
  let jumpCur = 0, jumpLock = false, jumpShown = -1; // jumpLock: nach einem Tipp gilt das Ziel, auch wenn es nicht ganz nach oben scrollen kann
  const sjPrev = h('button', { class: 'sj-btn', 'aria-label': tr("Voriger Abschnitt"), onClick: () => stepJump(-1) }, icon('up'));
  const sjNext = h('button', { class: 'sj-btn', 'aria-label': tr("Nächster Abschnitt"), onClick: () => stepJump(1) }, icon('down'));
  const sjChips = slideSel(h('div', { class: 'sj-chips' }), '.sj-chip');
  function fitJump() {
    sjChips.classList.remove('short');
    if (sjChips.scrollWidth > sjChips.clientWidth + 1) sjChips.classList.add('short');
    view.style.setProperty('--jump-h', `${jump.offsetHeight}px`);
  }
  if (typeof ResizeObserver === 'function') {
    let w = 0;
    new ResizeObserver(() => { if (sjChips.clientWidth !== w) { w = sjChips.clientWidth; fitJump(); } }).observe(sjChips);
  }
  function drawJump() {
    const secs = jumpOn && mode === 'view' && song.sections.length > 1;
    const on = secs || !!setlist;
    view.classList.toggle('has-jump', on);
    if (!on) { jump.replaceChildren(); return; }
    const songBtn = (dir) => { const go = dir < 0 ? setlist.prev : setlist.next; return h('button', { class: 'sj-btn sj-song', 'aria-label': dir < 0 ? tr("Voriger Song") : tr("Nächster Song"), disabled: !go, onClick: () => go() }, icon(dir < 0 ? 'prevSong' : 'nextSong')); };
    if (secs) {
      jumpShown = -1;
      const shorts = sectionShorts(song.sections.map((sec) => sec.name));
      fill(sjChips,
        setlist && h('span', { class: 'sj-pos', 'aria-label': tr("Song {0} von {1}", setlist.pos + 1, setlist.total) }, `${setlist.pos + 1}/${setlist.total}`),
        song.sections.map((sec, i) => h('button', { class: 'sj-chip', 'data-i': i, 'data-kind': sectionKind(sec.name) || null, 'aria-label': sec.name, onClick: () => { haptic(); jumpTo(i); } },
          h('span', { class: 'sj-l' }, sec.name), h('span', { class: 'sj-s' }, shorts[i]))));
    }
    fill(jump,
      setlist && songBtn(-1),
      secs && !setlist && sjPrev,
      secs ? sjChips : h('div', { class: 'sj-now static' }, h('span', { class: 'sj-name' }, setlist.name), h('span', { class: 'sj-sub' }, tr("Song {0} von {1}", setlist.pos + 1, setlist.total))),
      secs && !setlist && sjNext,
      setlist && songBtn(1));
    requestAnimationFrame(() => { fitJump(); markJump(); });
  }
  function jumpTo(i) {
    const el = secEls()[i];
    if (!el) return;
    pickGrips(el); // Griffe zeigen ab jetzt, was dieser Abschnitt braucht
    if (el.classList.contains('collapsed')) { el.classList.remove('collapsed'); el.querySelector('.sv-sec-name')?.setAttribute('aria-expanded', 'true'); }
    jumpLock = true;
    jumpCur = i;
    // Abschnitte nebeneinander: Kopf wegschieben und die Spalte des Abschnitts dorthin scrollen
    const col = el.closest('.sv-colscroll');
    if (col) {
      snapCols();
      col.scrollTo({ top: el.offsetTop, behavior: 'smooth' });
      const box = col.parentElement;
      box.dataset.lastCol = String([...box.children].indexOf(col));
      markJump();
      el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash');
      setTimeout(() => el.classList.remove('flash'), 900);
      return;
    }
    const top = el.getBoundingClientRect().top - view.getBoundingClientRect().top + view.scrollTop - jumpOffset();
    // Weite Sprünge sofort: Beim Spielen zählt, dass der Abschnitt gleich dasteht
    view.scrollTo({ top: Math.max(0, top), behavior: Math.abs(top - view.scrollTop) > view.clientHeight * 1.5 ? 'auto' : 'smooth' });
    markJump();
    // Kurz aufleuchten: Am Song-Ende kann der Abschnitt nicht ganz nach oben rücken
    el.classList.remove('flash');
    void el.offsetWidth;
    el.classList.add('flash');
    setTimeout(() => el.classList.remove('flash'), 900);
  }
  // ↑ geht zuerst an den Anfang des aktuellen Abschnitts, wenn man schon mitten darin ist
  function stepJump(d) {
    if (d < 0) {
      const el = secEls()[jumpCur];
      const inside = el && !jumpLock && el.getBoundingClientRect().top < view.getBoundingClientRect().top + jumpOffset() - 24;
      if (inside) { jumpTo(jumpCur); return; }
      if (jumpCur === 0) { view.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    }
    jumpTo(Math.max(0, Math.min(song.sections.length - 1, jumpCur + d)));
  }
  // Der Abschnitt, der gerade oben steht, ist in der Leiste markiert
  let jumpRaf = 0;
  function markJump() {
    jumpRaf = 0;
    if (mode !== 'view' || !song.sections.length || !jump.contains(sjChips)) return;
    if (!jumpLock) {
      const box = main.querySelector('.song-view .sv-secs.cols');
      if (box) {
        // Spalten: der Abschnitt oben in der Spalte, in der zuletzt gescrollt wurde
        const col = box.children[Number(box.dataset.lastCol || 0)] || box.firstChild;
        const lim = col.getBoundingClientRect().top + 40;
        const inCol = [...col.querySelectorAll(':scope > .sv-sec')];
        let cur = Number(inCol[0]?.dataset.idx || 0);
        inCol.forEach((el) => { if (el.getBoundingClientRect().top <= lim) cur = Number(el.dataset.idx); });
        jumpCur = cur;
      } else {
        const lim = view.getBoundingClientRect().top + jumpOffset() + 40;
        let cur = 0;
        secEls().forEach((el, i) => { if (el.getBoundingClientRect().top <= lim) cur = i; });
        if (view.scrollTop + view.clientHeight >= view.scrollHeight - 4) cur = song.sections.length - 1;
        jumpCur = cur;
      }
    }
    sjNext.disabled = !song.sections[jumpCur + 1];
    if (jumpCur === jumpShown) return;
    jumpShown = jumpCur;
    for (const c of sjChips.querySelectorAll('.sj-chip')) {
      const on = Number(c.dataset.i) === jumpCur;
      c.classList.toggle('on', on);
      if (on) c.setAttribute('aria-current', 'true'); else c.removeAttribute('aria-current');
      // Wischbare Leiste (Handy hochkant): aktueller Abschnitt bleibt in der Mitte sichtbar
      if (on && sjChips.scrollWidth > sjChips.clientWidth) sjChips.scrollTo({ left: c.offsetLeft - (sjChips.clientWidth - c.offsetWidth) / 2, behavior: 'smooth' });
    }
  }
  view.addEventListener('scroll', () => { if (!jumpRaf && view.classList.contains('has-jump')) jumpRaf = requestAnimationFrame(markJump); }, { passive: true });
  const unlockJump = () => { jumpLock = false; };
  view.addEventListener('touchmove', unlockJump, { passive: true });
  view.addEventListener('wheel', unlockJump, { passive: true });
  edgeSwipeBack(view, close);

  const save = () => touch(song);
  const foldKey = 'gn-collapsed:' + song.id;
  let collapsed = new Set();
  try { collapsed = new Set(JSON.parse(localStorage.getItem(foldKey) || '[]')); } catch { /* ohne Speicher: alles offen */ }
  function toggleFold(sec) {
    if (collapsed.has(sec.id)) collapsed.delete(sec.id); else collapsed.add(sec.id);
    try { localStorage.setItem(foldKey, JSON.stringify([...collapsed])); } catch { /* egal */ }
    // Plekto: nicht neu zeichnen, sonst könnte die Höhe nicht weich laufen
    const el = isSorell() && main.querySelector(`[data-sec="${sec.id}"]`);
    if (el) {
      const shut = collapsed.has(sec.id);
      el.classList.toggle('collapsed', shut);
      el.querySelector('.sec-name, .sec-foldbtn')?.setAttribute('aria-expanded', String(!shut));
      return;
    }
    render();
  }

  // ---------- Rückgängig (ganzer Song) ----------
  const history = [], trash = new Map();
  // Transponieren ändert auch Tabs. Die liegen außerhalb des Songs: Ihr Stand wird zum Song-Stand davor gemerkt.
  const tabUndo = new Map();
  let last = JSON.stringify(song), recordTimer = 0, restoring = false;
  const record = () => {
    clearTimeout(recordTimer);
    const cur = JSON.stringify(song);
    if (cur !== last) { history.push(last); if (history.length > 50) history.shift(); last = cur; }
    syncUndo();
  };
  const offTouch = onTouch((s) => { if (s === song && !restoring) { clearTimeout(recordTimer); recordTimer = setTimeout(record, 700); syncUndo(true); } });
  function syncUndo(pending) { undoBtn.disabled = !history.length && !pending; }
  async function undo() {
    record();
    const prev = history.pop();
    if (!prev) { syncUndo(); return; }
    const data = JSON.parse(prev);
    const tabSnap = tabUndo.get(prev);
    if (tabSnap) {
      tabUndo.delete(prev);
      for (const [id, measures] of JSON.parse(tabSnap)) { const t = tabs.get(id); if (t) { t.measures = measures; saveTab(t); } }
    }
    for (const k of Object.keys(song)) if (!(k in data)) delete song[k];
    Object.assign(song, data, { id: song.id });
    // Tabs, die durch das Rückgängigmachen wieder gebraucht werden, aus dem Papierkorb zurückholen
    for (const sec of song.sections) for (const b of sec.blocks) {
      if (b.type === 'tab' && b.tabId && !tabs.has(b.tabId) && trash.has(b.tabId)) { const t = trash.get(b.tabId); tabs.set(t.id, t); await db.put('tabs', t); }
    }
    restoring = true;
    touch(song);
    restoring = false;
    last = JSON.stringify(song);
    syncUndo();
    render();
    toast(tr("Rückgängig gemacht"), 1200);
  }
  const inst = () => instrumentOf(song);
  // Akkordfolge, die gerade direkt im Song bearbeitet wird (nur eine zur Zeit)
  let editing = null;

  function render() {
    const st = view.scrollTop;
    nav.classList.toggle('editing', mode === 'edit');
    navTitle.textContent = song.title;
    favBtn.firstChild.classList.toggle('filled', !!song.favorite);
    favBtn.setAttribute('aria-label', song.favorite ? tr("Aus Favoriten entfernen") : tr("Zu Favoriten"));
    main.classList.toggle('viewing', mode === 'view');
    view.classList.toggle('viewing', mode === 'view');
    closePlayer();
    main.style.setProperty('--vs', scale * deviceScale());
    media.setEditable(mode === 'edit');
    main.style.setProperty('--cs', cscale * deviceScale());
    // Plekto rechnet den Gerätezoom wieder heraus und vergrößert nur die Griffbilder gezielt (styles/sorell.css)
    main.style.setProperty('--ds', deviceScale());
    if (mode === 'view') {
      const shown = shownSong();
      const changed = shown.song !== song;
      fill(main, songView(shown.song, shown.tabs, { tapScroll: tapNext, media, pinned, onPin: () => setPinned(!pinned), scale, onMissing: changed ? null : addMissingGrip, notice: changed ? shownNotice(shown.song) : null, extra: extras() }));
    } else if (useInspector()) {
      // Der große Titel steht auch hier oben im Inhalt, an derselben Stelle wie in der Ansicht
      fill(main, h('div', { class: 'insp-head' }, head()), extras(), chordStrip(), padActive() ? padSectionsEl() : editSections(), song.sections.length ? addSectionEl() : quickStart());
      seenReady = true;
    } else {
      const pad = padActive() && padSectionsEl();
      const top = pad ? [padHead({ song, save, setTitle: (t) => { navTitle.textContent = t; }, details: openDetails, versions: versions.length,
        versionMenu: () => actionSheet(tr("Versionen"), [...versions.map((v) => ({ label: versionLabel(v), icon: v.id === song.id ? 'check' : 'rows', onClick: () => { if (v.id !== song.id) goVersion(v); } })), { label: tr("Neue Version …"), icon: 'plus', onClick: newVersion }]) })]
        : [head(), extras()];
      fill(main, ...top, chordStrip(), pad || editSections(), song.sections.length ? addSectionEl() : quickStart(), media); seenReady = true;
    }
    drawCover();
    drawInspector();
    setStickyTop();
    view.classList.toggle('no-sec-prog', !secProg);
    view.scrollTop = st;
    drawJump();
    layoutLyrics();
  }

  // Controller-Design: einfache Abschnitte (js/pad.js)
  function padSectionsEl() {
    return padSections({ song, save, render, collapsed: (sec) => collapsed.has(sec.id), rename: renameSection, sectionMenu, blockEl, blockMenu, editBlock, addBlock,
      editingId: () => editing?.id, paste: blockClip ? pasteBlock : null });
  }

  // Plekto: ein gemeinsamer Container, damit die Abschnitte am PC wie in der Song-Ansicht in zwei Spalten laufen.
  // Lange Tabs bekommen dieselbe volle Breite wie dort.
  function editSections() {
    const els = song.sections.map((sec) => {
      const el = sectionEl(sec);
      if (sec.blocks.some((b) => b.type === 'tab' && (tabs.get(b.tabId)?.measures.length || 0) > 2)) el.dataset.wide = '1';
      return el;
    });
    return isSorell() ? h('div', { class: 'ed-secs' + (wideMode() ? ' two' : '') }, els) : els;
  }

  // Inspektor: dieselben Felder wie unter „Details“ und im Kopf des Handy-Editors
  function drawInspector() {
    const on = mode === 'edit' && useInspector();
    view.classList.toggle('inspecting', on);
    inspector.hidden = !on;
    if (on) navTitleBox.append(status.el); else if (status.el.parentNode !== navRight) navRight.prepend(status.el);
    if (!on) { inspector.replaceChildren(); return; }
    // Beim Tippen nicht neu aufbauen, sonst verliert das Feld den Fokus
    if (inspector.contains(document.activeElement) && inspector.childElementCount) return;
    const field = (label, control) => h('label', { class: 'insp-row' }, h('span', null, label), control);
    const title = h('input', { type: 'text', value: song.title, autocomplete: 'off', 'aria-label': tr("Titel") });
    title.addEventListener('input', () => {
      song.title = title.value.trim() || tr("Ohne Titel"); navTitle.textContent = song.title;
      const big = main.querySelector('.song-title');
      if (big) { big.value = title.value; big.dispatchEvent(new Event('input')); }
      save();
    });
    const artist = h('input', { type: 'text', value: song.artist, autocomplete: 'off', 'aria-label': tr("Künstler") });
    artist.addEventListener('input', () => { song.artist = artist.value.trim(); save(); });
    if (versions.length > 1) { title.addEventListener('change', syncSiblings); artist.addEventListener('change', syncSiblings); }
    const instrument = h('select', { 'aria-label': tr("Instrument") }, Object.entries(INSTRUMENTS).map(([value, i]) => h('option', { value }, i.label)));
    instrument.value = inst();
    instrument.addEventListener('change', () => {
      song.instrument = instrument.value;
      song.tuning = '';
      save();
      const other = [...tabs.values()].filter((t) => tabStrings(t) !== stringsOf(instrument.value)).length;
      toast(other ? sx(tr("{0}: Diagramme und neue Tabs passen sich an. Vorhandene Tabs behalten ihre Saitenzahl.", INSTRUMENTS[instrument.value].label), tr("Umgestellt auf {0}", INSTRUMENTS[instrument.value].label)) : tr("Umgestellt auf {0}", INSTRUMENTS[instrument.value].label), other ? 4200 : 1600);
      instrument.blur();
      render();
    });
    const capo = h('select', { 'aria-label': tr("Capo") }, Array.from({ length: 13 }, (_, n) => h('option', { value: n }, n ? tr('{0}. Bund', n) : tr("kein Capo"))));
    capo.value = String(song.capo || 0);
    capo.addEventListener('change', () => { song.capo = Number(capo.value); save(); });
    const bpm = h('input', { type: 'number', inputmode: 'numeric', min: '20', max: '400', value: song.bpm || '', placeholder: 'BPM', 'aria-label': tr("Tempo in BPM") });
    bpm.addEventListener('input', () => { const v = parseInt(bpm.value, 10); song.bpm = v > 0 && v < 1000 ? v : null; save(); });
    const notes = h('textarea', { class: 'insp-notes', value: song.notes, placeholder: tr("Notizen zum Song …"), 'aria-label': tr("Notizen zum Song") });
    notes.addEventListener('input', () => { song.notes = notes.value; save(); });
    fill(inspector,
      song.sample && h('div', { class: 'sample-note' }, tr("Beispieldaten – in den Einstellungen mit einem Tipp entfernbar.")),
      h('div', { class: 'insp-cap' }, tr("Song")),
      field(tr("Titel"), title), field(tr("Künstler"), artist), field(tr("Instrument"), instrument), field(tr("Capo"), capo), field(tr("Tempo"), bpm), field(tr("Strumming"), songPlayInput()),
      // Die Griffe stehen wie am Handy groß im Inhalt unter dem Titel
      h('div', { class: 'insp-cap' }, tr("Anhänge")),
      h('div', { class: 'insp-media' },
        h('button', { class: 'insp-btn', onClick: () => addPhotoMenu(song.id, () => media.refresh()) }, icon('camera', 'small'), tr("Foto")),
        h('button', { class: 'insp-btn', onClick: () => openRecorder(song.id, () => media.refresh()) }, icon('mic', 'small'), tr("Aufnahme"))),
      media,
      h('div', { class: 'insp-cap' }, tr("Notizen")),
      notes);
  }

  function setMode(m) {
    if (m === mode) return;
    mode = m;
    if (m === 'edit') { if (!setlist) setWake(false); }
    else editing = null;
    render();
    view.scrollTop = 0;
  }

  // ---------- Nur Anzeige: andere Tonart, anderer Capo oder vereinfacht, der Song selbst bleibt unverändert ----------
  let showSemis = 0, showCapo = null, showSimple = false; // showCapo: null = Capo des Songs
  let showInst = null; // nur zum Spielen auf dem anderen Instrument anzeigen (Song bleibt, wie er ist)
  const songCapo = () => song.capo || 0;
  function shownSong() {
    const capo = showCapo ?? songCapo();
    // Mit Capo höher greift man entsprechend tiefer, damit der Song gleich klingt
    const off = showSemis - (capo - songCapo());
    if (!off && capo === songCapo() && !showSimple && !showInst) return { song, tabs };
    const copy = clone(song);
    copy.capo = capo;
    if (showInst) { copy.instrument = showInst; copy.tuning = ''; }
    // Die Angaben nennen auch, was nur angezeigt wird: Gezählt wird immer gegenüber dem Original
    const total = ((song.transposed || 0) + showSemis) % 12 || 0;
    if (total) copy.transposed = total; else delete copy.transposed;
    if (showSimple) copy.simplified = true;
    const flats = prefersFlats(allChordNames(song), off);
    const map = (c) => transposeChord(c, off, flats);
    mapSongChords(copy, map);
    // Vereinfachen ändert wie im Song selbst nur Akkordnamen, nicht die Tabs
    if (showSimple) mapSongChords(copy, simplifyChord);
    if (!off) return { song: copy, tabs };
    const out = new Map();
    for (const [id, t] of tabs) { const c = clone(t); transposeTabNotes(c, off, map); out.set(id, c); }
    return { song: copy, tabs: out };
  }
  function resetShown() { showSemis = 0; showCapo = null; showSimple = false; showInst = null; render(); }
  function shownNotice(shown) {
    const parts = [showSemis && `${showSemis > 0 ? '+' : ''}${showSemis} ${Math.abs(showSemis) === 1 ? tr("Halbton") : tr("Halbtöne")}`, showCapo != null && showCapo !== songCapo() && (shown.capo ? tr("Capo {0}", shown.capo) : tr("ohne Capo")), showSimple && 'vereinfacht', showInst && INSTRUMENTS[showInst].label].filter(Boolean);
    return h('button', { class: 'sv-shown', 'aria-label': tr("Anzeige zurücksetzen"), onClick: resetShown }, h('span', null, tr("Nur Anzeige: {0}", parts.join(', '))), icon('close', 'small'));
  }
  // Griff für einen Akkord anlegen, der noch keinen hat: gilt für alle Stellen im Song mit diesem Namen
  function addMissingGrip(name) {
    openDiagramEditor({ name, instrument: inst(), songId: song.id, onSave: (c) => {
      for (const it of songChordItems(song)) if (it.name === name) linkChord(it, c);
      save();
      render();
    } });
  }

  // ---------- Leseansicht: Schriftgröße und Display anlassen ----------
  let wakeLock = null, wantWake = false;
  async function setWake(on) {
    wantWake = on;
    if (!on) { if (wakeLock) wakeLock.release().catch(() => {}); wakeLock = null; return; }
    try {
      wakeLock = await navigator.wakeLock.request('screen');
    } catch {
      wantWake = false;
      toast(sx(tr("„Display an“ wird hier nicht unterstützt (iPhone: ab iOS 16.4)."), tr("„Display an“ geht hier nicht.")));
    }
  }
  // iOS gibt die Sperre beim Wechsel in den Hintergrund frei – beim Zurückkehren erneut anfordern.
  const onVisible = () => { if (document.visibilityState === 'visible' && wantWake) setWake(true); };
  document.addEventListener('visibilitychange', onVisible);

  // Schriftgröße und Größe der Griffbilder getrennt einstellen, Akkordleiste fixieren
  function displaySheet() {
    // Tabs werden als Bild gezeichnet: Sie wachsen erst beim Neuzeichnen mit
    let redraw = 0;
    const redrawTabs = () => { if (!tabs.size) return; clearTimeout(redraw); redraw = setTimeout(render, 120); };
    const range = (value, min, max, step, onInput) => {
      const r = h('input', { type: 'range', class: 'slider', min, max, step, value });
      r.addEventListener('input', () => onInput(Number(r.value)));
      return r;
    };
    // Vorschlag: Capo, mit dem der Song gleich klingt und leichter zu greifen ist
    const capoHint = h('div');
    const drawCapoHint = () => {
      const names = allChordNames(song);
      const s = suggestCapo(names, inst(), { songCapo: songCapo(), semis: showSemis, current: showCapo ?? songCapo() });
      fill(capoHint, s && h('button', { class: 'btn block capo-hint', onClick: () => { showCapo = s.capo; capoStepper.set(s.capo); render(); drawCapoHint(); } },
        tr("Leichter {0}: {1} von {2} leichte Griffe", s.capo ? tr("mit Capo {0}", s.capo) : tr("ohne Capo"), s.easy, names.length)));
    };
    const capoStepper = stepper({ value: showCapo ?? songCapo(), min: 0, max: 12, format: (v) => (v ? tr('{0}. Bund', v) : tr("Ohne")), onChange: (v) => { showCapo = v; render(); drawCapoHint(); } });
    const body = h('div', null,
      h('div', { class: 'form-group' },
        h('div', { class: 'form-row slider-row' }, h('span', { class: 'lbl small-a' }, 'A'),
          range(scale, 0.8, 1.6, 0.05, (v) => { scale = v; main.style.setProperty('--vs', v * deviceScale()); db.setSetting('viewScale', v); redrawTabs(); }), h('span', { class: 'lbl big-a' }, 'A')),
        h('div', { class: 'form-row slider-row' }, h('span', { class: 'lbl' }, icon('grid', 'small')),
          range(cscale, 0.8, 2.2, 0.1, (v) => { cscale = v; main.style.setProperty('--cs', v * deviceScale()); db.setSetting('chordScale', v); }), h('span', { class: 'lbl' }, icon('grid')))),
      h('p', { class: 'form-foot' }, tr("Oben: Text und Tabs. Unten: Griffbilder.")),
      h('div', { class: 'form-group' },
        formRow(tr("Akkorde in diesem Song"), segmented([{ value: '', label: tr("Standard") }, { value: 'inline', label: tr("Nebeneinander") }, { value: 'rows', label: tr("Untereinander") }], song.chordLayout || '', (v) => {
          if (v) song.chordLayout = v; else delete song.chordLayout;
          save();
          render();
        })),
        // Spalten (Querformat/PC, ohne Songtext): Automatisch = eine breite Spalte bei langen Tabs, sonst zwei
        formRow(tr("Spalten in diesem Song"), segmented([{ value: '', label: tr("Automatisch") }, { value: '1', label: '1' }, { value: '2', label: '2' }], song.cols ? String(song.cols) : '', (v) => {
          if (v) song.cols = Number(v); else delete song.cols;
          save();
          render();
        }), tr("im Querformat und am PC")),
        formRow(tr("Griffe fixieren"), toggle(pinned, (v) => setPinned(v)), tr("bleiben beim Scrollen oben")),
        formRow(tr("Abschnitte unten"), toggle(jumpOn, (v) => { jumpOn = v; db.setSetting('jumpBar', v); drawJump(); }), tr("zum Springen beim Spielen")),
        formRow(tr("Antippen blättert weiter"), toggle(tapNext, (v) => { tapNext = v; db.setSetting('tapNext', v); render(); }), tr("auch auf Tabs und Akkorden")),
        formRow(tr("Fortschrittsbalken"), toggle(secProg, (v) => { secProg = v; db.setSetting('secProgress', v); view.classList.toggle('no-sec-prog', !v); }), tr("zeigt, wie weit du im Abschnitt bist"))),
      h('div', { class: 'form-label' }, tr("Nur für die Anzeige")),
      h('div', { class: 'form-group' },
        formRow(tr("Tonart"), stepper({ value: showSemis, min: -11, max: 11, format: (v) => (v > 0 ? `+${v}` : String(v)) + ' HT', onChange: (v) => { showSemis = v; render(); drawCapoHint(); } })),
        formRow(tr("Capo"), capoStepper),
        formRow(tr("Vereinfacht"), toggle(showSimple, (v) => { showSimple = v; render(); }), tr("Cmaj7 wird C, Am7 wird Am, G/B wird G"))),
      capoHint,
      note(tr("Akkorde und Tabs werden umgerechnet, beim Vereinfachen nur die Akkorde. Der Song bleibt unverändert. Gilt, bis du ihn schließt."), tr("Nur zum Ansehen, bis du den Song schließt."), { tag: 'p', cls: 'form-foot' }));
    drawCapoHint();
    sheet({ title: tr("Darstellung"), body, right: { label: tr("Fertig"), bold: true } });
  }
  function setPinned(v) {
    pinned = v;
    db.setSetting('chordPin', v);
    render();
  }

  // ---------- Versionen und Schlagworte ----------
  const goVersion = (v) => {
    if (v.id === song.id) return;
    try { if (mode === 'edit') sessionStorage.setItem(RESUME_EDIT, v.id); } catch { /* egal */ }
    location.replace('#/song/' + encodeURIComponent(v.id));
  };
  async function newVersion() {
    const name = await ask(tr("Neue Version"), { placeholder: tr("z. B. Capo 2, vereinfacht, Live"), ok: tr("Anlegen"), message: tr("Eine Kopie dieses Songs mit eigenem Namen. Sie erscheint in der Liste nicht doppelt, sondern hier als Umschalter.") });
    if (name == null) return;
    await db.flush();
    const v = await createVersion(song, name);
    try { sessionStorage.setItem(RESUME_EDIT, v.id); } catch { /* egal */ }
    location.replace('#/song/' + encodeURIComponent(v.id));
  }
  // Bestehenden Song (samt seinen Fassungen) als Version an einen anderen Song hängen
  async function joinAsVersion() {
    await db.flush();
    const own = versionKey(song);
    const norm = (t) => String(t || '').toLowerCase().replace(/[^a-z0-9äöüß]+/g, ' ').trim();
    const heads = groupedSongs((await db.getAll('songs')).filter((s) => versionKey(s) !== own))
      .sort((a, b) => (norm(b.title) === norm(song.title)) - (norm(a.title) === norm(song.title)) || a.title.localeCompare(b.title, 'de'));
    const search = h('input', { class: 'field search-field', type: 'search', placeholder: tr("Suchen"), autocomplete: 'off' });
    const list = h('ul', { class: 'list' });
    let ctl;
    const pick = async (target) => {
      ctl.close();
      const name = await ask(tr("Name dieser Version"), { value: song.capo ? tr("Capo {0}", song.capo) : '', placeholder: tr("z. B. Capo 2, vereinfacht, Live"), ok: tr("Zusammenfügen"),
        message: tr("„{0}“ wird eine Version von „{1}“. In der Liste steht der Song danach nur noch einmal.", song.title, target.title) });
      if (name == null) return;
      const key = versionKey(target);
      for (const v of versions) {
        const fresh = v.id === song.id ? song : await db.get('songs', v.id);
        if (!fresh) continue;
        fresh.versionOf = key;
        if (fresh.id === song.id) fresh.versionName = name.trim().slice(0, 40) || tr("Version");
        else if (!fresh.versionName) fresh.versionName = versionLabel(fresh) === tr("Original") ? tr("Version") : versionLabel(fresh);
        fresh.title = target.title;
        fresh.artist = target.artist;
        touch(fresh);
        await db.put('songs', fresh);
      }
      toast(tr("Als Version hinzugefügt"));
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    };
    const draw = () => {
      const q = search.value.trim().toLowerCase();
      list.replaceChildren(...heads.filter((s) => !q || `${s.title} ${s.artist || ''}`.toLowerCase().includes(q)).map((s) => h('li', { class: 'row' },
        h('button', { class: 'row-main', onClick: () => pick(s) },
          h('div', { class: 'row-text' }, h('div', { class: 'row-title' }, s.title), (s.artist || s.capo) && h('div', { class: 'row-sub' }, [s.artist, s.capo && tr("Capo {0}", s.capo)].filter(Boolean).join(' · ')))))));
    };
    search.addEventListener('input', draw);
    draw();
    ctl = sheet({ title: tr("Als Version hinzufügen zu …"), body: h('div', null, search, h('div', { style: 'height:10px' }), list), full: true, left: { label: tr("Abbrechen") } });
  }
  async function renameVersion() {
    const name = await ask(tr("Version umbenennen"), { value: versionLabel(song), ok: tr("Sichern") });
    if (!name?.trim()) return;
    song.versionName = name.trim().slice(0, 40);
    save();
    versions = await listVersions(song);
    render();
  }
  // Titel und Künstler gelten für alle Fassungen
  async function syncSiblings() {
    for (const v of versions) {
      if (v.id === song.id || (v.title === song.title && v.artist === song.artist)) continue;
      const fresh = await db.get('songs', v.id);
      if (!fresh) continue;
      fresh.title = song.title;
      fresh.artist = song.artist;
      touch(fresh);
    }
    versions = await listVersions(song);
  }
  function extras() {
    const edit = mode === 'edit';
    const tags = song.tags || [];
    const verRow = (versions.length > 1 || edit) && h('div', { class: 'pills ver-row', role: 'tablist', 'aria-label': tr("Versionen") },
      versions.length > 1 && versions.map((v) => h('button', { class: 'pill' + (v.id === song.id ? ' on' : ''), role: 'tab', 'aria-selected': String(v.id === song.id), onClick: () => goVersion(v) }, versionLabel(v))),
      edit && h('button', { class: 'pill dash', onClick: newVersion }, icon('plus', 'small'), tr("Version")));
    const tagRow = (tags.length || edit) && h('div', { class: 'pills tag-row' },
      tags.map((t) => h('button', { class: 'pill tag-chip', onClick: () => (edit ? editTags() : openTag?.(t)) }, icon('tag', 'small'), t)),
      edit && h('button', { class: 'pill dash', onClick: editTags }, icon('plus', 'small'), tr("Schlagwort")));
    // Beim Bearbeiten ohne Versionen und Schlagworte: beide „+“ in einer Zeile statt zwei, dann kommen die Akkorde früher
    if (edit && versions.length <= 1 && !tags.length) {
      return h('div', { class: 'song-extras' }, h('div', { class: 'pills extras-row' },
        h('button', { class: 'pill dash', onClick: newVersion }, icon('plus', 'small'), tr("Version")),
        h('button', { class: 'pill dash', onClick: editTags }, icon('plus', 'small'), tr("Schlagwort"))));
    }
    return (verRow || tagRow) ? h('div', { class: 'song-extras' }, verRow, tagRow) : null;
  }
  const editTags = () => openTagEditor([song], { onDone: render });

  // ---------- Kopf ----------
  function head() {
    const title = autogrow(h('textarea', { class: 'song-title', rows: 1, value: song.title, placeholder: tr("Titel"), 'aria-label': tr("Titel"), enterkeyhint: 'next' }));
    const artist = h('input', { class: 'song-artist', value: song.artist, placeholder: tr("Künstler"), 'aria-label': tr("Künstler"), enterkeyhint: 'done', autocomplete: 'off' });
    title.addEventListener('input', () => {
      if (title.value.includes('\n')) title.value = title.value.replace(/\n/g, ' ');
      song.title = title.value.trim() || tr("Ohne Titel");
      navTitle.textContent = song.title;
      const other = inspector.querySelector(tr("input[aria-label=\"Titel\"]"));
      if (other) other.value = title.value;
      save();
    });
    title.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); if (useInspector()) title.blur(); else artist.focus(); } });
    artist.addEventListener('input', () => { song.artist = artist.value.trim(); save(); });
    artist.addEventListener('keydown', (e) => { if (e.key === 'Enter') artist.blur(); });
    const parts = metaParts(song);
    const notes = autogrow(h('textarea', { class: 'song-notes', rows: 1, value: song.notes, placeholder: tr("Notizen zum Song …"), 'aria-label': tr("Notizen zum Song") }));
    notes.addEventListener('input', () => { song.notes = notes.value; save(); });
    return h('div', { class: 'song-head' },
      song.sample && h('div', { class: 'sample-note' }, tr("Beispieldaten – in den Einstellungen mit einem Tipp entfernbar.")),
      title, h('div', { class: 'c-only' }, artist),
      h('button', { class: 'meta-row', onClick: openDetails, 'aria-label': tr("Details bearbeiten") },
        parts.length ? parts.map((p) => h('span', { class: 'meta-chip c-only' }, p)) : h('span', { class: 'meta-chip add c-only' }, icon('plus', 'small'), tr("Capo, Stimmung, Tempo")),
        h('span', { class: 'meta-chip s-only' }, INSTRUMENTS[inst()].label, icon('fold', 'small')),
        song.artist ? h('span', { class: 'meta-chip s-only' }, song.artist) : h('span', { class: 'meta-chip dash s-only' }, tr("+ Künstler")),
        parts.filter((p) => p !== INSTRUMENTS[inst()].label).map((p) => h('span', { class: 'meta-chip s-only' }, p)),
        !song.capo && h('span', { class: 'meta-chip dash s-only' }, tr("+ Capo")),
        !song.bpm && h('span', { class: 'meta-chip dash s-only' }, tr("+ Tempo")),
        song.play ? h('span', { class: 'meta-chip s-only' }, song.play) : h('span', { class: 'meta-chip dash s-only' }, tr("+ Strumming"))),
      notes);
  }

  // Alle Griffe des Songs – auch weitere Varianten mit gleichem Namen, die (noch) in keiner Akkordfolge stehen
  function chordStrip() {
    const list = songChordList(song, inst());
    const items = () => song.sections.flatMap((sec) => sec.blocks.filter((b) => b.type === 'chords').flatMap((b) => b.items));
    const missing = [...new Set(items().filter((it) => isChordName(it.name) && !findChord(it.name, it.chordId, inst())).map((it) => it.name))];
    const card = ({ ch, name, label, used }) => h('button', {
      class: 'chord-card small' + (used ? '' : ' unused'), html: diagramSVG({ ...ch, name: label }), 'aria-label': tr("Griff {0} bearbeiten", label),
      onClick: () => openDiagramEditor({
        chord: ch, name, instrument: inst(), songId: song.id,
        // Nur Stellen mit genau diesem Griff übernehmen den geänderten Griff
        onSave: (c) => { for (const x of items()) if (findChord(x.name, x.chordId, inst())?.id === ch.id) linkChord(x, c); save(); render(); },
        onDelete: (c) => { for (const x of items()) if (x.chordId === c.id) delete x.chordId; save(); render(); },
      }),
    });
    // Vorhandener Griff übernommen: mitgelieferte und Bibliotheks-Griffe als Song-Griff merken, damit sie oben stehen und zuerst vorgeschlagen werden
    const added = async (c) => {
      if (c.songId !== song.id && !songChordList(song, inst()).some((x) => x.name === c.name && sameGrip(x.ch, c))) {
        const { id, builtin, updatedAt, ...rest } = c;
        await saveUserChord({ ...clone(rest), id: 'u' + uid(), createdAt: now(), songId: song.id });
      }
      render();
    };
    // Bibliothek zum Antippen: vorhandene Griffe in den Song übernehmen oder wieder entfernen, neue zeichnen
    const inSong = (c) => songChordList(song, inst()).find((x) => x.name === c.name && sameGrip(x.ch, c));
    const pickGripsForSong = () => openChordLibrary({ instrument: inst(), collect: {
      songId: song.id, added, has: (c) => !!inSong(c),
      toggle: async (c) => {
        const x = inSong(c);
        if (!x) return added(c);
        if (x.used) { toast(tr("{0} wird in der Akkordfolge benutzt.", c.name)); return; }
        for (const y of songChords(song.id, inst())) if (y.name === c.name && sameGrip(y, c)) await deleteUserChord(y.id);
        render();
      },
    } });
    const add = h('button', { class: 'chord-card small add-grip', 'aria-label': tr("Griff hinzufügen"), onClick: pickGripsForSong },
      icon('plus'), h('span', null, tr("Griff")));
    const gap = (name) => h('button', { class: 'chord-missing', 'aria-label': tr("Griff für {0} fehlt, jetzt anlegen", name), onClick: () => addMissingGrip(name) }, h('b', null, name), h('small', null, tr("Griff fehlt")), icon('plus', 'small'));
    return h('div', { class: 'chord-strip-wrap' + (list.length || missing.length ? '' : ' no-grips') }, scrollX(h('div', { class: 'chord-strip' }, list.map(card), missing.map(gap), add)));
  }

  // Neue Abschnitte und Blöcke blenden ein; beim ersten Aufbau bleibt alles ruhig
  const seen = new Set();
  let seenReady = false;
  const fresh = (id) => { if (seen.has(id)) return ''; seen.add(id); return seenReady ? ' enter' : ''; };

  // ---------- Abschnitte ----------
  function sectionEl(sec, i) {
    const folded = collapsed.has(sec.id);
    const filled = sec.blocks.filter((b) => !blockIsEmpty(b, tabs)).length;
    const sorell = isSorell(); // Plekto baut eingeklappte Abschnitte mit auf, damit das Aufklappen sofort und weich geht
    const doc = (!folded || sorell) && h('div', { class: 'sec-doc' }, sec.blocks.map((b, bi) => blockEl(sec, b, bi)));
    // Leerer Abschnitt: Meist kommen Akkorde rein – ein Tipp öffnet direkt die Akkordeingabe, Tab und Notiz daneben.
    // Hat er schon Inhalt, fragt „+“ wie bisher, was dazukommen soll.
    const addBtn = (!folded || sorell) && (sec.blocks.length
      ? h('button', { class: 'add-block-btn', 'aria-label': tr("Zu „{0}“ hinzufügen", sec.name), onClick: (e) => addMenu(sec, e.currentTarget) }, icon('plus', 'small'))
      : h('div', { class: 'add-first' },
        h('button', { class: 'add-block-btn', 'aria-label': tr("Akkorde zu „{0}“ hinzufügen", sec.name), onClick: () => addBlock(sec, 'chords') }, icon('plus', 'small'), h('span', null, tr("Akkorde"))),
        h('button', { class: 'add-block-btn soft', 'aria-label': tr("Tab zu „{0}“ hinzufügen", sec.name), onClick: () => addBlock(sec, 'tab') }, h('span', null, tr("Tab"))),
        h('button', { class: 'add-block-btn soft', 'aria-label': tr("Notiz zu „{0}“ hinzufügen", sec.name), onClick: () => addBlock(sec, 'notes') }, h('span', null, tr("Notiz"))),
        blockClip && h('button', { class: 'add-block-btn soft', 'aria-label': tr("Kopiertes einfügen"), onClick: () => pasteBlock(sec) }, icon('paste', 'small'), h('span', null, tr("Einfügen")))));
    // Plekto: Der Name steht direkt editierbar im Kopfband
    const nameEdit = sorell && h('input', { class: 'sec-name-input', value: sec.name || '', placeholder: tr("Abschnitt"), autocomplete: 'off', enterkeyhint: 'done', 'aria-label': tr("Name des Abschnitts"), style: `--len:${Math.max(4, (sec.name || tr("Abschnitt")).length)}` });
    if (nameEdit) {
      nameEdit.addEventListener('input', () => nameEdit.style.setProperty('--len', Math.max(4, nameEdit.value.length)));
      nameEdit.addEventListener('keydown', (e) => { if (e.key === 'Enter') nameEdit.blur(); });
      nameEdit.addEventListener('change', () => { const v = nameEdit.value.trim(); if (v && v !== sec.name) { sec.name = v; save(); render(); } else nameEdit.value = sec.name; });
    }
    const beingEdited = sec.blocks.some((b) => b.id === editing?.id);
    return h('section', { class: 'sec' + (folded ? ' collapsed' : '') + fresh(sec.id), 'data-sec': sec.id, 'data-kind': sectionKind(sec.name) || null },
      h('div', { class: 'sec-head' },
        sorell
          ? [h('button', { class: 'sec-foldbtn', 'aria-expanded': String(!folded), 'aria-label': tr("{0} ein- oder ausklappen", sec.name), onClick: () => toggleFold(sec) }, icon('fold', 'small sec-fold')), icon('bars', 'small sec-bars'), nameEdit]
          : h('button', { class: 'sec-name', 'aria-expanded': String(!folded), onClick: () => toggleFold(sec) }, icon('chevron', 'small sec-chev c-only'), icon('bars', 'small sec-bars s-only'), sec.name || tr("Abschnitt")),
        (folded || sorell) && h('span', { class: 'sec-count' }, beingEdited ? tr("wird bearbeitet") : filled === 1 ? tr("1 Element") : tr("{0} Elemente", filled)),
        h('button', { class: 'icon-btn sec-more', 'aria-label': tr("Optionen für {0}", sec.name), onClick: () => sectionMenu(sec, i) }, icon('more'))),
      sorell ? h('div', { class: 'sec-body' }, h('div', { class: 'sec-body-in' }, doc, addBtn)) : [doc, addBtn]);
  }

  // Kompaktes Menü direkt am „+“: der neue Block erscheint sofort im Song
  function addMenu(sec, anchor) {
    popMenu(anchor, [
      ...Object.entries(BLOCKS).filter(([type]) => type !== 'strum').map(([type, info]) => ({ label: info.label, icon: info.icon, onClick: () => addBlock(sec, type) })),
      blockClip && { label: tr("Kopiertes einfügen"), icon: 'paste', onClick: () => pasteBlock(sec) },
    ]);
  }

  // Ein Knopf statt vieler: die Abschnitt-Vorlagen erscheinen erst im Menü.
  // „Wie Chorus“ wiederholt einen vorhandenen Abschnitt samt Akkorden und Tabs – so tippt man nichts doppelt.
  function addSectionMenu(e) {
    const filled = song.sections.filter((s) => s.blocks.some((b) => !blockIsEmpty(b, tabs)));
    const sources = [...new Map(filled.map((s) => [s.name.toLowerCase(), s])).values()].slice(-6);
    popMenu(e.currentTarget, [
      sources.length > 0 && { section: tr("Wiederholen") },
      ...sources.map((s) => ({ label: tr("Wie „{0}“", s.name), icon: 'copy', onClick: () => repeatSection(s) })),
      sources.length > 0 && { section: tr("Neu") },
      ...SECTION_PRESETS.map((n) => ({ label: n, icon: 'music', onClick: () => addSection(nextName(n)) })),
      { label: tr("Eigener Name …"), icon: 'rename', onClick: async () => { const n = await ask(tr("Neuer Abschnitt"), { placeholder: tr("Name, z. B. Zwischenspiel"), ok: tr("Hinzufügen") }); if (n) addSection(n); } },
    ]);
  }
  function addSectionEl() {
    const label = song.sections.length ? (useInspector() ? tr("Abschnitt hinzufügen") : tr("Abschnitt")) : tr("Ersten Abschnitt anlegen");
    return h('div', { class: 'add-section' },
      h('button', { class: 'add-sec-btn glass', onClick: addSectionMenu }, icon('plus', 'small'), label),
      isSorell() && !useInspector() && song.sections.length > 0 && [
        h('button', { class: 'glass-btn add-media', 'aria-label': tr("Foto hinzufügen"), onClick: () => addPhotoMenu(song.id, () => media.refresh()) }, icon('camera', 'small')),
        h('button', { class: 'glass-btn add-media', 'aria-label': tr("Aufnahme hinzufügen"), onClick: () => openRecorder(song.id, () => media.refresh()) }, icon('mic', 'small')),
      ]);
  }

  // Neuer, leerer Song: Gerüst mit einem Tipp oder alles als Text schreiben
  function quickStart() {
    const tpl = (label, names, first) => h('button', { class: 'qs-tpl', onClick: () => {
      const secs = names.map((n) => newSection(n));
      song.sections.push(...secs);
      addBlock(secs[0], first);
    } }, label);
    return h('div', { class: 'quick-start' },
      h('div', { class: 'qs-title' }, tr("Wie willst du anfangen?")),
      h('div', { class: 'qs-tpls' },
        tpl(tr("Verse · Chorus"), [tr("Verse"), tr("Chorus")], 'chords'),
        tpl(tr("Intro · Verse · Chorus · Bridge · Outro"), [tr("Intro"), tr("Verse"), tr("Chorus"), tr("Bridge"), tr("Outro")], 'chords'),
        tpl(tr("Nur Akkorde"), [tr("Akkorde")], 'chords'),
        tpl(tr("Riff / Tab"), [tr("Riff")], 'tab')),
      h('button', { class: 'qs-text', onClick: () => openImporter({ intoSong: song, onDone: afterImport }) },
        icon('doc'),
        h('span', { class: 'qs-text-body' }, h('b', null, tr("Aus Text erstellen")), h('small', null, tr("„[Verse] Am F C G x2“ wird zu Abschnitten, Akkorden, Anschlag und Tabs."))),
        icon('chevron', 'small')),
      addSectionEl());
  }

  // Strophen werden durchnummeriert (Verse 2, Verse 3 …), andere Abschnitte behalten ihren Namen
  function nextName(name) {
    if (sectionKind(name) !== 'verse') return name;
    const base = name.replace(/\s*\d+$/, '');
    const taken = new Set(song.sections.map((s) => s.name.toLowerCase()));
    if (!taken.has(base.toLowerCase()) && !song.sections.some((s) => s.name.toLowerCase().startsWith(base.toLowerCase() + ' '))) return name;
    let n = 2;
    while (taken.has(`${base} ${n}`.toLowerCase())) n++;
    return `${base} ${n}`;
  }

  async function repeatSection(src) {
    const c = await cloneSectionInto(src);
    // Strophen haben eigenen Text: nur Akkorde, Anschlag und Tabs übernehmen
    if (sectionKind(src.name) === 'verse') c.blocks = c.blocks.filter((b) => b.type !== 'notes');
    c.name = nextName(src.name);
    song.sections.push(c);
    save();
    render();
    toast(tr("„{0}“ wie „{1}“ angelegt", c.name, src.name));
    requestAnimationFrame(() => main.querySelector(`[data-sec="${c.id}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }));
  }

  function addSection(name) {
    const sec = newSection(name);
    song.sections.push(sec);
    save();
    render();
    requestAnimationFrame(() => main.querySelector(`[data-sec="${sec.id}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }));
  }

  async function renameSection(sec) {
    const n = await ask(tr("Abschnitt umbenennen"), { value: sec.name, ok: tr("Sichern") });
    if (!n) return;
    sec.name = n;
    save();
    render();
  }

  function moveSection(i, d) {
    const s = song.sections;
    [s[i], s[i + d]] = [s[i + d], s[i]];
    save();
    render();
  }

  async function cloneSectionInto(sec) {
    const c = clone(sec);
    c.id = uid();
    c.name = sec.name;
    const puts = [];
    for (const b of c.blocks) {
      b.id = uid();
      if (b.items) b.items.forEach((x) => { x.id = uid(); });
      if (b.type === 'tab' && tabs.get(b.tabId)) {
        const t = cloneTab(tabs.get(b.tabId), song.id);
        tabs.set(t.id, t);
        b.tabId = t.id;
        puts.push(['tabs', t]);
      }
    }
    await db.putMany(puts);
    return c;
  }

  function sectionMenu(sec, i) {
    const n = song.sections.length;
    actionSheet(sec.name, [
      { label: tr("Umbenennen"), quick: tr("Umbenennen"), icon: 'rename', onClick: () => renameSection(sec) },
      { label: collapsed.has(sec.id) ? tr("Aufklappen") : tr("Einklappen"), quick: collapsed.has(sec.id) ? tr("Aufklappen") : tr("Einklappen"), icon: 'fold', onClick: () => toggleFold(sec) },
      { label: tr("Duplizieren"), quick: tr("Duplizieren"), icon: 'copy', onClick: async () => { song.sections.splice(i + 1, 0, await cloneSectionInto(sec)); save(); render(); toast(tr("Abschnitt dupliziert")); } },
      i > 0 && { label: tr("Nach oben"), icon: 'up', onClick: () => moveSection(i, -1) },
      i < n - 1 && { label: tr("Nach unten"), icon: 'down', onClick: () => moveSection(i, 1) },
      n > 2 && { label: tr("Reihenfolge ändern …"), icon: 'sort', onClick: openReorder },
      { label: tr("Abschnitt löschen"), icon: 'trash', destructive: true, onClick: () => deleteSection(sec, i) },
    ]);
  }

  async function deleteSection(sec, i) {
    const filled = sec.blocks.filter((b) => !blockIsEmpty(b, tabs)).length;
    if (filled && !(await confirmDialog(tr("Abschnitt löschen?"), sx(tr("„{0}“ enthält {1} {2}. Du kannst das mit ↶ oben rückgängig machen.", sec.name, filled, filled === 1 ? tr("Element") : tr("Elemente")), tr("Mit ↶ rückgängig.")), { ok: tr("Löschen"), destructive: true }))) return;
    song.sections.splice(i, 1);
    for (const b of sec.blocks) if (b.type === 'tab' && b.tabId) { if (tabs.has(b.tabId)) trash.set(b.tabId, tabs.get(b.tabId)); tabs.delete(b.tabId); await db.removeNow('tabs', b.tabId); }
    save();
    removeAnimated(main, '[data-sec]', main.querySelector(`[data-sec="${sec.id}"]`), (x) => x.dataset.sec, render);
  }

  function openReorder() {
    const list = h('ul', { class: 'list reorder' });
    const draw = () => list.replaceChildren(...song.sections.map((sec, i) => h('li', { class: 'row' },
      h('span', { class: 'drag-handle', 'aria-hidden': 'true' }, icon('reorder')),
      h('span', { class: 'row-main static' }, h('span', { class: 'reorder-idx' }, i + 1), h('span', { class: 'row-title' }, sec.name)),
      h('button', { class: 'icon-btn', disabled: i === 0, 'aria-label': tr("Nach oben"), onClick: () => { moveSection(i, -1); draw(); } }, icon('up')),
      h('button', { class: 'icon-btn', disabled: i === song.sections.length - 1, 'aria-label': tr("Nach unten"), onClick: () => { moveSection(i, 1); draw(); } }, icon('down')))));
    dragSort(list, (from, to) => { const [x] = song.sections.splice(from, 1); song.sections.splice(to, 0, x); save(); render(); draw(); });
    draw();
    sheet({ title: tr("Reihenfolge"), body: h('div', null, list, note(tr("Am Griff ≡ ziehen oder die Pfeile benutzen. Die Reihenfolge gilt im Song und im PDF."), tr("Ziehen oder Pfeile nutzen."), { tag: 'p', cls: 'hint', style: 'margin-top:12px' })), right: { label: tr("Fertig"), bold: true } });
  }

  // ---------- Blöcke ----------
  // Die Blöcke fließen wie ein Dokument ineinander; Art und Menü stehen nur dezent am Rand
  // und werden erst beim Bearbeiten deutlich.
  let touchedBlock = null; // zuletzt angetippter Block: sein Menü bleibt nach dem Zurückkommen sichtbar
  function blockEl(sec, b, bi) {
    let content;
    const active = editing?.id === b.id;
    if (b.type === 'chords' && active) {
      content = progressionEditor(b, song, { state: editing, onChange: save, onDone: () => { editing = null; render(); } });
    } else if (b.type === 'chords') content = h('button', { class: 'block-main', 'aria-label': tr("Akkordfolge bearbeiten"), onClick: () => editBlock(b) }, progressionView(b, inst(), chordLabels(song, inst()), chordLayoutOf(song)));
    else if (b.type === 'strum') content = h('button', { class: 'block-main', 'aria-label': tr("Anschlagmuster bearbeiten"), onClick: () => editBlock(b) }, strumView(b));
    else if (b.type === 'tab') {
      const t = tabs.get(b.tabId);
      content = h('div', { class: 'block-main', role: 'button', tabindex: '0', onClick: () => editBlock(b), onKeydown: (e) => { if (e.key === 'Enter') editBlock(b); } },
        !t ? h('div', { class: 'empty-hint' }, tr("Tippen, um einen Tab anzulegen"))
          : isEmptyTab(t) ? h('div', { class: 'empty-hint' }, tr("Leerer Tab – tippen zum Bearbeiten"))
            : [b.repeat > 1 && h('div', { class: 'tab-rep' }, h('span', { class: 'pl-rep' }, tr("{0}× spielen", b.repeat))), tabView(t, { tuning: song.tuning, colW: 24, rowH: 20, top: 28, fs: 17, fill: isSorell() })]);
    } else {
      const ta = autogrow(h('textarea', { class: 'note-text', rows: 1, value: b.text, placeholder: tr("Notiz, Hinweis zum Spielen …"), 'aria-label': tr("Notiz") }));
      ta.addEventListener('input', () => { b.text = ta.value; save(); });
      content = h('div', { class: 'block-main' }, ta);
    }
    const kind = b.type === 'tab' ? tabs.get(b.tabId)?.name || tr("Tab") : b.type === 'chords' && b.name ? b.name : BLOCKS[b.type].label;
    const el = h('div', { class: 'block block-' + b.type + (active ? ' active' : '') + (touchedBlock === b.id ? ' touched' : '') + fresh(b.id), 'data-block': b.id },
      h('div', { class: 'block-head' },
        h('span', { class: 'block-kind' }, icon(BLOCKS[b.type].icon, 'small'), kind, besideHere(sec, b) && h('span', { class: 'block-beside' }, tr("daneben"))),
        h('button', { class: 'block-more', 'aria-label': tr("{0}: Optionen", BLOCKS[b.type].label), onClick: () => blockMenu(sec, b, bi) }, icon('more', 'small'))),
      content);
    // Plekto: Das Menü ist meist ausgeblendet, darum öffnet es auch durch langes Drücken (Notizen brauchen das Drücken zum Markieren)
    if (isSorell() && !active && b.type !== 'notes') longPress(el, () => blockMenu(sec, b, bi));
    return el;
  }

  function editBlock(b, { focus = false } = {}) {
    touchedBlock = b.id;
    if (b.type === 'chords') {
      editing = { id: b.id, sel: -1, at: b.items.length };
      render();
      const el = main.querySelector(`[data-block="${b.id}"]`);
      if (focus) el?.querySelector('.pe-input')?.focus();
      requestAnimationFrame(() => el?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }));
    } else if (b.type === 'strum') openStrumEditor(b, () => { save(); render(); });
    else if (b.type === 'tab') openTab(b);
  }

  async function openTab(b) {
    let t = tabs.get(b.tabId);
    if (!t) {
      t = newTab(song.id, tr("Tab"), stringsOf(inst()));
      b.tabId = t.id;
      tabs.set(t.id, t);
      await db.put('tabs', t);
      save();
    }
    openTabEditor(t, { tuning: song.tuning, bpm: song.bpm, capo: song.capo, song, onChange: () => { saveTab(t); save(); }, onClose: () => render() });
  }

  async function addBlock(sec, type) {
    const b = newBlock(type);
    if (type === 'tab') {
      const t = newTab(song.id, sec.name ? `${sec.name}-Tab` : tr("Tab"), stringsOf(inst()));
      tabs.set(t.id, t);
      b.tabId = t.id;
      db.put('tabs', t);
    }
    sec.blocks.push(b);
    save();
    render();
    if (type === 'notes') main.querySelector(`[data-block="${b.id}"] textarea`)?.focus();
    else editBlock(b, { focus: true });
  }

  function copyBlock(b) {
    blockClip = { block: clone(b), tab: b.type === 'tab' && tabs.get(b.tabId) ? clone(tabs.get(b.tabId)) : null };
    try { localStorage.setItem(CLIP_KEY, JSON.stringify(blockClip)); } catch { /* ignorieren */ }
    toast(sx(tr("Kopiert – über „Einfügen“ in jedem Abschnitt und Song einfügen"), tr("Kopiert")));
    render();
  }

  async function insertCopy(sec, src, srcTab, index, suffix = '') {
    const b = cloneBlock(src);
    if (b.type === 'tab') {
      if (srcTab) {
        const t = cloneTab(srcTab, song.id);
        if (suffix) t.name += suffix;
        tabs.set(t.id, t);
        b.tabId = t.id;
        await db.put('tabs', t);
      } else b.tabId = null;
    }
    sec.blocks.splice(index, 0, b);
    save();
    render();
  }

  const pasteBlock = (sec) => insertCopy(sec, blockClip.block, blockClip.tab, sec.blocks.length);

  function moveBlock(sec, bi, d) {
    const si = song.sections.indexOf(sec);
    const target = bi + d;
    if (target >= 0 && target < sec.blocks.length) {
      [sec.blocks[bi], sec.blocks[target]] = [sec.blocks[target], sec.blocks[bi]];
    } else {
      const other = song.sections[si + d];
      if (!other) return;
      const [b] = sec.blocks.splice(bi, 1);
      if (d < 0) other.blocks.push(b); else other.blocks.unshift(b);
      toast(tr("Nach „{0}“ verschoben", other.name));
    }
    save();
    render();
  }

  const besideHere = (sec, b) => { const order = byKind(sec.blocks), prev = order[order.indexOf(b) - 1]; return !!prev && wantsBeside(prev, b, { tabs, layout: chordLayoutOf(song) }); };
  function blockMenu(sec, b, bi) {
    const si = song.sections.indexOf(sec);
    const canUp = bi > 0 || si > 0, canDown = bi < sec.blocks.length - 1 || si < song.sections.length - 1;
    const t = tabs.get(b.tabId);
    actionSheet(BLOCKS[b.type].label, [
      b.type !== 'notes' && { label: tr("Bearbeiten"), quick: tr("Bearbeiten"), icon: 'pencil', onClick: () => editBlock(b) },
      // Mehrere Akkordfolgen in einem Abschnitt unterscheiden, z. B. „Teil A“, „Übergang“, „Ende“
      b.type === 'chords' && { label: b.name ? tr("Umbenennen …") : tr("Benennen …"), icon: 'rename', onClick: async () => {
        const n = await ask(tr("Akkordfolge benennen"), { value: b.name || '', placeholder: tr("z. B. Teil A, Übergang, Ende"), ok: tr("Sichern"), message: tr("Leer lassen für keinen Namen.") });
        if (n == null) return;
        if (n) b.name = n.slice(0, 60); else delete b.name;
        save(); render();
      } },
      b.type === 'tab' && t && { label: tr("Tab umbenennen"), icon: 'rename', onClick: async () => { const n = await ask(tr("Tab benennen"), { value: t.name, ok: tr("Sichern") }); if (n) { t.name = n; saveTab(t); save(); render(); } } },
      b.type === 'tab' && t && { label: tr("Wiederholen{0} …", b.repeat > 1 ? `: ${b.repeat}×` : ''), icon: 'undo', onClick: () => actionSheet(tr("Wie oft wird der Tab gespielt?"), [1, 2, 3, 4, 6, 8].map((n) => ({
        label: n === 1 ? tr("Einmal") : `${n}×`, icon: (b.repeat || 1) === n ? 'check' : undefined,
        onClick: () => { if (n > 1) b.repeat = n; else delete b.repeat; save(); render(); },
      }))) },
      { label: tr("Kopieren"), quick: tr("Kopieren"), icon: 'copy', onClick: () => copyBlock(b) },
      { label: tr("Duplizieren"), quick: tr("Duplizieren"), icon: 'plus', onClick: () => insertCopy(sec, b, t, bi + 1, tr(' (Kopie)')) },
      // Zwei Elemente nebeneinander (PC und Handy quer); am Handy hochkant bleiben sie untereinander
      // „Das vorige“ ist das Element davor in der Ansicht (dort stehen Akkorde vor Tabs und Notizen)
      ...(() => {
        const order = byKind(sec.blocks), prev = order[order.indexOf(b) - 1];
        if (!prev) return [];
        const ctx = { tabs, layout: chordLayoutOf(song) };
        const auto = autoBeside(prev, b, ctx);
        return [wantsBeside(prev, b, ctx)
          ? { label: tr("Wieder untereinander"), icon: 'rows', onClick: () => { if (auto) b.beside = false; else delete b.beside; save(); render(); } }
          : { label: tr("Neben das vorige"), icon: 'columns', onClick: () => { if (auto) delete b.beside; else b.beside = true; save(); render(); toast(sx(tr("Steht am PC und im Querformat neben dem Element davor."), tr("Steht jetzt daneben (PC, quer)."))); } }];
      })(),
      canUp && { label: bi > 0 ? tr("Nach oben") : tr("Nach oben in „{0}“", song.sections[si - 1].name), icon: 'up', onClick: () => moveBlock(sec, bi, -1) },
      canDown && { label: bi < sec.blocks.length - 1 ? tr("Nach unten") : tr("Nach unten in „{0}“", song.sections[si + 1].name), icon: 'down', onClick: () => moveBlock(sec, bi, 1) },
      { label: tr("Löschen"), icon: 'trash', destructive: true, onClick: () => deleteBlock(sec, b) },
    ]);
  }

  async function deleteBlock(sec, b) {
    if (!blockIsEmpty(b, tabs) && !(await confirmDialog(tr("{0} löschen?", BLOCKS[b.type].label), sx(tr("Dieses Element wird aus dem Abschnitt entfernt."), tr("Wird entfernt.")), { ok: tr("Löschen"), destructive: true }))) return;
    sec.blocks.splice(sec.blocks.indexOf(b), 1);
    if (b.type === 'tab' && b.tabId) { if (tabs.has(b.tabId)) trash.set(b.tabId, tabs.get(b.tabId)); tabs.delete(b.tabId); await db.removeNow('tabs', b.tabId); }
    save();
    // Nur eine Ebene bewegen: Abschnitte und die Blöcke des betroffenen Abschnitts, sonst würden Blöcke doppelt verschoben
    removeAnimated(main, `[data-sec], [data-sec="${sec.id}"] [data-block]`, main.querySelector(`[data-block="${b.id}"]`), (x) => x.dataset.block || 's' + x.dataset.sec, render);
  }

  // Strumming für den ganzen Song. Abschnitte können weiter ein eigenes haben (Spielweise der Akkordfolge).
  function songPlayInput(attrs = {}) {
    const el = h('input', { type: 'text', value: song.play || '', placeholder: tr("z. B. D DU UDU"), autocomplete: 'off', autocapitalize: 'characters', 'aria-label': tr("Strumming für den ganzen Song"), ...attrs });
    el.addEventListener('input', () => { const v = el.value.replace(/\s+/g, ' ').trim(); if (v) song.play = v.slice(0, 120); else delete song.play; save(); });
    return el;
  }

  // Akkorde aufräumen: lange Reihen wie beim Import in Muster ×n zerlegen („G D Em C G D Em C …“ → „G D Em C ×4“).
  // Läuft lokal ohne KI. Folgen mit Spielweise oder Dauer je Akkord bleiben unangetastet. Rückgängig mit ↶.
  function tidyChords() {
    record();
    let changed = 0;
    for (const sec of song.sections) {
      const out = [];
      for (const b of sec.blocks) {
        if (b.type !== 'chords' || !b.items.length || b.items.some((it) => it.note || it.dur)) { out.push(b); continue; }
        const names = [], ids = new Map();
        for (let r = 0; r < (b.repeat || 1); r++) for (const it of b.items) {
          if (it.chordId && !ids.has(it.name)) ids.set(it.name, it.chordId);
          for (let k = 0; k < (it.rep || 1); k++) names.push(it.name);
        }
        const groups = compressChords(names);
        const count = groups.reduce((n, g) => n + g.items.length, 0);
        if (count >= b.items.length) { out.push(b); continue; } // wird nicht kürzer
        groups.forEach((g, gi) => {
          const items = g.items.map((x) => { const it = newChordItem(x.name, ids.get(x.name)); if (x.rep > 1) it.rep = Math.min(16, x.rep); return it; });
          if (gi === 0) { b.items = items; b.repeat = Math.min(16, g.repeat); out.push(b); }
          else out.push(newBlock('chords', { items, repeat: Math.min(16, g.repeat), ...(b.play ? { play: b.play } : {}) }));
        });
        changed++;
      }
      sec.blocks = out;
    }
    if (!changed) { toast(tr("Nichts aufzuräumen – die Akkorde sind schon kompakt."), 2200); return; }
    save();
    render();
    toast(changed === 1 ? tr("1 Akkordfolge aufgeräumt. Mit ↶ rückgängig.") : tr("{0} Akkordfolgen aufgeräumt. Mit ↶ rückgängig.", changed), 2800);
  }

  // ---------- Details ----------
  function openDetails() {
    const tuningSel = h('select', { 'aria-label': tr("Stimmung") });
    const tuningInput = h('input', { type: 'text', autocapitalize: 'characters', 'aria-label': tr("Eigene Stimmung") });
    const tuningRow = h('div', { class: 'form-row' }, h('span', { class: 'lbl' }, tr("Saiten (tief → hoch)")), tuningInput);
    // Stimmungsliste passend zum Instrument
    function fillTunings() {
      const list = INSTRUMENTS[inst()].tunings;
      const custom = !!song.tuning && !list.some((t) => t.notes === song.tuning);
      tuningSel.replaceChildren(...list.map((t, i) => h('option', { value: i === 0 ? '' : t.notes }, t.name)), h('option', { value: '__custom' }, tr("Eigene …")));
      tuningSel.value = custom ? '__custom' : (song.tuning === defaultTuning(inst()) ? '' : song.tuning);
      tuningInput.value = custom ? song.tuning : '';
      tuningInput.placeholder = inst() === 'ukulele' ? tr("z. B. A D F# B") : tr("z. B. D A D G B D");
      tuningRow.classList.toggle('hidden', !custom);
      tuningInput.classList.toggle('hidden', !custom);
    }
    fillTunings();
    const instSeg = h('div', { class: 'form-row' }, h('span', { class: 'lbl' }, tr("Instrument")),
      segmented(Object.entries(INSTRUMENTS).map(([value, i]) => ({ value, label: i.label })), inst(), (v) => {
        song.instrument = v;
        song.tuning = '';
        fillTunings();
        save();
        const other = [...tabs.values()].filter((t) => tabStrings(t) !== stringsOf(v)).length;
        toast(other ? sx(tr("{0}: Diagramme und neue Tabs passen sich an. Vorhandene Tabs behalten ihre Saitenzahl.", INSTRUMENTS[v].label), tr("Umgestellt auf {0}", INSTRUMENTS[v].label)) : tr("Umgestellt auf {0}", INSTRUMENTS[v].label), other ? 4200 : 1600);
      }));
    tuningSel.addEventListener('change', () => {
      const isCustom = tuningSel.value === '__custom';
      tuningRow.classList.toggle('hidden', !isCustom);
      tuningInput.classList.toggle('hidden', !isCustom);
      song.tuning = isCustom ? tuningInput.value.trim() : tuningSel.value;
      if (isCustom) tuningInput.focus();
      save();
    });
    tuningInput.addEventListener('input', () => { song.tuning = tuningInput.value.trim().replace(/\s+/g, ' '); save(); });

    const bpm = h('input', { type: 'number', inputmode: 'numeric', min: '20', max: '400', value: song.bpm || '', placeholder: '–', 'aria-label': tr("Tempo in BPM") });
    bpm.addEventListener('input', () => { const v = parseInt(bpm.value, 10); song.bpm = v > 0 && v < 1000 ? v : null; save(); });
    const ts = h('select', { 'aria-label': tr("Taktart") }, h('option', { value: '' }, tr("Keine")), TIME_SIGS.map((t) => h('option', { value: t }, t)));
    const play = songPlayInput();
    ts.value = song.timeSig || '';
    ts.addEventListener('change', () => { song.timeSig = ts.value; save(); });
    const title = h('input', { type: 'text', value: song.title, 'aria-label': tr("Titel") });
    title.addEventListener('input', () => { song.title = title.value.trim() || tr("Ohne Titel"); save(); });
    const artist = h('input', { type: 'text', value: song.artist, placeholder: tr("Optional"), 'aria-label': tr("Künstler") });
    artist.addEventListener('input', () => { song.artist = artist.value.trim(); save(); });

    const body = h('div', null,
      h('div', { class: 'form-group' }, formRow(tr("Titel"), title), formRow(tr("Künstler"), artist)),
      h('div', { class: 'form-group' },
        instSeg,
        formRow(tr("Stimmung"), tuningSel),
        tuningRow,
        formRow(tr("Capo"), stepper({ value: song.capo || 0, min: 0, max: 12, format: (v) => (v ? tr('{0}. Bund', v) : tr("Ohne")), onChange: (v) => { song.capo = v; save(); } })),
        formRow(tr("Tempo (BPM)"), bpm),
        formRow(tr("Taktart"), ts),
        formRow(tr("Strumming"), play, tr("für den ganzen Song"))),
      h('div', { class: 'form-group' },
        formRow(tr("Songtext anzeigen"), toggle(!!song.showLyrics, (v) => setLyrics(v, false)), tr("wird aus dem Internet geladen und unten angezeigt"))),
      h('div', { class: 'form-group' },
        formRow(tr("Erstellt"), h('span', { class: 'muted' }, fullDate(song.createdAt))),
        formRow(tr("Geändert"), h('span', { class: 'muted' }, fullDate(song.updatedAt)))));
    sheet({ title: tr("Details"), body, right: { label: tr("Fertig"), bold: true }, onClose: render });
  }

  // ---------- Aktionen ----------
  // Songtext ein/aus: nur ein Schalter je Song. Der Text selbst wird nie gespeichert (siehe lyrics.js).
  function setLyrics(on, redraw = true) {
    if (on) song.showLyrics = true; else delete song.showLyrics;
    save();
    if (redraw) render();
    if (on && !navigator.onLine) toast(tr("Der Songtext erscheint, sobald du online bist."), 2200);
  }
  function toggleFavorite() {
    song.favorite = !song.favorite;
    db.saveLater('songs', song);
    render();
    favBtn.classList.remove('hop');
    void favBtn.offsetWidth;
    favBtn.classList.add('hop');
    toast(song.favorite ? tr("Zu Favoriten hinzugefügt") : tr("Aus Favoriten entfernt"), 1400);
  }

  async function exportPdf() {
    try {
      await db.flush();
      toast(tr("PDF wird erstellt …"), 1200);
      const { blob, filename } = await exportSongsPDF([song]);
      offerFile(blob, filename, { title: tr("PDF bereit"), openable: true });
    } catch (e) {
      console.error(e);
      alertDialog(tr("PDF-Export fehlgeschlagen"), String(e.message || e));
    }
  }

  // Menü oben rechts – beim Ansehen nur, was man zum Spielen braucht, beim Bearbeiten nur Bearbeiten.
  // Gitarre ↔ Ukulele, ohne den Song zu verlieren:
  // - nur zum Spielen: wie Transponieren „nur Anzeige“, der Song bleibt unverändert (oben steht ein Hinweis mit ×)
  // - als neue Version: Kopie für das andere Instrument, Original bleibt
  // - dauerhaft nur bei einem neuen, noch leeren Song (da geht nichts verloren)
  // Akkorde behalten ihre Namen und bekommen die Griffe des anderen Instruments, die Stimmung wird Standard.
  // Tabs behalten ihre Saitenzahl, weil sich Noten nicht sinnvoll von 6 auf 4 Saiten umrechnen lassen.
  async function switchInstrument() {
    if (showInst) { showInst = null; render(); return; }
    const to = inst() === 'ukulele' ? 'guitar' : 'ukulele';
    const label = INSTRUMENTS[to].label;
    const hasTabs = [...tabs.values()].some((t) => !isEmptyTab(t));
    const fresh = !songChordItems(song).length && !hasTabs;
    const choice = await actionSheet(tr("Auf {0} umstellen", label), [
      mode === 'view' && { label: tr("Nur zum Spielen (Song bleibt {0})", INSTRUMENTS[inst()].label), icon: 'music', value: 'temp' },
      { label: tr("Als neue Version „{0}“", label), icon: 'copy', value: 'version' },
      fresh && { label: tr("Diesen Song dauerhaft umstellen"), icon: 'guitar', value: 'here' },
    ], { meta: hasTabs ? tr("Akkorde passen sich an. Tabs bleiben, wie sie sind ({0} Saiten).", stringsOf(inst())) : tr("Die Akkorde bekommen die Griffe für {0}. Dein Song geht dabei nicht verloren.", label) });
    if (choice === 'temp') {
      showInst = to;
      render();
    } else if (choice === 'here') {
      record();
      song.instrument = to; song.tuning = '';
      save();
      render();
      toast(tr("Umgestellt auf {0}", label));
    } else if (choice === 'version') {
      await db.flush();
      const v = await createVersion(song, label);
      v.instrument = to; v.tuning = '';
      await db.put('songs', v);
      await db.flush();
      if (mode === 'edit') { try { sessionStorage.setItem(RESUME_EDIT, v.id); } catch { /* egal */ } }
      location.replace('#/song/' + encodeURIComponent(v.id));
      toast(tr("Neue Version für {0} angelegt", label));
    }
  }
  const switchItem = () => (showInst
    ? { label: tr("Wieder als {0} anzeigen", INSTRUMENTS[inst()].label), short: INSTRUMENTS[inst()].label, icon: 'guitar', onClick: switchInstrument }
    : { label: inst() === 'ukulele' ? tr("Auf Gitarre umstellen …") : tr("Auf Ukulele umstellen …"), short: inst() === 'ukulele' ? tr("Gitarre") : tr("Ukulele"), icon: 'guitar', onClick: switchInstrument });

  function moreMenu() {
    const transpose = { label: tr("Transponieren & Vereinfachen …"), icon: 'music', onClick: () => openTransposer(song, render, {
      tabs,
      before: () => { record(); tabUndo.set(last, JSON.stringify([...tabs].map(([id, t]) => [id, t.measures]))); },
    }) };
    // Musiktheorie als eigene Seite mit Tonart, Instrument und Stimmung des Songs; übernommene Akkordfolgen kommen als
    // neuer Abschnitt in den Song. Wer beim Bearbeiten hinwechselt, landet beim Zurückkommen wieder im Bearbeiten.
    const theory = { label: tr("Tonart & Musiktheorie …"), short: tr("Theorie"), icon: 'key', onClick: () => {
      try { if (mode === 'edit') sessionStorage.setItem(RESUME_EDIT, song.id); else sessionStorage.removeItem(RESUME_EDIT); } catch { /* egal */ }
      location.hash = '#/theory/' + encodeURIComponent(song.id);
    } };
    if (mode === 'view') {
      // Plekto: Bearbeiten und Favorit stehen schon oben in der Leiste, die Kacheln zeigen andere Aktionen
      const s = isSorell();
      // Controller-Design: ein einziges „Mehr“ unten, alles als Kacheln (js/pad.js)
      (padActive() ? (t, items) => padMore({ ctl, title: t, items }) : actionSheet)(song.title, [
        !s && { label: tr("Bearbeiten"), quick: tr("Bearbeiten"), icon: 'pencil', onClick: () => setMode('edit') },
        // Kacheln: Metronom, Stimmgerät, Transponieren, Teilen – darunter Anzeige und Theorie
        { label: tr("Metronom"), quick: tr("Metronom"), icon: 'clock', onClick: () => { closePlayer(); openMetronome({ host: view, bpm: song.bpm, timeSig: song.timeSig }); } },
        // Aufnehmen, während man spielt: Leiste unten, der Song bleibt sichtbar
        { label: tr("Aufnehmen beim Spielen"), quick: tr("Aufnehmen"), icon: 'mic', onClick: () => openLiveRecorder({ host: view, songId: song.id, onSaved: () => media.refresh() }) },
        { label: tr("Stimmgerät"), ...(s ? { quick: tr("Stimmgerät") } : {}), icon: 'fork', onClick: tuner },
        s ? { ...transpose, quick: tr("Transpo\u00adnieren") } : transpose, // weiches Trennzeichen: bricht in der Kachel sauber um
        { section: tr("Anzeige") },
        { label: tr("Darstellung & Tonart …"), short: tr("Darstellung"), icon: 'text', onClick: displaySheet },
        // Spielmodus (Test) eingeschaltet: schnell zwischen alter und neuer Ansicht wechseln (nur dieses Gerät)
        { label: song.showLyrics ? tr("Songtext ausblenden") : tr("Songtext einblenden"), icon: 'doc', onClick: () => setLyrics(!song.showLyrics) },
        { label: coverLookOn() ? tr("Cover-Design ausschalten") : tr("Cover-Design einschalten"), icon: 'photo', onClick: toggleCover },
        { label: tr("Handy als Fernbedienung"), short: tr("Fernbedienung"), icon: 'sync', onClick: openRemoteHost },
        { label: wantWake ? tr("Display darf ausgehen") : tr("Display anlassen"), short: wantWake ? tr("Display aus") : tr("Display an"), icon: 'sun', onClick: async () => { await setWake(!wantWake); if (wantWake) toast(sx(tr("Das Display bleibt an, solange der Song geöffnet ist."), tr("Display bleibt an"))); } },
        { section: tr("Werkzeuge") },
        theory,
        switchItem(),
        { label: tr("Als Version zu … hinzufügen"), short: tr("Als Version"), icon: 'rows', onClick: joinAsVersion },
        { section: ' ' },
        !s && { label: song.favorite ? tr("Aus Favoriten entfernen") : tr("Zu Favoriten"), quick: tr("Favorit"), icon: 'star', onClick: toggleFavorite },
        { label: tr("Teilen …"), quick: tr("Teilen"), icon: 'share', onClick: shareMenu },
      ]);
      return;
    }
    actionSheet(song.title, [
      { label: tr("Details: Capo, Stimmung, Tempo …"), quick: tr("Details"), icon: 'info', onClick: openDetails },
      { label: song.tags?.length ? tr("Schlagworte: {0}", song.tags.join(', ')) : tr("Schlagworte …"), icon: 'tag', onClick: editTags },
      song.sections.length > 1 && { label: tr("Abschnitte ordnen"), icon: 'sort', onClick: openReorder },
      { section: tr("Ergänzen") },
      { label: tr("Foto"), quick: tr("Foto"), icon: 'photo', onClick: () => addPhotoMenu(song.id, () => media.refresh()) },
      { label: tr("Audio aufnehmen"), quick: tr("Audio"), icon: 'mic', onClick: () => openRecorder(song.id, () => media.refresh()) },
      { label: tr("Aus Text, Foto oder KI-Idee …"), icon: 'doc', onClick: importMenu },
      { section: tr("Tonart & Akkorde") },
      transpose,
      { label: tr("Akkorde aufräumen"), icon: 'rows', onClick: tidyChords },
      theory,
      switchItem(),
      { label: tr("Mit KI überarbeiten …"), icon: 'magic', onClick: async () => { await db.flush(); openAiEdit(song.id, { onDone: () => window.dispatchEvent(new HashChangeEvent('hashchange')) }); } },
      { section: tr("Versionen") },
      { label: tr("Neue Version …"), icon: 'copy', onClick: newVersion },
      { label: tr("Als Version zu … hinzufügen"), short: tr("Als Version"), icon: 'rows', onClick: joinAsVersion },
      versions.length > 1 && { label: tr("Version umbenennen („{0}“) …", versionLabel(song)), icon: 'rename', onClick: renameVersion },
      { section: ' ' },
      { label: versions.length > 1 ? tr("Version „{0}“ löschen", versionLabel(song)) : tr("Song löschen"), icon: 'trash', destructive: true, onClick: async () => {
        await trashWithUndo([song], () => window.dispatchEvent(new HashChangeEvent('hashchange')));
        // Gibt es weitere Fassungen, zur nächsten wechseln statt zur Liste
        const next = versions.find((v) => v.id !== song.id);
        if (next) location.replace('#/song/' + encodeURIComponent(next.id)); else goHome();
      } },
    ]);
  }
  function shareMenu() {
    actionSheet(tr("Teilen"), [
      { label: tr("Als Text oder ChordPro"), quick: tr("Text"), icon: 'note', onClick: () => openTextShare([song]) },
      { label: tr("Als PDF"), quick: 'PDF', icon: 'doc', onClick: exportPdf },
      { label: tr("Als Link (für Plekto)"), quick: tr("Link"), icon: 'share', onClick: () => shareSongLink([song]) },
      { label: tr("Als Datei (für Plekto)"), quick: tr("Datei"), icon: 'download', onClick: async () => { await db.flush(); const f = await exportSongsFile([song]); offerFile(f.blob, f.filename, { title: tr("Song-Datei") }); } },
      { label: tr("An anderes Gerät (Sync)"), quick: tr("Sync"), icon: 'sync', onClick: async () => { await db.flush(); openSync({ songs: [song], onDone: () => window.dispatchEvent(new HashChangeEvent('hashchange')) }); } },
    ]);
  }
  function importMenu() {
    actionSheet(tr("Zu diesem Song hinzufügen"), [
      { label: tr("Aus Text oder Datei"), quick: tr("Text"), icon: 'doc', onClick: () => openImporter({ intoSong: song, onDone: afterImport }) },
      { label: tr("Aus Foto oder Video"), quick: tr("Foto"), icon: 'camera', onClick: () => openImporter({ intoSong: song, mode: 'media', onDone: afterImport }) },
      { label: tr('KI-Idee'), quick: tr('KI-Idee'), icon: 'magic', onClick: () => openImporter({ intoSong: song, mode: 'ai', onDone: afterImport }) },
    ]);
  }

  function tuner() { openTuner(showInst && mode === 'view' ? { instrument: showInst } : { instrument: inst(), tuning: song.tuning }); }

  async function close() {
    await db.flush();
    goHome();
  }

  render();
  syncUndo();
  // Beim Öffnen erscheinen die Karten leicht gestaffelt; beim Bearbeiten selbst wird nicht animiert
  main.classList.add('anim');
  setTimeout(() => main.classList.remove('anim'), 1000);
  mount(view, 'push', () => { coverCtl?.stop(); coverWide.removeEventListener?.('change', onCoverWide); wideEdit.removeEventListener?.('change', onWideEdit); closePlayer(); closeMetronome(); closeLiveRecorder(); status.dispose(); media.dispose(); setWake(false); offTouch(); clearTimeout(recordTimer); document.removeEventListener('visibilitychange', onVisible); });
  // Songs starten immer ganz oben (Wunsch des Nutzers) – keine gemerkte Scroll-Position mehr
  if (!song.sections.length && song.title === tr("Neuer Song") && !setlist) main.querySelector('.song-title')?.select();
  if (setlist) { view.classList.add('in-setlist'); setWake(true); }
}
