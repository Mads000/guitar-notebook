// Plekto © 2026 Mads (github.com/Mads000). Alle Rechte vorbehalten, siehe LICENSE.
// Eigene Cover (ohne Netz): gezeichnete Muster in festen Farbreihen. Ein Song merkt sich nur „p:<muster>:<farben>“
// (song.cover); ohne Wahl ergeben sich Muster und Farben aus dem Titel, immer gleich für denselben Song.
// song.cover kann außerdem ein gewähltes Albumcover (https-Adresse) oder ein eigenes Foto (kleines JPEG) sein.

// Farbreihen: Grund, kräftig, mittel, hell
export const PALETTES = [
  ['#2b1b3d', '#e4572e', '#f3a712', '#f7e3af'], ['#0b3954', '#087e8b', '#ff5a5f', '#bfd7ea'], ['#1f3b2d', '#4f772d', '#90a955', '#ecf39e'],
  ['#3d2b1f', '#c8553d', '#f28f3b', '#ffd5c2'], ['#10162f', '#3a4a9f', '#7f8fe0', '#f2e9d8'], ['#4a1942', '#c33c7d', '#f49fbc', '#fde2e4'],
  ['#12343b', '#2d8f85', '#7fd1ae', '#f6f7d7'], ['#2e5266', '#d1495b', '#edae49', '#f3ead8'], ['#26221f', '#8a6f5a', '#c9b59b', '#f4ece0'], ['#141414', '#4a4a4a', '#9a9a9a', '#f2f2f2'],
];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const rep = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('');
export const PATTERNS = {
  sonne: ([a, b, c, d]) => `<rect width="100" height="100" fill="${c}"/><circle cx="64" cy="42" r="21" fill="${d}"/><path d="M0 62Q22 44 48 60T100 54V100H0z" fill="${b}"/><path d="M0 80Q30 62 60 78T100 74V100H0z" fill="${a}"/>`,
  bogen: ([a, b, c, d]) => `<rect width="100" height="100" fill="${d}"/>${[[44, a], [34, b], [24, c], [14, d]].map(([r, f]) => `<path d="M${50 - r} 100V${58}a${r} ${r} 0 0 1 ${2 * r} 0V100z" fill="${f}"/>`).join('')}`,
  streifen: ([a, b, c, d]) => `<rect width="100" height="100" fill="${a}"/><g fill="none" stroke-width="10">${[b, c, d].map((f, i) => `<path d="M-5 ${34 + i * 10}H38Q58 ${34 + i * 10} 58 ${54 + i * 10}V110" transform="translate(${-i * 10 + 14} 0)" stroke="${f}"/>`).join('')}</g>`,
  platte: ([a, b, c, d]) => `<rect width="100" height="100" fill="${b}"/><circle cx="62" cy="50" r="44" fill="${a}"/><g fill="none" stroke="${c}" stroke-opacity=".35" stroke-width=".8">${rep(5, (i) => `<circle cx="62" cy="50" r="${40 - i * 4.5}"/>`)}</g><circle cx="62" cy="50" r="15" fill="${c}"/><circle cx="62" cy="50" r="2.6" fill="${d}"/>`,
  kacheln: ([a, b, c, d]) => `<rect width="100" height="100" fill="${d}"/><path d="M0 0H50A50 50 0 0 1 0 50z" fill="${a}"/><circle cx="75" cy="25" r="25" fill="${b}"/><path d="M50 50H0A50 50 0 0 0 50 100z" fill="${c}"/><rect x="50" y="50" width="50" height="50" fill="${a}"/><path d="M100 50V100H50A50 50 0 0 1 100 50z" fill="${c}"/>`,
  wellen: ([a, b, c, d]) => `<rect width="100" height="100" fill="${a}"/>${[b, c, d, c, b].map((f, i) => `<path d="M-5 ${22 + i * 14}q13.75-14 27.5 0t27.5 0 27.5 0 27.5 0" fill="none" stroke="${f}" stroke-width="6"/>`).join('')}`,
  nacht: ([a, b, c, d]) => `<rect width="100" height="100" fill="${a}"/><circle cx="34" cy="32" r="15" fill="${d}"/><circle cx="41" cy="27" r="13" fill="${a}"/><g fill="${d}"><circle cx="70" cy="18" r="1.3"/><circle cx="84" cy="36" r="1"/><circle cx="60" cy="40" r="1"/><circle cx="14" cy="54" r="1"/></g><path d="M0 100V78L26 52 46 74 68 46 100 80V100z" fill="${b}"/><path d="M0 100V90L34 72 62 88 84 74 100 86V100z" fill="${c}"/>`,
  buchstabe: ([a, b, c, d], t) => `<rect width="100" height="100" fill="${b}"/><path d="M0 100L100 0V100z" fill="${a}"/><text x="50" y="52" text-anchor="middle" dominant-baseline="central" font-family="-apple-system,Segoe UI,Roboto,Arial,sans-serif" font-weight="900" font-size="${t.length > 1 ? 50 : 72}" letter-spacing="-3" fill="${d}">${esc(t)}</text>`,
};
export const PATTERN_IDS = Object.keys(PATTERNS);

const hash = (s) => { let n = 2166136261; for (const ch of String(s)) n = Math.imul(n ^ ch.codePointAt(0), 16777619); return n >>> 0; };
const initials = (title) => String(title || '?').trim().split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).slice(0, 2).map((w) => [...w.replace(/^[^\p{L}\p{N}]+/u, '')][0].toUpperCase()).join('') || '?';
function hueOfHex(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)), mx = Math.max(r, g, b), df = mx - Math.min(r, g, b);
  if (df < 12) return null;
  return Math.round((mx === r ? ((g - b) / df + 6) % 6 : mx === g ? (b - r) / df + 2 : (r - g) / df + 4) * 60);
}

export const isPattern = (v) => { const m = /^p:([a-z]+):(\d+)$/.exec(v || ''); return !!m && PATTERN_IDS.includes(m[1]) && Number(m[2]) < PALETTES.length; };
export const autoPattern = (song) => { const n = hash(song.title || '?'); return `p:${PATTERN_IDS[n % (PATTERN_IDS.length - 1)]}:${(n >>> 8) % PALETTES.length}`; };
// → { src, hue, id }: das gewählte Muster des Songs, sonst das aus dem Titel
export function patternCover(song, choice = song.cover) {
  const id = isPattern(choice) ? choice : autoPattern(song);
  const [, name, p] = id.split(':'), pal = PALETTES[p];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="400" height="400">${PATTERNS[name](pal, initials(song.title))}</svg>`;
  return { id, hue: hueOfHex(pal[1]), src: 'data:image/svg+xml,' + encodeURIComponent(svg) };
}

// Nur Muster, kleine JPEGs und Bilder der bekannten Cover-Dienste zulassen (Import, Sync), sonst nichts
export function cleanCover(v) {
  if (typeof v !== 'string') return '';
  if (isPattern(v)) return v;
  if (v.length <= 160000 && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(v)) return v;
  if (v.length <= 400 && /^https:\/\/([\w-]+\.mzstatic\.com|[\w-]+\.dzcdn\.net|coverartarchive\.org)\/[\w./%-]+$/.test(v)) return v;
  return '';
}
