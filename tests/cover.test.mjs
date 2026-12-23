// Cover-Auswahl: nur passende Treffer, Originalalbum vor Sampler
import assert from 'node:assert';
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.document = { documentElement: { dataset: {} }, addEventListener() {} };
globalThis.window = globalThis; globalThis.addEventListener ??= () => {}; globalThis.matchMedia = () => ({ matches: false, addEventListener() {} });
const { pickCovers, ownCover } = await import('../js/cover.js');
const r = (trackName, artistName, collectionName, id) => ({ trackName, artistName, collectionName, artworkUrl100: `https://x/${id}/100x100bb.jpg` });
const list = [r('Testlied', 'Andere Band', 'A', 1), r('Testlied', 'Meine Band', 'Greatest Hits', 2), r('Testlied (Remastered)', 'Meine Band', 'Album', 3), r('Ganz anders', 'Meine Band', 'B', 4)];
assert.deepEqual(pickCovers(list, 'Testlied', 'Meine Band'), ['https://x/3/600x600bb.jpg', 'https://x/2/600x600bb.jpg']);
assert.deepEqual(pickCovers(list, 'Gibt es nicht', ''), []);
assert.equal(ownCover({ title: 'A' }).svg, ownCover({ title: 'A' }).svg);
console.log('cover ok');
