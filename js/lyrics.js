// Plekto © 2026 Mads (github.com/Mads000). Alle Rechte vorbehalten, siehe LICENSE.
// Songtext auf Wunsch: Pro Song lässt sich „Songtext anzeigen“ einschalten (song.showLyrics).
// Der Text kommt dann ohne KI aus der freien Datenbank LRCLIB (lrclib.net, kein Schlüssel nötig)
// und steht schlicht unter den Abschnitten. Er wird nie im Song, im Backup oder im Offline-Speicher abgelegt,
// sondern bei Bedarf neu geladen – nur für die laufende Sitzung im Arbeitsspeicher gehalten.
import { tr } from './i18n.js';
import { h, fill, icon } from './ui.js';

const API = 'https://lrclib.net/api/search';
const cache = new Map(); // Schlüssel → Promise<{ text, track, artist } | null>

export const clean = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/\(.*?\)|\[.*?\]/g, ' ').replace(/\b(feat|ft)\.?\b.*$/, ' ').replace(/[^a-z0-9]+/g, ' ').trim();

// Besten Treffer wählen: Titel gleich, Künstler gleich, Text vorhanden, kein Instrumental
function pick(list, title, artist) {
  const t = clean(title), a = clean(artist);
  const score = (r) => (r.plainLyrics ? 0 : -100) + (r.instrumental ? -100 : 0)
    + (clean(r.trackName) === t ? 20 : clean(r.trackName).startsWith(t) ? 8 : 0)
    + (a && clean(r.artistName) === a ? 15 : a && clean(r.artistName).includes(a) ? 6 : 0);
  const best = list.filter((r) => r.plainLyrics && !r.instrumental).sort((x, y) => score(y) - score(x))[0];
  return best ? { text: best.plainLyrics.trim(), track: best.trackName, artist: best.artistName } : null;
}

async function query(params) {
  const res = await fetch(API + '?' + new URLSearchParams(params), { headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  return res.json();
}

export function fetchLyrics(title, artist = '') {
  const key = clean(title) + '|' + clean(artist);
  if (!cache.has(key)) {
    const p = (async () => {
      const t = String(title || '').trim();
      const a = String(artist || '').trim();
      // Mit Künstler genauer; findet das nichts, noch einmal frei mit Titel (und Künstler) suchen
      let list = a ? await query({ track_name: t, artist_name: a }) : [];
      if (!pick(list, t, a)) list = await query({ q: [t, a].filter(Boolean).join(' ') });
      return pick(list, t, a);
    })();
    cache.set(key, p);
    p.catch(() => cache.delete(key)); // Netzfehler: beim nächsten Mal neu versuchen
  }
  return cache.get(key);
}

// Bereich „Songtext“ unten im Song. Lädt sofort und zeigt solange einen ruhigen Hinweis.
export function lyricsPanel(song) {
  const body = h('div', { class: 'lyr-body' });
  const el = h('section', { class: 'sv-lyrics', 'aria-label': tr("Songtext") },
    h('div', { class: 'lyr-cap' }, tr("Songtext")), body);
  const msg = (text, retry) => fill(body, h('p', { class: 'lyr-msg' }, text),
    retry && h('button', { class: 'btn small lyr-retry', onClick: (e) => { e.stopPropagation(); load(); } }, icon('sync', 'small'), tr("Erneut versuchen")));
  function load() {
    if (!song.title || song.title === tr("Ohne Titel")) { msg(tr("Gib dem Song einen Titel, dann wird der Songtext gesucht.")); return; }
    if (!navigator.onLine) { msg(tr("Für den Songtext brauchst du Internet."), true); return; }
    msg(tr("Songtext wird geladen …"));
    fetchLyrics(song.title, song.artist).then((r) => {
      if (!r) { msg(song.artist ? tr("Kein Songtext gefunden für „{0}“ von {1}.", song.title, song.artist) : tr("Kein Songtext gefunden für „{0}“. Mit Künstler klappt die Suche besser.", song.title)); return; }
      const stanzas = r.text.replace(/\r/g, '').split(/\n\s*\n/);
      fill(body,
        stanzas.map((st) => h('p', { class: 'lyr-stanza' }, st.split('\n').map((line) => h('span', { class: 'lyr-line' }, line)))),
        h('p', { class: 'lyr-src' }, tr("{0} – {1} · Quelle: LRCLIB", r.track, r.artist)));
    }).catch(() => msg(tr("Songtext konnte nicht geladen werden."), true));
  }
  load();
  return el;
}
