// Testet die Mustererkennung im Text-Import ohne Browser: node tests/import.test.mjs
const noop = () => {};
globalThis.document = { addEventListener: noop, createElement: () => ({}), querySelector: () => null, querySelectorAll: () => [] };
globalThis.window = { addEventListener: noop };
globalThis.localStorage = { getItem: () => null, setItem: noop, removeItem: noop, length: 0, key: () => null };
const { compressChords, parseText, buildSections } = await import('../js/importer.js');
let fails = 0;
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) fails++; };
const show = (bl) => bl.map((b) => b.items.map((x) => x.name + (x.rep > 1 ? '×' + x.rep : '')).join(' ') + (b.repeat > 1 ? ' |×' + b.repeat : '')).join(' / ');
const t = (s) => show(compressChords(s.split(' ')));
ok(t('G D Em C G D Em C') === 'G D Em C |×2', 'ganze Reihe');
ok(t('G D Em C G D Em C G D Em C G D C C') === 'G D Em C |×3 / G D C C', 'Muster + Schluss: ' + t('G D Em C G D Em C G D Em C G D C C'));
ok(t('Am F C G Am F C E') === 'Am F C G Am F C E', 'kein Muster bleibt');
ok(t('C C C C') === 'C |×4', 'ein Akkord: ' + t('C C C C'));
ok(t('Am Am F C Am Am F C') === 'Am Am F C |×2', 'Läufe im Muster: ' + t('Am Am F C Am Am F C'));
ok(t('E A E A E A B A') === 'E A |×3 / B A', 'kurzes Muster: ' + t('E A E A E A B A'));
// Akkorde über Liedtext (eigener Platzhaltertext)
const sheet = `[Verse 1]
G        D
Zeile eins
Em       C
Zeile zwei
G        D
Zeile drei
Em       C
Zeile vier
G        D
Zeile fuenf
C        C
Zeile sechs

[Solo]
e|-----3---2---0---|
B|---3---3---3-----|
G|-0---------------|
D|-----------------|
A|-----------------|
E|-----------------|`;
const parsed = parseText(sheet);
const { sections } = buildSections(parsed, 'x', { lyrics: false });
const chordsOf = (s) => s.blocks.filter((b) => b.type === 'chords').map((b) => b.items.map((x) => x.name + (x.rep > 1 ? '×' + x.rep : '')).join(' ') + (b.repeat > 1 ? ' |×' + b.repeat : '')).join(' / ');
ok(chordsOf(sections[0]) === 'G D Em C |×2 / G D C C', 'Akkordblatt: ' + chordsOf(sections[0]));
ok(sections[1]?.name === 'Solo' && sections[1].blocks.some((b) => b.type === 'tab'), 'Solo mit Tab erkannt');
console.log(fails ? `\n${fails} Fehler` : '\nAlle Tests bestanden');
process.exit(fails ? 1 : 0);
