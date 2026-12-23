// Plekto © 2026 Mads (github.com/Mads000). Alle Rechte vorbehalten, siehe LICENSE.
// Song-Cover: Zu Titel und Künstler wird das Albumcover im Netz gesucht (Apple iTunes-Suche, sonst Deezer, sonst
// MusicBrainz / Cover Art Archive, alle ohne Schlüssel). Gesucht wird nur, wenn das
// Cover-Design eingeschaltet ist. Gemerkt werden nur die Bildadressen und die Wahl, nur auf diesem Gerät (localStorage
// „gn-covers“), nie im Song, im Backup oder im Sync. Ohne Treffer oder offline: eigenes Motiv aus dem Songtitel.
import { h } from './ui.js';
import { clean } from './lyrics.js';

const KEY = 'gn-covers', ON = 'gn-cover-on', MAX = 400, RETRY = 7 * 864e5;
export const coversOn = () => { try { return localStorage.getItem(ON) === '1'; } catch { return false; } };
export const setCoversOn = (on) => { try { if (on) localStorage.setItem(ON, '1'); else localStorage.removeItem(ON); } catch { /* egal */ } };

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
  return bins[best] > 24 * 24 * 3 ? best * 15 + 7 : null;
}

const hash = (s) => { let n = 2166136261; for (const ch of String(s)) n = Math.imul(n ^ ch.codePointAt(0), 16777619); return n >>> 0; };
// Eigenes Motiv: ruhige Kreisbögen, Farbe und Form ergeben sich aus dem Titel (immer gleich für denselben Song)
export function ownCover(song) {
  const n = hash(song.title || '?'), hue = n % 360, h2 = (hue + 18 + (n >>> 9) % 24) % 360;
  const cx = (n >> 4) % 2 ? 100 : 0, cy = (n >> 5) % 2 ? 100 : 0;
  const rings = [118, 94, 70, 46, 22].map((r, i) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="hsl(${i % 2 ? h2 : hue} ${42 + i * 3}% ${24 + i * 10}%)"/>`).join('');
  return { hue, svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="hsl(${hue} 45% 18%)"/>${rings}</svg>` };
}

// Dasselbe Bild winzig, nur um die Farbe zu bestimmen (eigene Adresse, damit es dem großen nicht in die Quere kommt)
const tiny = (src) => src.replace('/600x600bb', '/60x60bb').replace('/500x500-', '/56x56-').replace(/\/front-500$/, '/front-250');

// Zeigt das Cover in allen angegebenen Kästen (z. B. klein neben dem Titel, weichgezeichnet dahinter). Solange gesucht
// und geladen wird, bleiben sie leer; das eigene Motiv kommt erst, wenn feststeht, dass es kein Cover gibt.
// onHue(farbton) meldet die Farbe. next() wechselt zum nächsten Treffer.
export function mountCover(song, boxes, onHue = () => {}) {
  let cur = null, dead = false, turn = 0;
  const own = ownCover(song), ownSrc = 'data:image/svg+xml,' + encodeURIComponent(own.svg);
  const save = () => store(keyOf(song), { urls: cur.urls, i: cur.i, at: Date.now(), hues: cur.hues });
  const show = (src) => {
    for (const box of boxes) {
      const old = [...box.children];
      box.append(h('img', { src, alt: '', draggable: 'false', class: 'cv-in' }));
      if (old.length) setTimeout(() => old.forEach((o) => o.remove()), 700);
    }
  };
  async function draw() {
    const my = ++turn, stale = () => dead || my !== turn;
    while (cur.i < cur.urls.length) {
      const src = cur.urls[cur.i];
      if (src in cur.hues) onHue(cur.hues[src]);
      let ok = true;
      try { await loadImg(src, false); } catch { ok = false; }
      if (stale()) return;
      if (ok) {
        show(src);
        if (src in cur.hues) return;
        let hue = null;
        try { hue = hueOf(await loadImg(tiny(src), true)); } catch { /* Farbe nicht lesbar: neutral */ }
        cur.hues[src] = hue;
        save();
        if (!stale()) onHue(hue);
        return;
      }
      if (!navigator.onLine) break; // offline: Treffer behalten
      cur.urls.splice(cur.i, 1); // Bild fehlt dort: nächster Treffer
    }
    show(ownSrc); onHue(own.hue);
  }
  lookup(song).then((v) => { if (dead) return; cur = { ...v, urls: [...v.urls], hues: { ...v.hues } }; draw(); });
  return {
    // → { n, total } der neuen Wahl, null wenn es nichts zu wechseln gibt
    next() {
      if (!cur?.urls.length) return null;
      cur.i = (cur.i + 1) % (cur.urls.length + 1);
      save();
      draw();
      return { n: cur.i + 1, total: cur.urls.length + 1 };
    },
    stop() { dead = true; },
  };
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
  const own = () => put('data:image/svg+xml,' + encodeURIComponent(ownCover(song).svg));
  const use = (v) => { const src = v.urls[v.i]; if (src) put(small(src), () => put(src, own)); else own(); };
  const known = load()[keyOf(song)];
  box._load = () => {
    if (known) { use(known); return; }
    queue = queue.then(() => (box.isConnected ? lookup(song).then(use) : null)).catch(() => {});
  };
  if (seen) seen.observe(box); else box._load();
  return box;
}
