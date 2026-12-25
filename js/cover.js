// Plekto © 2026 Mads (github.com/Mads000). Alle Rechte vorbehalten, siehe LICENSE.
// Song-Cover: Zu Titel und Künstler wird das Albumcover im Netz gesucht (Apple iTunes-Suche, sonst Deezer, sonst
// MusicBrainz / Cover Art Archive, alle ohne Schlüssel). Coverbilder sind ab Werk an
// (abschaltbar in den Einstellungen, dann wird nichts gesucht). Das „Cover-Design“ ist nur der Farbverlauf hinter dem Song. Gemerkt werden nur die Bildadressen und die Wahl, nur auf diesem Gerät (localStorage
// „gn-covers“), nicht im Song. Ohne Treffer oder offline: gezeichnetes Muster (js/coverart.js).
// Selbst gewählte Cover (Cover-Editor, openCoverPicker) stehen in song.cover und wandern mit Backup und Sync.
import { tr } from './i18n.js';
import { h, fill, icon, sheet, toast } from './ui.js';
import { patternCover, isPattern, PATTERN_IDS, PALETTES } from './coverart.js';
import { clean } from './lyrics.js';

const KEY = 'gn-covers', IMG = 'gn-cover-img', ON = 'gn-cover-on', MAX = 400, RETRY = 7 * 864e5;
// Coverbilder in Liste und Kopfleiste
export const coversOn = () => { try { return localStorage.getItem(IMG) !== '0'; } catch { return true; } };
export const setCoversOn = (on) => { try { if (on) localStorage.removeItem(IMG); else localStorage.setItem(IMG, '0'); } catch { /* egal */ } };
// Cover-Design: Farbverlauf aus dem Cover, braucht die Coverbilder
export const coverLookOn = () => { try { return coversOn() && localStorage.getItem(ON) === '1'; } catch { return false; } };
export const setCoverLookOn = (on) => { try { if (on) { localStorage.setItem(ON, '1'); setCoversOn(true); } else localStorage.removeItem(ON); } catch { /* egal */ } };

const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { return {}; } };
function store(key, val) {
  const all = load();
  delete all[key]; // neu ans Ende: die ältesten fallen zuerst heraus
  all[key] = val;
  const keys = Object.keys(all);
  for (const k of keys.slice(0, Math.max(0, keys.length - MAX))) delete all[k];
  try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* voll: dann eben ohne Merken */ }
}
const keyOf = (song) => clean(song.title) + '|' + clean(song.artist);

async function json(url) {
  const res = await fetch(url, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout?.(9000) });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  return res.json();
}

// Nur Treffer, deren Titel (und Künstler, falls angegeben) wirklich passt: lieber kein Cover als ein falsches
export function pickCovers(list, title, artist) {
  const t = clean(title), a = clean(artist);
  if (!t) return [];
  // Das Album, das unter den Treffern am häufigsten vorkommt (auch als Neuauflage), ist meist das Original
  const count = new Map();
  for (const r of list) { const c = clean(r.collectionName); if (c) count.set(c, (count.get(c) || 0) + 1); }
  const rate = (r) => {
    const rt = clean(r.trackName), ra = clean(r.artistName);
    if (!r.artworkUrl100 || !(rt === t || (a && rt.startsWith(t + ' ')))) return -1;
    if (a && !(ra === a || ra.includes(a) || (ra && a.includes(ra)))) return -1;
    return (rt === t ? 20 : 8) + (ra === a ? 10 : 0)
      - (/karaoke|tribute|made famous|cover version/i.test(`${r.trackName} ${r.collectionName} ${r.artistName}`) ? 25 : 0)
      + Math.min(3, count.get(clean(r.collectionName)) || 0) * 2
      - (/\b(live|unplugged|demo|remix|acoustic|instrumental)\b/i.test(r.trackName) ? 6 : 0)
      - (/\blive\b|greatest|best of|hits|collection|now that|(19|20)\d\d\s*[-–]\s*(19|20)?\d\d/i.test(r.collectionName || '') ? 7 : 0);
  };
  const hits = list.map((r) => [rate(r), r]).filter(([s]) => s >= 0).sort((x, y) => y[0] - x[0]);
  return [...new Set(hits.map(([, r]) => r.artworkUrl100.replace(/\/\d+x\d+bb/, '/600x600bb')))].slice(0, 6);
}

// Am iPhone leitet Apple die iTunes-Suche in die Musik-App um (musics://), dort geht sie im Browser nicht
const isIPhone = () => /iPhone|iPod|iPad/.test(navigator.userAgent);

// Deezer antwortet Webseiten nur als Skript (JSONP). Das läuft abgeschottet in einem unsichtbaren Rahmen ohne
// Zugriff auf die App und ihre Daten; heraus kommt nur die Trefferliste.
function deezer(term) {
  return new Promise((resolve, reject) => {
    const url = 'https://api.deezer.com/search?' + new URLSearchParams({ q: term, limit: 25, output: 'jsonp', callback: 'cb' });
    const frame = h('iframe', { sandbox: 'allow-scripts', hidden: true, 'aria-hidden': 'true',
      srcdoc: `<script>function cb(d){parent.postMessage({deezer:d&&d.data||null},'*')}<\/script><script src="${url.replace(/&/g, '&amp;').replace(/"/g, '%22')}" onerror="cb()"><\/script>` });
    const done = (fn, v) => { clearTimeout(timer); window.removeEventListener('message', onMsg); frame.remove(); fn(v); };
    const onMsg = (e) => {
      if (e.source !== frame.contentWindow) return;
      const list = e.data?.deezer;
      if (!Array.isArray(list)) { done(reject, new Error('Deezer')); return; }
      done(resolve, list.map((x) => ({ trackName: String(x?.title || ''), artistName: String(x?.artist?.name || ''), collectionName: String(x?.album?.title || ''), artworkUrl100: String(x?.album?.cover_big || '') }))
        .filter((x) => /^https:\/\/[\w.-]+\.(dzcdn\.net|deezer\.com)\//.test(x.artworkUrl100)));
    };
    const timer = setTimeout(() => done(reject, new Error('Deezer')), 9000);
    window.addEventListener('message', onMsg);
    document.body.append(frame);
  });
}

async function search(song) {
  const title = String(song.title || '').trim(), artist = String(song.artist || '').trim();
  const term = [artist, title].filter(Boolean).join(' ');
  let failed = null;
  if (!isIPhone()) try {
    const r = await json('https://itunes.apple.com/search?' + new URLSearchParams({ term, media: 'music', entity: 'song', limit: 25, country: 'DE' }));
    const urls = pickCovers(r.results || [], title, artist);
    if (urls.length) return urls;
  } catch (e) { failed = e; }
  try {
    const urls = pickCovers(await deezer(term), title, artist);
    if (urls.length) return urls;
  } catch (e) { failed = e; }
  if (artist) {
    const q = (s) => '"' + s.replace(/["\\]/g, ' ') + '"';
    const r = await json('https://musicbrainz.org/ws/2/recording?' + new URLSearchParams({ query: `recording:${q(title)} AND artist:${q(artist)}`, fmt: 'json', limit: 15 }));
    const groups = (r.recordings || []).filter((x) => clean(x.title) === clean(title)).flatMap((x) => x.releases || [])
      .map((x) => x['release-group']).filter((g) => g?.id)
      .sort((x, y) => (x['secondary-types']?.length || 0) - (y['secondary-types']?.length || 0));
    return [...new Set(groups.map((g) => g.id))].slice(0, 6).map((id) => `https://coverartarchive.org/release-group/${id}/front-500`);
  }
  if (failed) throw failed;
  return [];
}

const pending = new Map();
// → { urls, i } (i = gewähltes Bild; i === urls.length bedeutet: eigenes Motiv)
function lookup(song) {
  const key = keyOf(song), hit = load()[key];
  if (!clean(song.title)) return Promise.resolve({ urls: [], i: 0 });
  if (hit && (hit.urls.length || Date.now() - hit.at < RETRY)) return Promise.resolve(hit);
  if (!navigator.onLine) return Promise.resolve({ urls: [], i: 0 });
  if (!pending.has(key)) {
    pending.set(key, search(song).then((urls) => { const v = { urls, i: 0, at: Date.now() }; store(key, v); return v; })
      .catch(() => ({ urls: [], i: 0 })) // Netzfehler: nicht merken, beim nächsten Öffnen neu
      .finally(() => pending.delete(key)));
  }
  return pending.get(key);
}

const loadImg = (src, cors) => new Promise((res, rej) => {
  const im = new Image();
  if (cors) im.crossOrigin = 'anonymous';
  im.onload = () => res(im); im.onerror = rej; im.src = src;
});

// Kräftigste häufige Farbe des Covers (Farbton 0–360), null bei Schwarzweiß
function hueOf(im) {
  const c = document.createElement('canvas'); c.width = c.height = 24;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(im, 0, 0, 24, 24);
  const d = x.getImageData(0, 0, 24, 24).data, bins = new Float32Array(24);
  for (let i = 0; i < d.length; i += 4) {
    const [r, g, b] = [d[i], d[i + 1], d[i + 2]], mx = Math.max(r, g, b), mn = Math.min(r, g, b), df = mx - mn;
    if (df < 30) continue;
    const hue = mx === r ? ((g - b) / df + 6) % 6 : mx === g ? (b - r) / df + 2 : (r - g) / df + 4;
    bins[Math.floor(hue * 4) % 24] += df;
  }
  const best = bins.indexOf(Math.max(...bins));
  return bins[best] > 24 * 24 * 1.2 ? best * 15 + 7 : null;
}

// Dasselbe Bild winzig, nur um die Farbe zu bestimmen (eigene Adresse, damit es dem großen nicht in die Quere kommt)
const tiny = (src) => src.replace('/600x600bb', '/60x60bb').replace('/500x500-', '/56x56-').replace(/\/front-500$/, '/front-250');

// Farbe, die der Hintergrund (styles/cover.css, PC) oben rechts hat, dort wo die Fensterknöpfe von Windows liegen.
// Rechnet nach, was CSS dort zeichnet: Ausschnitt 220 %, weichgezeichnet, hell mit Mischmodus „color“, darüber der Schleier.
export async function cornerColor(src, el, dark) {
  const im = await loadImg(src.startsWith('data:') ? src : tiny(src), !src.startsWith('data:'));
  const N = 48, W = el.clientWidth, H = el.clientHeight, side = 2.2 * Math.max(W, H), cs = getComputedStyle(el);
  const c = document.createElement('canvas'); c.width = c.height = N;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(im, 0, 0, N, N);
  const r = Math.max(1, Math.round((130 / side) * N)), px = Math.round((0.5 + (W / 2 - 70) / side) * N), py = Math.round((0.5 - H / 2 / side) * N);
  const d = x.getImageData(px - r, py - r, 2 * r + 1, 2 * r + 1).data, sum = [0, 0, 0];
  for (let i = 0; i < d.length; i++) if (i % 4 < 3) sum[i % 4] += d[i];
  const paint = (color, mode = 'source-over') => { x.globalCompositeOperation = mode; x.fillStyle = color; x.fillRect(0, 0, N, N); };
  const avg = `rgb(${sum.map((v) => Math.round(v / (d.length / 4))).join(',')})`;
  if (dark) paint(avg); else { paint('#d2d2d2'); paint(avg, 'color'); }
  paint(`hsl(${cs.getPropertyValue('--cv-h')} ${cs.getPropertyValue('--cv-s')} ${dark ? '6% / .6' : '95% / .3'})`);
  const o = x.getImageData(0, 0, 1, 1).data;
  return `rgb(${o[0]}, ${o[1]}, ${o[2]})`;
}

// Zeigt das Cover in allen angegebenen Kästen (z. B. klein neben dem Titel, weichgezeichnet dahinter). Solange gesucht
// und geladen wird, bleiben sie leer; das eigene Motiv kommt erst, wenn feststeht, dass es kein Cover gibt.
// onHue(farbton) meldet die Farbe.
export function mountCover(song, boxes, onHue = () => {}, onShow = () => {}) {
  let cur = null, dead = false;
  // Farben nur zu gefundenen Covern merken (Eintrag muss schon da sein)
  const save = () => { const key = keyOf(song), old = load()[key]; if (old) store(key, { ...old, hues: cur.hues }); };
  const own = () => { const p = patternCover(song); show(p.src); onHue(p.hue); };
  const show = (src) => {
    onShow(src);
    for (const box of boxes) {
      const old = [...box.children];
      box.append(h('img', { src, alt: '', draggable: 'false', class: 'cv-in' }));
      if (old.length) setTimeout(() => old.forEach((o) => o.remove()), 700);
    }
  };
  async function draw() {
    while (cur.i < cur.urls.length) {
      const src = cur.urls[cur.i];
      const known = cur.hues[src] != null; // „keine Farbe“ jedes Mal neu bestimmen, kostet nur ein winziges Bild
      if (known) onHue(cur.hues[src]);
      let ok = true;
      try { await loadImg(src, false); } catch { ok = false; }
      if (dead) return;
      if (ok) {
        show(src);
        if (known) return;
        let hue = null;
        try { hue = hueOf(await loadImg(tiny(src), true)); } catch { /* Farbe nicht lesbar: neutral */ }
        cur.hues[src] = hue;
        save();
        if (!dead) onHue(hue);
        return;
      }
      if (!navigator.onLine) break; // offline: Treffer behalten
      cur.urls.splice(cur.i, 1); // Bild fehlt dort: nächster Treffer
    }
    own();
  }
  const pick = song.cover || '';
  if (isPattern(pick)) own();
  else if (pick.startsWith('data:')) { show(pick); loadImg(pick, false).then((im) => { if (!dead) onHue(hueOf(im)); }).catch(() => {}); }
  else if (pick) { cur = { urls: [pick], i: 0, hues: { ...load()[keyOf(song)]?.hues } }; draw(); }
  else lookup(song).then((v) => { if (dead) return; cur = { ...v, urls: [...v.urls], hues: { ...v.hues } }; draw(); });
  return { stop() { dead = true; } };
}

// Kleine Cover in der Songliste. Gesucht wird erst, wenn die Zeile zu sehen ist, und immer nur ein Song nach dem
// anderen, damit die Dienste nicht mit Anfragen überrannt werden. Schon bekannte Cover stehen sofort da.
const small = (src) => src.replace('/600x600bb', '/120x120bb').replace('/500x500-', '/120x120-').replace(/\/front-500$/, '/front-250');
let queue = Promise.resolve();
const seen = typeof IntersectionObserver === 'function' ? new IntersectionObserver((list) => {
  for (const e of list) if (e.isIntersecting) { seen.unobserve(e.target); e.target._load?.(); }
}, { rootMargin: '200px' }) : null;

export function coverThumb(song) {
  const box = h('span', { class: 'row-cover', 'aria-hidden': 'true' });
  const put = (src, onerror) => { const img = h('img', { src, alt: '', draggable: 'false', decoding: 'async' }); if (onerror) img.onerror = onerror; box.replaceChildren(img); };
  const own = () => put(patternCover(song).src);
  const use = (v) => { const src = v.urls[v.i]; if (src) put(small(src), () => put(src, own)); else own(); };
  const pick = song.cover || '', known = isPattern(pick) ? { urls: [], i: 0 } : pick ? { urls: [pick], i: 0 } : load()[keyOf(song)];
  box._load = () => {
    if (known) { use(known); return; }
    queue = queue.then(() => (box.isConnected ? lookup(song).then(use) : null)).catch(() => {});
  };
  if (seen) seen.observe(box); else box._load();
  return box;
}

// Foto quadratisch zuschneiden und klein speichern, damit Backup und Sync schlank bleiben
async function photoCover(file) {
  const url = URL.createObjectURL(file);
  try {
    const im = await loadImg(url, false), side = Math.min(im.naturalWidth, im.naturalHeight), c = document.createElement('canvas');
    c.width = c.height = 420;
    c.getContext('2d').drawImage(im, (im.naturalWidth - side) / 2, (im.naturalHeight - side) / 2, side, side, 0, 0, 420, 420);
    for (const q of [0.82, 0.65, 0.45]) { const d = c.toDataURL('image/jpeg', q); if (d.length <= 160000) return d; }
    throw new Error('zu groß');
  } finally { URL.revokeObjectURL(url); }
}

// Cover-Editor: gefundene Albumcover, eigenes Muster mit Farben, eigenes Foto. onChange nach jeder Wahl (song.cover ist gesetzt).
export function openCoverPicker(song, onChange) {
  const big = h('div', { class: 'cp-big' }), found = h('div', { class: 'cp-grid' }), pats = h('div', { class: 'cp-grid' }), dots = h('div', { class: 'cp-dots' });
  const foundBox = h('div', { hidden: true }, h('div', { class: 'cp-cap' }, tr("Gefundene Albumcover")), found);
  const input = h('input', { type: 'file', accept: 'image/*', hidden: true });
  const start = patternCover(song).id.split(':');
  let pat = start[1], pal = Number(start[2]), hits = [], ctl = null;
  const set = (v) => { if (v) song.cover = v; else delete song.cover; onChange(); draw(); };
  const tile = (src, on, label, onClick) => h('button', { class: 'cp-tile' + (on ? ' on' : ''), 'aria-label': label, 'aria-pressed': String(on), onClick }, h('img', { src, alt: '', draggable: 'false' }));
  function draw() {
    ctl?.stop();
    ctl = mountCover(song, [big]);
    const cur = song.cover || '', auto = hits[0];
    foundBox.hidden = !hits.length;
    fill(found, hits.map((u, i) => tile(small(u), cur ? cur === u : u === auto, tr("Cover {0}", i + 1), () => set(u))));
    const own = isPattern(cur) || (!cur && !hits.length);
    fill(pats, PATTERN_IDS.map((id, i) => tile(patternCover(song, `p:${id}:${pal}`).src, own && id === pat, tr("Muster {0}", i + 1), () => { pat = id; set(`p:${pat}:${pal}`); })));
    fill(dots, PALETTES.map((c, i) => h('button', { class: 'cp-dot' + (own && i === pal ? ' on' : ''), 'aria-label': tr("Farben {0}", i + 1), 'aria-pressed': String(own && i === pal), style: `background:conic-gradient(${c[1]} 0 33%, ${c[2]} 0 66%, ${c[0]} 0)`, onClick: () => { pal = i; set(`p:${pat}:${pal}`); } })));
    reset.hidden = !cur;
  }
  input.addEventListener('change', async () => {
    const f = input.files[0];
    input.value = '';
    if (!f) return;
    try { set(await photoCover(f)); } catch { toast(tr("Das Foto konnte nicht geladen werden.")); }
  });
  const reset = h('button', { class: 'btn block', onClick: () => set('') }, tr("Wieder automatisch"));
  draw();
  sheet({ title: tr("Cover"), cls: 'cover-sheet', right: { label: tr("Fertig"), bold: true }, onClose: () => ctl?.stop(), body: h('div', { class: 'cp' },
    h('div', { class: 'cp-top' }, big, h('div', { class: 'cp-side' }, h('b', null, song.title), song.artist && h('span', null, song.artist),
      h('button', { class: 'btn', onClick: () => input.click() }, icon('photo', 'small'), tr("Eigenes Foto")))),
    foundBox, h('div', { class: 'cp-cap' }, tr("Eigenes Design")), pats, dots, reset, input) });
  if (coversOn()) lookup(song).then((v) => { hits = v.urls; if (hits.length) draw(); });
}
