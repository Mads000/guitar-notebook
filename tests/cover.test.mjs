// Cover-Auswahl: nur passende Treffer, Originalalbum vor Sampler
import assert from 'node:assert';
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.document = { documentElement: { dataset: {} }, addEventListener() {} };
globalThis.window = globalThis; globalThis.addEventListener ??= () => {}; globalThis.matchMedia = () => ({ matches: false, addEventListener() {} });
const { pickCovers } = await import('../js/cover.js');
const { cleanCover, patternCover, PATTERN_IDS } = await import('../js/coverart.js');
const r = (trackName, artistName, collectionName, id) => ({ trackName, artistName, collectionName, artworkUrl100: `https://x/${id}/100x100bb.jpg` });
const list = [r('Testlied', 'Andere Band', 'A', 1), r('Testlied', 'Meine Band', 'Greatest Hits', 2), r('Testlied (Remastered)', 'Meine Band', 'Album', 3), r('Ganz anders', 'Meine Band', 'B', 4)];
assert.deepEqual(pickCovers(list, 'Testlied', 'Meine Band'), ['https://x/3/600x600bb.jpg', 'https://x/2/600x600bb.jpg']);
assert.deepEqual(pickCovers(list, 'Gibt es nicht', ''), []);
assert.equal(patternCover({ title: 'A' }).src, patternCover({ title: 'A' }).src);
for (const id of PATTERN_IDS) assert.ok(patternCover({ title: '<b>&', cover: `p:${id}:1` }).src.includes('svg'));
assert.ok(patternCover({ title: '!!!' }).src && patternCover({ title: '' }).src);
// Fremde Adressen und Formate kommen nicht in den Song
assert.equal(cleanCover('p:sonne:0'), 'p:sonne:0');
for (const bad of ['p:gibtsnicht:0', 'p:sonne:99', 'https://evil.example/a.jpg', 'https://evil.example/x.dzcdn.net/a.jpg', 'data:image/svg+xml,x', 'javascript:alert(1)', 5, null]) assert.equal(cleanCover(bad), '');
assert.ok(cleanCover('https://cdn-images.dzcdn.net/images/cover/ab/500x500-000000-80-0-0.jpg'));
assert.ok(cleanCover('https://coverartarchive.org/release-group/ab-1/front-500'));
console.log('cover ok');
