// Testet den Cloud-Abgleich ohne Browser und ohne Netz: node tests/cloud.test.mjs
const noop = () => {};
globalThis.document = { addEventListener: noop, createElement: () => ({}), querySelector: () => null, querySelectorAll: () => [] };
globalThis.window = { addEventListener: noop };
globalThis.localStorage = { getItem: () => null, setItem: noop, removeItem: noop, length: 0, key: () => null };
const { cloudRound, cloudBase, changedSinceBase, riskyDeletes } = await import('../js/cloudmerge.js');

let fails = 0;
const ok = (cond, msg) => { console.log((cond ? '  ✓ ' : '  ✗ ') + msg); if (!cond) fails++; };
const day = (d) => new Date(Date.UTC(2026, 0, d)).toISOString();
const sec = (id, name, text = 'x') => ({ id, name, blocks: [{ id: 'b' + id, type: 'notes', text }] });
const song = (id, extra = {}) => ({ id, title: 'Song ' + id, artist: '', instrument: 'guitar', tuning: '', capo: 0, bpm: null, timeSig: '', notes: '', favorite: false, sample: false, folderId: null, createdAt: day(1), updatedAt: day(2), sections: [sec(id + '-v', 'Verse')], ...extra });
const clone = (x) => JSON.parse(JSON.stringify(x));
const dev = (songs = []) => ({ data: { songs, tabs: [], chords: [], patterns: [], folders: [], setlists: [] }, tomb: [], base: null });
function apply(d, w) {
  for (const [st, id] of w.del) { if (st === 'tombstones') d.tomb = d.tomb.filter((t) => t.id !== id); else if (st !== 'trash') d.data[st] = d.data[st].filter((x) => x.id !== id); }
  for (const [st, o] of w.put) { d.data[st] = d.data[st].filter((x) => x.id !== o.id); d.data[st].push(clone(o)); }
  for (const id of w.trash) { d.data.songs = d.data.songs.filter((x) => x.id !== id); d.tomb.push({ id, deletedAt: day(11) }); }
}
let cloud = null;
function sync(d) {
  const r = cloudRound({ local: clone(d.data), localTomb: d.tomb, doc: cloud && clone(cloud), base: d.base });
  apply(d, r.local);
  cloud = r.doc;
  d.base = cloudBase(d.data, d.tomb, cloud);
  return r;
}

const phone = dev([song('a'), song('b')]), pc = dev([song('c')]);
sync(phone);
ok(cloud.songs.length === 2, 'Erstes Gerät lädt alles hoch');
sync(pc);
ok(pc.data.songs.length === 3 && cloud.songs.length === 3, 'Zweites Gerät führt zusammen');
sync(phone);
ok(phone.data.songs.length === 3, 'Erstes Gerät bekommt den Song vom zweiten');
ok(!changedSinceBase(phone.data, phone.base), 'Danach keine offenen Änderungen');

// Verschiedene Songs auf beiden Geräten geändert → beide Änderungen kommen an
phone.data.songs.find((s) => s.id === 'a').title = 'A neu'; phone.data.songs.find((s) => s.id === 'a').updatedAt = day(5);
pc.data.songs.find((s) => s.id === 'b').title = 'B neu'; pc.data.songs.find((s) => s.id === 'b').updatedAt = day(5);
ok(changedSinceBase(phone.data, phone.base), 'Änderung wird erkannt');
sync(phone); sync(pc); sync(phone);
const t = (d, id) => d.data.songs.find((s) => s.id === id)?.title;
ok(t(phone, 'a') === 'A neu' && t(phone, 'b') === 'B neu' && t(pc, 'a') === 'A neu' && t(pc, 'b') === 'B neu', 'Änderungen an verschiedenen Songs bleiben beide erhalten');

// Derselbe Teil auf beiden Geräten → neuere gewinnt, ältere als Version
phone.data.songs.find((s) => s.id === 'c').sections[0].blocks[0].text = 'Handy'; phone.data.songs.find((s) => s.id === 'c').updatedAt = day(6);
pc.data.songs.find((s) => s.id === 'c').sections[0].blocks[0].text = 'PC'; pc.data.songs.find((s) => s.id === 'c').updatedAt = day(7);
sync(phone);
const r = sync(pc);
ok(r.kept === 1, 'Konflikt erkannt, ältere Fassung aufgehoben');
const cs = pc.data.songs.filter((s) => s.id === 'c' || s.versionOf === 'c');
ok(cs.find((s) => s.id === 'c').sections[0].blocks[0].text === 'PC', 'Neuere Fassung gilt');
ok(cs.some((s) => s.versionOf === 'c' && s.sections[0].blocks[0].text === 'Handy'), 'Ältere Fassung ist als Version da');
sync(phone);
ok(phone.data.songs.length === pc.data.songs.length && phone.data.songs.some((s) => s.versionOf === 'c'), 'Version kommt auch aufs andere Gerät');

// Löschen
phone.data.songs = phone.data.songs.filter((s) => s.id !== 'a'); phone.tomb.push({ id: 'a', deletedAt: day(8) });
sync(phone); sync(pc);
ok(!pc.data.songs.some((s) => s.id === 'a') && !cloud.songs.some((s) => s.id === 'a'), 'Löschen kommt auf dem anderen Gerät an');

// Leeres Gerät gegen volle Cloud: nichts wird gelöscht
const fresh = dev([]);
const r2 = sync(fresh);
ok(fresh.data.songs.length === cloud.songs.length && cloud.songs.length > 0, 'Neues Gerät holt alles, Cloud bleibt voll');
ok(riskyDeletes({ local: { trash: ['1', '2', '3', '4'] } }, 5) === 4 && riskyDeletes(r2, 5) === 0, 'Viele Löschungen werden erkannt');

console.log(fails ? `\n${fails} Fehler` : '\nAlle Cloud-Tests bestanden');
process.exit(fails ? 1 : 0);
