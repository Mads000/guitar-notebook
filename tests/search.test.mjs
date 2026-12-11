// Testet die Songsuche ohne Browser: node tests/search.test.mjs
const noop = () => {};
globalThis.document = { addEventListener: noop, createElement: () => ({}), querySelector: () => null, querySelectorAll: () => [] };
globalThis.window = { addEventListener: noop };
globalThis.localStorage = { getItem: () => null, setItem: noop, removeItem: noop, length: 0, key: () => null };
const { searchSongs, toggleKeyword, keywordActive } = await import('../js/search.js');

let fails = 0;
const ok = (cond, msg) => { console.log((cond ? '  ✓ ' : '  ✗ ') + msg); if (!cond) fails++; };
const song = (title, artist, extra = {}, chords = ['G', 'D', 'Em', 'C']) => ({ id: title, title, artist, instrument: 'guitar', notes: '', createdAt: '', updatedAt: '',
  sections: [{ id: 'x', name: 'Verse', blocks: [{ id: 'b', type: 'chords', items: chords.map((n) => ({ id: n, name: n })), repeat: 1 }] }], ...extra });
const songs = [
  song('Wonderwall', 'Oasis', { capo: 2, favorite: true }),
  song("Don't Look Back in Anger", 'Oasis'),
  song('Riptide', 'Vance Joy', { instrument: 'ukulele' }, ['Am', 'G', 'C']),
  song('Stolen Dance', 'Milky Chance', { tags: ['Lagerfeuer'], notes: 'ruhig spielen' }),
  song('Über den Wolken', 'Reinhard Mey', { showLyrics: true }),
  song('Can\'t Stop', 'Red Hot Chili Peppers', { sections: [{ id: 's', name: 'Riff', blocks: [{ id: 't', type: 'tab', tabId: 'x' }] }] }),
];
const ctx = { tags: ['Lagerfeuer'], folders: [] };
const find = (q) => searchSongs(songs, q, ctx).hits.map((s) => s.title);

ok(find('w').join() === 'Wonderwall,Über den Wolken', 'ein Buchstabe: nur Wörter in Titel/Künstler, die so anfangen, Titelanfang zuerst');
ok(find('e').length === 0, '„e“ findet nicht mehr jeden Song mit Em');
ok(find('gitarre').length === 5, 'Stichwort Gitarre');
ok(find('ukulele').join() === 'Riptide', 'Stichwort Ukulele');
ok(find('uke').join() === 'Riptide', 'Kurzform uke');
ok(find('capo').join() === 'Wonderwall', 'Stichwort Capo');
ok(find('capo 2').join() === 'Wonderwall' && find('capo 3').length === 0, 'Capo mit Bund');
ok(find('ohne capo').length === 5, 'ohne Capo');
ok(find('favoriten').join() === 'Wonderwall', 'Favoriten');
ok(find('tabs').join() === "Can't Stop", 'Tabs');
ok(find('songtext').join() === 'Über den Wolken', 'Songtext');
ok(find('lagerfeuer').join() === 'Stolen Dance', 'Schlagwort');
ok(find('oasis').length === 2, 'Künstler');
ok(find('oasis gitarre capo').join() === 'Wonderwall', 'Kombiniert');
ok(find('uber').join() === 'Über den Wolken', 'Umlaute egal');
ok(find('wonderwal').join() === 'Wonderwall', 'Präfix');
ok(find('wondrewall').join() === 'Wonderwall', 'ein Tippfehler');
ok(find('Am').join() === 'Riptide', 'Akkordname');
ok(find('d')[0] === "Don't Look Back in Anger", 'Titelanfang zuerst');
ok(find('ruhig').join() === 'Stolen Dance', 'Notizen ab 3 Buchstaben');
ok(toggleKeyword('oasis', 'capo') === 'oasis capo' && toggleKeyword('oasis capo 2', 'capo') === 'oasis', 'Chip an/aus');
ok(keywordActive('Gitarre oasis', 'guitar') && !keywordActive('oasis', 'guitar'), 'Chip-Status');

console.log(fails ? `\n${fails} Fehler` : '\nAlle Tests bestanden');
process.exit(fails ? 1 : 0);
