// Browser-Ladetest: startet einen kleinen Webserver, öffnet Plekto in Chromium (Handy und PC, Deutsch und Englisch)
// und prüft: App zeichnet die Startseite, keine JS-Fehler, keine fehlenden Dateien, Service Worker installiert
// (dabei lädt er alle ASSETS – fehlt eine Datei, schlägt das fehl).
// Lokal: node ci/browser-smoke.cjs   (braucht das npm-Paket „playwright“ mit Chromium)
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const ROOT = path.join(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.txt': 'text/plain' };

function serve() {
  const server = http.createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p.endsWith('/')) p += 'index.html';
    const file = path.join(ROOT, path.normalize(p));
    if (!file.startsWith(ROOT) || !fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404); res.end('not found'); return; }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((ok) => server.listen(0, '127.0.0.1', () => ok(server)));
}

const RUNS = [
  { name: 'Handy hochkant, Deutsch', viewport: { width: 390, height: 844 }, lang: 'de', mobile: true },
  { name: 'Handy quer, Deutsch', viewport: { width: 844, height: 390 }, lang: 'de', mobile: true },
  { name: 'PC, Englisch, dunkel', viewport: { width: 1440, height: 900 }, lang: 'en', dark: true },
];

(async () => {
  const server = await serve();
  const base = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch();
  let fails = 0;
  for (const run of RUNS) {
    const errors = [];
    const ctx = await browser.newContext({ viewport: run.viewport, isMobile: !!run.mobile, hasTouch: !!run.mobile, colorScheme: run.dark ? 'dark' : 'light' });
    // Nichts nach außen (LRCLIB, PeerJS-Server …): der Test soll ohne Netz laufen
    await ctx.route((url) => !url.href.startsWith(base), (route) => route.abort());
    // Sprache vorwählen, damit die Startseite statt der Sprachwahl kommt
    await ctx.addInitScript(([lang, dark]) => {
      try { if (!localStorage.getItem('gn-lang')) localStorage.setItem('gn-lang', lang); if (dark) localStorage.setItem('gn-theme', 'dark'); } catch (e) {}
    }, [run.lang, !!run.dark]);
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push('JS-Fehler: ' + e.message));
    page.on('console', (m) => { if (m.type() === 'error' && !/net::ERR_FAILED|ERR_BLOCKED/.test(m.text())) errors.push('Konsole: ' + m.text()); });
    page.on('response', (r) => { if (r.url().startsWith(base) && r.status() >= 400) errors.push(`Datei fehlt (${r.status()}): ${r.url().slice(base.length)}`); });
    try {
      await page.goto(base, { waitUntil: 'load' });
      await page.waitForFunction(() => document.querySelector('#app')?.children.length > 0, null, { timeout: 15000 });
      // Service Worker: Installation lädt alle ASSETS; fehlt eine, wird er nie aktiv
      const sw = await page.evaluate(() => Promise.race([
        navigator.serviceWorker.ready.then((r) => r.active ? 'aktiv' : 'nicht aktiv'),
        new Promise((ok) => setTimeout(() => ok('Zeitüberschreitung'), 20000)),
      ]));
      if (sw !== 'aktiv') errors.push('Service Worker: ' + sw + ' (fehlt eine Datei aus ASSETS?)');
      // Einmal neu laden: jetzt über den Service Worker
      await page.reload({ waitUntil: 'load' });
      await page.waitForFunction(() => document.querySelector('#app')?.children.length > 0, null, { timeout: 15000 });
      await page.waitForTimeout(1500); // „Was ist neu“, Hintergrund-Sicherung usw. laufen lassen
      const text = (await page.textContent('#app')) || '';
      if (text.trim().length < 5) errors.push('Startseite ist leer');
      // Beispiel-Songs laden und den ersten Song öffnen (Spiel-Ansicht)
      await page.keyboard.press('Escape'); // „Was ist neu“ schließen, falls offen
      await page.getByRole('button', { name: run.lang === 'en' ? 'Load sample songs' : 'Beispiel-Songs laden' }).click({ timeout: 10000 });
      await page.locator('.row-main').first().click({ timeout: 10000 });
      await page.waitForFunction(() => location.hash.startsWith('#/song/'), null, { timeout: 10000 });
      await page.waitForTimeout(1000);
      if (((await page.textContent('#app')) || '').trim().length < 5) errors.push('Song-Ansicht ist leer');
      if (process.env.SCREENSHOTS) await page.screenshot({ path: path.join(process.env.SCREENSHOTS, run.name.replace(/[^a-z0-9]+/gi, '-') + '.png') });
    } catch (e) {
      errors.push('Laden fehlgeschlagen: ' + e.message.split('\n')[0]);
    }
    await ctx.close();
    if (errors.length) { fails++; console.log(`  ✗ ${run.name}`); for (const e of errors) console.log('      ' + e); }
    else console.log(`  ✓ ${run.name}`);
  }
  await browser.close();
  server.close();
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
