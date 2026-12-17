// Prüft, ob die ASSETS-Liste im Service Worker (sw.js) zur App passt: node ci/check-assets.mjs
// 1. Jeder Eintrag in ASSETS muss als Datei existieren (sonst schlägt die Offline-Installation fehl).
// 2. Jede ausgelieferte App-Datei (js, styles, vendor, Schriften, Icons) muss in ASSETS stehen,
//    sonst fehlt sie offline. Absichtliche Ausnahmen stehen unten in AUSNAHMEN.
// 3. Alles, was index.html und die JS-Module fest laden (link/src, statische imports), muss in ASSETS stehen.
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join, dirname, normalize, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

// Dateien, die absichtlich NICHT offline gespeichert werden
const AUSNAHMEN = new Set([
  'js/apppack.js',    // App-Paket: nur online, auf Knopfdruck (siehe Kommentar in js/apppack.js)
  'assets/og.png',    // Vorschaubild für geteilte Links, die App braucht es nicht
]);
// Ordner bzw. Muster, deren Dateien ausgeliefert werden und offline da sein müssen
const PRUEFEN = [
  ['js', /\.js$/],
  ['styles', /\.css$/],
  ['vendor', /\.js$/],
  ['assets/fonts', /\.woff2$/],
  ['assets/icons', /\.(png|svg)$/],
  ['assets', /\.(png|svg|jpg|webp)$/],
];

const sw = readFileSync(join(ROOT, 'sw.js'), 'utf8');
const m = sw.match(/const ASSETS\s*=\s*\[([\s\S]*?)\];/);
if (!m) { console.error('✗ ASSETS-Liste in sw.js nicht gefunden'); process.exit(1); }
const assets = [...m[1].matchAll(/['"]([^'"]+)['"]/g)].map((x) => x[1]);
const norm = (p) => normalize(p.replace(/^\.\//, '')).replace(/\\/g, '/');
const inAssets = new Set(assets.map(norm).filter((p) => p !== '.'));

let fails = 0;
const bad = (msg) => { console.log('  ✗ ' + msg); fails++; };

// 1. Doppelte und fehlende Einträge
const seen = new Set();
for (const a of assets) {
  if (seen.has(a)) bad(`ASSETS enthält „${a}“ doppelt`);
  seen.add(a);
  const p = norm(a);
  if (p === '.') continue;
  if (!existsSync(join(ROOT, p)) || !statSync(join(ROOT, p)).isFile()) bad(`ASSETS nennt „${a}“, die Datei gibt es aber nicht`);
}

// 2. Ausgelieferte Dateien, die in ASSETS fehlen
for (const [dir, re] of PRUEFEN) {
  if (!existsSync(join(ROOT, dir))) continue;
  for (const f of readdirSync(join(ROOT, dir))) {
    const p = `${dir}/${f}`;
    if (!re.test(f) || !statSync(join(ROOT, p)).isFile() || AUSNAHMEN.has(p)) continue;
    if (!inAssets.has(p)) bad(`„${p}“ fehlt in der ASSETS-Liste von sw.js (offline nicht verfügbar)`);
  }
}

// 3. Was index.html und die Module fest laden
const html = readFileSync(join(ROOT, 'index.html'), 'utf8');
const refs = [...html.matchAll(/(?:href|src)="([^"#?]+)"/g)].map((x) => x[1]).filter((u) => !/^(https?:|data:|mailto:)/.test(u));
for (const r of refs) if (!inAssets.has(norm(r)) && !AUSNAHMEN.has(norm(r))) bad(`index.html lädt „${r}“, das fehlt in ASSETS`);

// Statische imports ab js/app.js verfolgen (dynamische import() dürfen fehlen, z. B. apppack.js)
const todo = ['js/app.js'], done = new Set();
while (todo.length) {
  const f = todo.pop();
  if (done.has(f)) continue;
  done.add(f);
  if (!existsSync(join(ROOT, f))) { bad(`„${f}“ wird importiert, gibt es aber nicht`); continue; }
  const src = readFileSync(join(ROOT, f), 'utf8');
  for (const im of src.matchAll(/^\s*(?:import|export)\s[^'"]*?from\s*['"](\.[^'"]+)['"]|^\s*import\s*['"](\.[^'"]+)['"]/gm)) {
    const dep = norm(relative(ROOT, join(ROOT, dirname(f), im[1] || im[2])));
    if (!inAssets.has(dep) && !AUSNAHMEN.has(dep)) bad(`„${f}“ importiert „${dep}“, das fehlt in ASSETS`);
    todo.push(dep);
  }
}

if (fails) { console.log(`\n${fails} Problem(e) mit der ASSETS-Liste`); process.exit(1); }
console.log(`  ✓ ASSETS-Liste passt (${assets.length} Einträge, ${done.size} Module geprüft)`);
