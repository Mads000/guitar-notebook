// Plekto © 2026 Mads (github.com/Mads000). Alle Rechte vorbehalten, siehe LICENSE.
// Songsuche: Stichwörter filtern (Gitarre, Ukulele, Capo, Favoriten, Tabs, Songtext, Schlagworte, Ordner),
// der Rest wird als Text gesucht und nach Treffergüte sortiert.
// Ein einzelner Buchstabe findet nur Titel und Künstler, die damit anfangen – nicht mehr jeden Song,
// in dessen Notizen oder Akkorden der Buchstabe irgendwo vorkommt.
import { tr } from './i18n.js';
import { instrumentOf, songChordItems, hasTag } from './songs.js';

// Kleinschreibung, ohne Akzente und Umlaut-Punkte: „Über“ = „uber“, „Beyoncé“ = „beyonce“
export const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ß/g, 'ss');
const words = (s) => norm(s).split(/[^a-z0-9#]+/).filter(Boolean);

// Stichwörter (normalisiert) → Filter. Deutsch und Englisch, auch gängige Kurzformen.
const KEYWORDS = [
  { id: 'guitar', words: ['gitarre', 'gitarren', 'guitar', 'guitars'], test: (s) => instrumentOf(s) === 'guitar' },
  { id: 'ukulele', words: ['ukulele', 'ukulelen', 'ukuleles', 'uke', 'ukes', 'uku'], test: (s) => instrumentOf(s) === 'ukulele' },
  { id: 'capo', words: ['capo', 'kapo', 'kapodaster'], test: (s) => (s.capo || 0) > 0, num: (s, n) => (s.capo || 0) === n },
  { id: 'fav', words: ['favorit', 'favoriten', 'fav', 'favs', 'favorite', 'favorites', 'favourite', 'favourites', '★'], test: (s) => !!s.favorite },
  { id: 'tab', words: ['tab', 'tabs', 'riff', 'riffs'], test: (s) => s.sections.some((sec) => sec.blocks.some((b) => b.type === 'tab')) },
  { id: 'lyrics', words: ['songtext', 'songtexte', 'liedtext', 'lyrics'], test: (s) => !!s.showLyrics },
];
const NEGATE = new Set(['ohne', 'kein', 'keine', 'no', 'without', 'not']);
// Feste Chips unter dem Suchfeld (Reihenfolge = Anzeige)
export const QUICK_KEYWORDS = [
  { id: 'guitar', label: () => tr("Gitarre") },
  { id: 'ukulele', label: () => tr("Ukulele") },
  { id: 'capo', label: () => tr("Capo") },
  { id: 'fav', label: () => tr("Favoriten") },
  { id: 'tab', label: () => tr("Tabs") },
  { id: 'lyrics', label: () => tr("Songtext") },
];

// Sieht aus wie ein Akkordname (Am, F#m7, Cadd9, G/B)? Einzelne Buchstaben zählen nicht – das ist meist Text.
const CHORD_RE = /^[a-h][#b]?(m|maj|min|dim|aug|sus|add|[0-9]|\/[a-h][#b]?)*$/i;
const chordLike = (t) => t.length >= 2 && CHORD_RE.test(t);

// Ein Tippfehler bei Wörtern ab 4 Buchstaben: „wonderwal“, „oais“ → „oasis“
function near(a, b) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0, j = 0, edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (++edits > 1) return false;
    if (a.length > b.length) i++;
    else if (a.length < b.length) j++;
    else if (a[i] === b[j + 1] && a[i + 1] === b[j]) { i += 2; j += 2; } // vertauscht
    else { i++; j++; }
  }
  return edits + (a.length - i) + (b.length - j) <= 1;
}

// Längste passende Wortfolge (bis 3 Wörter) für Schlagworte und Ordner mit mehreren Wörtern
function takeName(tokens, i, names) {
  for (let n = Math.min(3, tokens.length - i); n >= 1; n--) {
    const cand = tokens.slice(i, i + n).join(' ').replace(/^#/, '');
    const hit = names.find((x) => x.key === cand);
    if (hit) return { hit, n };
  }
  return null;
}

// Suchanfrage einmal zerlegen, dann für jeden Song nur noch prüfen.
// ctx: { tags: ['Lagerfeuer', …], folders: [{ id, name }, …] }
export function compileQuery(q, ctx = {}) {
  const raw = String(q || '').trim().split(/\s+/).filter(Boolean);
  const tokens = raw.map(norm);
  const tagNames = (ctx.tags || []).map((t) => ({ key: norm(t), name: t }));
  const folderNames = (ctx.folders || []).map((f) => ({ key: norm(f.name), id: f.id, name: f.name }));
  const filters = [], terms = [], labels = [];
  for (let i = 0; i < tokens.length; i++) {
    let t = tokens[i];
    let neg = false;
    if (NEGATE.has(t) && i + 1 < tokens.length) { neg = true; t = tokens[++i]; }
    // „capo2“ → capo + 2
    const glued = t.match(/^(capo|kapo)(\d{1,2})$/);
    const kw = KEYWORDS.find((k) => k.words.includes(glued ? glued[1] : t));
    if (kw) {
      const n = glued ? Number(glued[2]) : kw.num && /^\d{1,2}$/.test(tokens[i + 1] || '') ? Number(tokens[++i]) : null;
      const f = n != null && kw.num ? (s) => kw.num(s, n) : kw.test;
      filters.push(neg ? (s) => !f(s) : f);
      labels.push(kw.id);
      continue;
    }
    const tag = takeName(tokens, i, tagNames);
    if (tag && !neg) { filters.push((s) => hasTag(s, tag.hit.name)); labels.push('tag:' + tag.hit.name); i += tag.n - 1; continue; }
    const folder = takeName(tokens, i, folderNames);
    if (folder && !neg) { filters.push((s) => s.folderId === folder.hit.id); labels.push('folder:' + folder.hit.id); i += folder.n - 1; continue; }
    if (neg) terms.push(tokens[i - 1]); // „ohne“ war doch normaler Text
    terms.push(t);
  }
  return { filters, terms, labels, empty: !filters.length && !terms.length };
}

// Wie gut passt ein Suchwort zu einem Song? 0 = gar nicht
function termScore(s, t, cache) {
  const c = cache.get(s) || cache.set(s, {
    title: norm(s.title), titleW: words(s.title), artist: norm(s.artist), artistW: words(s.artist),
    extraW: [...words(s.versionName), ...(s.tags || []).flatMap(words)],
    chords: songChordItems(s).map((x) => norm(x.name)),
    notes: norm(s.notes),
  }).get(s);
  let score = 0;
  if (c.title.startsWith(t)) score += 100;
  else if (c.titleW.some((w) => w.startsWith(t))) score += 70;
  else if (t.length >= 3 && c.title.includes(t)) score += 40;
  if (c.artistW.some((w) => w.startsWith(t))) score += 50;
  else if (t.length >= 3 && c.artist.includes(t)) score += 25;
  if (c.extraW.some((w) => w.startsWith(t))) score += 30;
  if (chordLike(t) && c.chords.includes(t)) score += 20;
  if (t.length >= 3 && c.notes.includes(t)) score += 8;
  if (!score && t.length >= 4 && [...c.titleW, ...c.artistW].some((w) => near(t, w) || (w.length > t.length && near(t, w.slice(0, t.length))))) score += 15;
  return score;
}

// Ergebnis: Punktzahl > 0 = Treffer. Ohne Suchtext gilt jeder Song, der alle Stichwörter erfüllt, mit 1 Punkt.
export function scoreSong(song, cq, cache = new Map()) {
  if (!cq.filters.every((f) => f(song))) return 0;
  if (!cq.terms.length) return 1;
  let total = 0;
  for (const t of cq.terms) {
    const s = termScore(song, t, cache);
    if (!s) return 0;
    total += s;
  }
  return total;
}

// Songs mit Versionen: die beste Fassung zählt
export function scoreGroup(song, cq, cache) {
  return Math.max(...(song._versions || [song]).map((v) => scoreSong(v, cq, cache)));
}

// Treffer filtern und – sobald Text gesucht wird – nach Treffergüte sortieren, bei Gleichstand nach `sortFn`
export function searchSongs(songs, q, ctx, sortFn) {
  const cq = compileQuery(q, ctx);
  const cache = new Map();
  const scored = songs.map((s) => [s, scoreGroup(s, cq, cache)]).filter(([, n]) => n > 0);
  scored.sort((a, b) => (cq.terms.length ? b[1] - a[1] : 0) || (sortFn ? sortFn(a[0], b[0]) : 0));
  return { hits: scored.map(([s]) => s), cq };
}

// Ist ein Stichwort-Chip gerade aktiv? Dann schaltet ein Tipp es wieder aus.
export function toggleKeyword(q, id) {
  const kw = KEYWORDS.find((k) => k.id === id);
  const parts = String(q || '').trim().split(/\s+/).filter(Boolean);
  const idx = parts.findIndex((p) => kw.words.includes(norm(p).replace(/\d+$/, '')));
  if (idx >= 0) {
    // „capo 2“: die Zahl gehört dazu; „ohne capo“: das „ohne“ auch
    const end = /^\d{1,2}$/.test(parts[idx + 1] || '') ? idx + 2 : idx + 1;
    const start = idx > 0 && NEGATE.has(norm(parts[idx - 1])) ? idx - 1 : idx;
    parts.splice(start, end - start);
    return parts.join(' ');
  }
  const word = QUICK_KEYWORDS.find((k) => k.id === id).label().toLowerCase();
  return [...parts, word].join(' ');
}
export const keywordActive = (q, id) => compileQuery(q).labels.includes(id);
