// Plekto © 2026 Mads (github.com/Mads000). Alle Rechte vorbehalten, siehe LICENSE.
// Fernseh-Ansicht: ein Abschnitt bildschirmfüllend und groß, dahinter das weichgezeichnete Cover (js/cover.js).
// Gedacht zum Spiegeln (AirPlay, Chromecast, HDMI), läuft aber auch direkt am Handy. Tippen: weiter, links: zurück.
import { tr } from './i18n.js';
import { h, fill, icon, haptic } from './ui.js';
import { sectionKind, instrumentOf, metaParts, INSTRUMENTS } from './songs.js';
import { findChord, diagramSVG, chordLabels, chordsShownInText } from './chords.js';
import { durLabel } from './progression.js';
import { byKind, chordLyricLine } from './songview.js';
import { strumView } from './strumming.js';
import { tabView, isEmptyTab } from './tabs.js';
import { fetchLyrics } from './lyrics.js';
import { mountCover } from './cover.js';

const chordNames = (sec) => sec.blocks.filter((b) => b.type === 'chords').flatMap((b) => b.items.map((it) => it.name));

// get() → { song, tabs } so wie gerade angezeigt (mit Tonart/Capo der Ansicht)
export function openTv({ get, start = 0, onClose = () => {} }) {
  let { song, tabs } = get();
  let idx = Math.max(0, Math.min(start, song.sections.length - 1)), closed = false, wake = null, idle = 0, lyrKey = '';
  const bg = h('div', { class: 'tv-bg', 'aria-hidden': 'true' });
  const art = h('button', { class: 'tv-cover', 'aria-label': tr("Anderes Cover zeigen") });
  const title = h('h1', { class: 'tv-title' }), artist = h('div', { class: 'tv-artist' }), pills = h('div', { class: 'tv-pills' });
  const lyr = h('div', { class: 'tv-lyr' });
  const head = h('div', { class: 'tv-sec' }), body = h('div', { class: 'tv-body' }), next = h('div', { class: 'tv-next' });
  const bar = h('nav', { class: 'tv-bar', 'aria-label': tr("Navigation im Song") });
  const hint = h('div', { class: 'tv-hint', role: 'status' });
  const page = h('div', { class: 'tv', role: 'dialog', 'aria-label': tr("Fernseh-Ansicht") }, bg,
    h('div', { class: 'tv-side' }, art, h('div', { class: 'tv-names' }, title, artist, pills), lyr),
    h('div', { class: 'tv-stage' }, head, body, next), bar,
    h('button', { class: 'tv-close', 'aria-label': tr("Schließen"), onClick: () => close() }, icon('close')), hint);
  // Am PC verkleinert CSS-zoom die App: hier zählt der echte Bildschirm
  page.style.zoom = 1 / (parseFloat(document.documentElement.style.zoom) || 1);

  let hintTimer = 0;
  const say = (text, ms = 2600) => { hint.textContent = text; hint.classList.add('on'); clearTimeout(hintTimer); hintTimer = setTimeout(() => hint.classList.remove('on'), ms); };
  const awake = () => { page.classList.remove('idle'); clearTimeout(idle); idle = setTimeout(() => page.classList.add('idle'), 3500); };

  const cover = mountCover(song, [bg, art], (hue) => {
    page.style.setProperty('--tv-h', hue ?? 220);
    page.style.setProperty('--tv-s', hue == null ? '4%' : '45%');
  });
  art.addEventListener('click', (e) => {
    e.stopPropagation();
    const r = cover.next();
    say(!r ? tr("Kein anderes Cover gefunden.") : r.n === r.total ? tr("Eigenes Motiv") : tr("Cover {0} von {1}", r.n, r.total - 1));
  });

  function chordBlock(b, inst, labels, withGrip) {
    const cols = b.items.length <= 4 ? b.items.length : b.items.length <= 6 ? 3 : b.items.length <= 12 ? 4 : 6;
    return h('div', { class: 'tv-chords', style: `--n:${cols}` }, b.items.map((it) => {
      const ch = findChord(it.name, it.chordId, inst);
      const extra = [it.note, durLabel(it.dur)].filter(Boolean).join(' · ');
      return h('div', { class: 'tv-chord' },
        h('b', null, (ch && labels.get(ch.id)) || it.name, it.rep > 1 && h('small', null, ' ×' + it.rep)),
        withGrip && ch && h('div', { class: 'tv-grip', html: diagramSVG({ ...ch, name: '' }, { name: false }) }),
        extra && h('span', { class: 'tv-note' }, extra));
    }));
  }
  function gripRow(sec, inst, labels) {
    const seen = new Map();
    for (const it of sec.blocks.filter((b) => b.type === 'chords').flatMap((b) => b.items)) { const ch = findChord(it.name, it.chordId, inst); if (ch) seen.set(ch.id, ch); }
    return seen.size > 0 && seen.size <= 8 && h('div', { class: 'tv-grips' }, [...seen.values()].map((ch) => h('div', { class: 'tv-grip', html: diagramSVG({ ...ch, name: labels.get(ch.id) || ch.name }) })));
  }

  function draw(dir = 0) {
    const inst = instrumentOf(song), labels = chordLabels(song, inst), sec = song.sections[idx];
    title.textContent = song.title || tr("Ohne Titel");
    title.classList.toggle('long', title.textContent.length > 22);
    artist.textContent = song.artist || '';
    fill(pills, metaParts(song).filter((p) => p !== INSTRUMENTS[inst].label).map((p) => h('span', null, p)));
    fill(bar, song.sections.map((s, i) => h('button', { class: i === idx ? 'on' : i < idx ? 'done' : '', 'data-kind': sectionKind(s.name) || null, 'aria-current': i === idx ? 'true' : null, onClick: (e) => { e.stopPropagation(); go(i); } }, s.name)));
    bar.querySelector('.on')?.scrollIntoView?.({ block: 'nearest', inline: 'center' });
    if (!sec) { fill(head); fill(next); fill(body, h('p', { class: 'tv-empty' }, tr("Noch keine Abschnitte."))); return; }
    const progs = sec.blocks.filter((b) => b.type === 'chords' && b.items.length);
    const inText = chordsShownInText(sec), one = progs.length === 1 && !inText;
    const playOf = (b) => [String(b.play || song.play || '').trim(), b.repeat > 1 && '×' + b.repeat].filter(Boolean);
    head.dataset.kind = sectionKind(sec.name) || '';
    fill(head, h('span', { class: 'tv-dot' }), h('h2', null, sec.name), one && playOf(progs[0]).map((p) => h('span', { class: 'tv-play' }, p)));
    const inTile = one && progs[0].items.length <= 8 && !sec.blocks.some((b) => b.type === 'tab');
    const box = h('div', { class: 'tv-in' + (dir ? dir > 0 ? ' fwd' : ' back' : '') });
    body.style.setProperty('--k', 1);
    fill(body, box); // Tabs messen ihre Breite, deshalb erst einhängen
    for (const b of byKind(sec.blocks)) {
      if (b.type === 'chords' && b.items.length && !inText) {
        if (!one && playOf(b).length) box.append(h('div', { class: 'tv-row' }, playOf(b).map((p) => h('span', { class: 'tv-play' }, p))));
        box.append(chordBlock(b, inst, labels, inTile));
      } else if (b.type === 'strum' && b.strokes.length) box.append(strumView(b));
      else if (b.type === 'tab') {
        const t = tabs.get(b.tabId), k = Math.max(1, Math.min(2.4, window.innerHeight / 450));
        if (t && !isEmptyTab(t)) box.append(h('div', { class: 'tv-tab' }, h('div', { class: 'tv-row' }, h('span', { class: 'tv-play' }, t.name || tr("Tab")), b.repeat > 1 && h('span', { class: 'tv-play' }, '×' + b.repeat)), tabView(t, { tuning: song.tuning, colW: 24 * k, rowH: 20 * k, top: 28 * k, fs: Math.round(17 * k), fill: true })));
      } else if (b.type === 'notes' && b.text?.trim()) box.append(h('div', { class: 'tv-text' }, b.text.trimEnd().split('\n').map(chordLyricLine)));
    }
    if (!inTile) { const g = gripRow(sec, inst, labels); if (g) box.append(g); }
    if (!box.children.length) box.append(h('p', { class: 'tv-empty' }, tr("Hier steht noch nichts.")));
    body.scrollTop = 0;
    fit();
    const nx = song.sections[idx + 1];
    fill(next, nx && [h('span', { class: 'tv-next-cap' }, tr("Als Nächstes")), h('b', null, nx.name), h('span', { class: 'tv-next-ch' }, chordNames(nx).slice(0, 8).join('  '))]);
  }
  // Schrift so weit verkleinern, bis der Abschnitt ganz zu sehen ist; reicht das nicht, scrollt er
  function fit() {
    let k = 1;
    const over = () => body.scrollHeight > body.clientHeight + 1 || [...body.querySelectorAll('.tv-chord')].some((c) => c.scrollWidth > c.clientWidth + 1);
    body.style.setProperty('--k', k);
    while (k > 0.45 && over()) { k -= 0.05; body.style.setProperty('--k', k.toFixed(2)); }
  }
  function drawLyrics() {
    const on = !!song.showLyrics;
    page.classList.toggle('with-lyr', on);
    const key = on ? song.title + '|' + song.artist : '';
    if (key === lyrKey) return;
    lyrKey = key;
    if (!on) { fill(lyr); return; }
    const msg = (t) => { if (key === lyrKey) fill(lyr, h('p', { class: 'tv-empty' }, t)); };
    if (!navigator.onLine) { msg(tr("Für den Songtext brauchst du Internet.")); return; }
    msg(tr("Songtext wird geladen …"));
    fetchLyrics(song.title, song.artist).then((r) => {
      if (key !== lyrKey) return;
      if (!r) { msg(tr("Kein Songtext gefunden.")); return; }
      fill(lyr, r.text.replace(/\r/g, '').split(/\n\s*\n/).map((s) => h('p', null, s)), h('p', { class: 'tv-src' }, tr("{0} – {1} · Quelle: LRCLIB", r.track, r.artist)));
      lyr.scrollTop = 0;
    }).catch(() => { msg(tr("Songtext konnte nicht geladen werden.")); });
  }

  function go(i) {
    if (i < 0 || i >= song.sections.length || i === idx) return;
    const dir = i > idx ? 1 : -1;
    idx = i;
    draw(dir);
  }
  const pageEl = (el, dir) => {
    const max = el.scrollHeight - el.clientHeight;
    if (max < 4 || (dir > 0 ? el.scrollTop >= max - 4 : el.scrollTop <= 4)) return false;
    el.scrollBy({ top: dir * el.clientHeight * 0.75, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    return true;
  };
  // Weiter: erst den langen Abschnitt zu Ende blättern, dann der nächste
  const step = (dir) => { if (!pageEl(body, dir)) go(idx + dir); };
  const lyrics = () => pageEl(lyr, 1);

  page.addEventListener('click', (e) => {
    awake();
    if (e.target.closest('button')) return;
    haptic();
    if (lyr.contains(e.target)) { lyrics(); return; }
    step(e.clientX < window.innerWidth * 0.3 ? -1 : 1);
  });
  page.addEventListener('pointermove', awake);
  const onKey = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key;
    if (k === 'Escape') close();
    else if (k === 'ArrowRight' || k === 'PageDown' || k === ' ') step(1);
    else if (k === 'ArrowLeft' || k === 'PageUp') step(-1);
    else if (k === 'ArrowDown') lyrics();
    else if (k === 'ArrowUp') pageEl(lyr, -1);
    else return;
    e.preventDefault(); e.stopPropagation();
  };
  const refit = () => requestAnimationFrame(() => { if (!closed) draw(); });
  const lock = async () => { if (document.visibilityState !== 'visible' || closed) return; try { const w = await navigator.wakeLock?.request('screen'); if (closed) w?.release(); else wake = w; } catch { /* ohne Wachhalten */ } };
  function close() {
    if (closed) return;
    closed = true;
    cover.stop();
    clearTimeout(idle); clearTimeout(hintTimer);
    document.removeEventListener('keydown', onKey, true);
    document.removeEventListener('visibilitychange', lock);
    window.removeEventListener('resize', refit);
    window.removeEventListener('hashchange', close);
    try { wake?.release(); } catch { /* egal */ }
    if (document.fullscreenElement === page) document.exitFullscreen?.().catch(() => {});
    page.remove();
    onClose(idx);
  }
  document.addEventListener('keydown', onKey, true);
  document.addEventListener('visibilitychange', lock);
  window.addEventListener('resize', refit);
  window.addEventListener('hashchange', close); // anderer Song (z. B. über die Fernbedienung)
  document.body.append(page);
  draw(); drawLyrics(); lock(); awake();
  // Vollbild, wo der Browser es kann (PC, Android, Fernseher); am iPhone füllt die App den Bildschirm schon
  try { page.requestFullscreen?.()?.catch(() => {}); } catch { /* egal */ }
  document.fonts?.ready.then(() => { if (!closed) fit(); });
  say(window.innerHeight > window.innerWidth ? tr("Quer drehen füllt den Fernseher. Tippen blättert weiter, links zurück.") : tr("Tippen blättert weiter, links zurück."), 4200);

  return {
    alive: () => !closed, close, step, lyrics,
    top: () => { idx = 0; draw(-1); lyr.scrollTo({ top: 0, behavior: 'smooth' }); },
    refresh: () => { ({ song, tabs } = get()); idx = Math.max(0, Math.min(idx, song.sections.length - 1)); draw(); drawLyrics(); },
    grips: () => {
      const sec = song.sections[idx];
      if (!sec) return null;
      const inst = instrumentOf(song), labels = chordLabels(song, inst), seen = new Map();
      for (const b of sec.blocks) if (b.type === 'chords') for (const it of b.items) { const ch = findChord(it.name, it.chordId, inst); if (ch) seen.set(ch.id, diagramSVG({ ...ch, name: labels.get(ch.id) || it.name })); }
      const p = sec.blocks.find((b) => b.type === 'chords' && b.items.length);
      return { idx: 'tv' + idx, name: sec.name, play: p ? [p.play || song.play, p.repeat > 1 && '×' + p.repeat].filter(Boolean).join('  ') : '', grips: [...seen.values()] };
    },
  };
}
