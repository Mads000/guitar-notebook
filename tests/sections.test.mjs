// Testet die Kürzel der Abschnittsleiste ohne Browser: node tests/sections.test.mjs
const noop = () => {};
globalThis.document = { addEventListener: noop, createElement: () => ({}), querySelector: () => null, querySelectorAll: () => [] };
globalThis.window = { addEventListener: noop };
globalThis.localStorage = { getItem: () => null, setItem: noop, removeItem: noop, length: 0, key: () => null };
const { sectionShort, sectionShorts } = await import('../js/songs.js');

let fails = 0;
const ok = (cond, msg) => { console.log((cond ? '  ✓ ' : '  ✗ ') + msg); if (!cond) fails++; };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

ok(sectionShort('Strophe 2') === 'St2', 'einzeln: „Strophe 2“ → St2');
ok(sectionShort('Pre-Chorus') === 'PC', 'einzeln: „Pre-Chorus“ → PC');
ok(same(sectionShorts(['Intro', 'Verse 1 & 2', 'Pre-Chorus', 'Chorus', 'Instrumental', 'Outro']), ['Int', 'V1&2', 'PC', 'Ch', 'Ins', 'Ou']),
  'Intro und Instrumental bekommen verschiedene Kürzel');
ok(same(sectionShorts(['Verse', 'Chorus', 'Verse', 'Chorus x2']), ['Ve', 'Ch', 'Ve', 'Ch']), 'gleiche Namen behalten dasselbe Kürzel');
ok(same(sectionShorts(['Strophe 1', 'Strophe 2', 'Refrain']), ['St1', 'St2', 'Re']), 'ohne Doppelte bleibt alles wie bisher');
ok(same(sectionShorts(['Chorus', 'Chor']), ['Choru', 'Chor']), 'ähnliche Namen werden so lange verlängert, bis sie sich unterscheiden');

console.log(fails ? `\n${fails} Test(s) fehlgeschlagen` : '\nAlle Tests bestanden');
process.exit(fails ? 1 : 0);
