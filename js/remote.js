// Plekto © 2026 Mads (github.com/Mads000). Alle Rechte vorbehalten, siehe LICENSE.
// Handy als Fernbedienung: Der PC zeigt einen QR-Code, das Handy scannt ihn (Kamera-App oder Plekto) und zeigt
// zwei große Knöpfe. Links blättert die Akkorde weiter, rechts den Songtext. Direktverbindung über PeerJS wie beim Sync.
// Der PC bleibt verbunden, solange Plekto offen ist; der jeweils offene Song meldet sich über setRemoteTarget an.
import { tr } from './i18n.js';
import { h, sheet, toast, haptic } from './ui.js';
import { qrSvg } from './qrcode.js';
import * as db from './storage.js';
import { groupedSongs } from './songs.js';

const PREFIX = 'guitar-notebook-rc-';
export const remoteLink = (code) => location.origin + location.pathname + '#/remote/' + code;

function loadPeer() {
  if (window.Peer) return Promise.resolve(window.Peer);
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'vendor/peerjs.min.js';
    s.onload = () => (window.Peer ? resolve(window.Peer) : reject(new Error(tr("Sync-Modul fehlt."))));
    s.onerror = () => reject(new Error(tr("Sync-Modul konnte nicht geladen werden.")));
    document.head.append(s);
  });
}

// ---------- PC: wird ferngesteuert ----------
let host = null; // { peer, code, conns: Set }
let target = null; // { chords(dir), lyrics(), top(), title, hasLyrics }

export const remoteActive = () => !!host;

// Der offene Song meldet sich an (und beim Verlassen mit null ab)
export function setRemoteTarget(t) { target = t; sendState(); }

let lastGrips = '', lastInfo = '';
const sendAll = (msg) => { for (const c of host?.conns || []) { try { if (c.open) c.send(msg); } catch { /* egal */ } } };
function sendState() {
  if (!host) return;
  lastGrips = '';
  const ok = target && target.alive();
  let info = {};
  try { info = ok ? target.info() : {}; } catch { /* Song baut sich gerade auf */ }
  lastInfo = JSON.stringify(info);
  sendAll({ type: 'state', title: ok ? target.title() : '', lyrics: ok ? target.hasLyrics() : false, ...info });
}

// Alle 700 ms: Griffe des Abschnitts oben am PC und Metronom/Aufnahme/Tonart – nur senden, wenn sich etwas ändert
function poll() {
  if (!host || ![...host.conns].some((c) => c.open)) return;
  const ok = target?.alive();
  let info = {};
  try { info = ok ? target.info() : {}; } catch { /* egal */ }
  if (JSON.stringify(info) !== lastInfo) sendState();
  let g = null;
  try { g = ok ? target.grips() : null; } catch { /* egal */ }
  const key = g ? g.idx + '|' + g.name + '|' + g.grips.length : '';
  if (key === lastGrips) return;
  lastGrips = key;
  sendAll({ type: 'grips', name: g?.name || '', play: g?.play || '', grips: g?.grips || [] });
}

// Songliste fürs Handy: auch außerhalb eines Songs, das Handy öffnet damit einen Song am PC
async function sendSongs(c) {
  const list = groupedSongs(await db.getAll('songs'))
    .sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')))
    .map((s) => ({ id: s.id, t: s.title || tr("Ohne Titel"), a: s.artist || '' }));
  try { if (c.open) c.send({ type: 'songs', list }); } catch { /* egal */ }
}

function onCommand(msg, c) {
  if (msg.type === 'songs') { sendSongs(c); return; }
  if (msg.type === 'open') { if (msg.id) location.hash = '#/song/' + encodeURIComponent(msg.id); return; }
  if (!target || !target.alive()) { toast(tr("Fernbedienung: Bitte einen Song öffnen.")); return; }
  const t = msg.type;
  if (t === 'chords') target.chords(1);
  else if (t === 'back') target.chords(-1);
  else if (t === 'lyrics') target.lyrics();
  else if (t === 'top') target.top();
  else if (t === 'metro') target.metro();
  else if (t === 'tempo') target.tempo(msg.d || 1);
  else if (t === 'tap') target.tap();
  else if (t === 'rec') target.rec();
  else if (t === 'semis') target.semis(msg.d || 0);
  else if (t === 'lyricsToggle') target.lyricsToggle();
  setTimeout(sendState, 400);
}

function stopHost() {
  if (!host) return;
  for (const c of host.conns) { try { c.close(); } catch { /* egal */ } }
  try { host.peer.destroy(); } catch { /* egal */ }
  clearInterval(host.timer);
  host = null;
}

export async function openRemoteHost() {
  const box = h('div', { class: 'sync-code' }, h('div', { class: 'sync-code-label' }, tr("Code wird erstellt …")));
  const status = h('p', { class: 'rc-status' });
  const off = h('button', { class: 'btn', onClick: () => { stopHost(); ctl.close(); toast(tr("Fernbedienung getrennt")); } }, tr("Trennen"));
  const ctl = sheet({ title: tr("Handy als Fernbedienung"), right: { label: tr("Fertig"), bold: true }, body: h('div', { class: 'rc-host' },
    h('p', { class: 'rc-hint' }, tr("Scanne den QR-Code mit der Kamera deines Handys. Dann hast du dort zwei große Knöpfe: links blättern die Akkorde, rechts der Songtext.")),
    box, status, off) });
  const showStatus = () => {
    const n = host ? [...host.conns].filter((c) => c.open).length : 0;
    status.textContent = n ? tr("Verbunden mit {0} Handy(s).", n) : tr("Noch kein Handy verbunden.");
  };
  const showCode = (code) => box.replaceChildren(
    h('div', { class: 'sync-qr' }, qrSvg(remoteLink(code))),
    h('div', { class: 'sync-code-num' }, code.slice(0, 3) + ' ' + code.slice(3)),
    h('div', { class: 'sync-code-label' }, tr("Mit der Handy-Kamera scannen, Plekto öffnet sich dort als Fernbedienung.")));
  if (host) { showCode(host.code); showStatus(); return; }
  try {
    const Peer = await loadPeer();
    const code = String(100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000));
    const peer = new Peer(PREFIX + code, { debug: 0 });
    host = { peer, code, conns: new Set(), timer: setInterval(poll, 700) };
    peer.on('open', () => { showCode(code); showStatus(); });
    peer.on('connection', (c) => {
      host?.conns.add(c);
      c.on('open', () => { showStatus(); sendState(); poll(); toast(tr("Fernbedienung verbunden")); });
      c.on('data', (m) => { if (m?.type) onCommand(m, c); });
      c.on('close', () => { host?.conns.delete(c); showStatus(); });
      c.on('error', () => { host?.conns.delete(c); showStatus(); });
    });
    peer.on('disconnected', () => { try { peer.reconnect(); } catch { /* egal */ } });
    peer.on('error', (e) => {
      if (e.type === 'unavailable-id') { stopHost(); ctl.close(); openRemoteHost(); return; }
      if (e.type === 'peer-unavailable') return;
      box.replaceChildren(h('div', { class: 'sync-code-label' }, tr("Verbindung klappt gerade nicht. Bitte Internet prüfen.")));
    });
  } catch (e) { box.replaceChildren(h('div', { class: 'sync-code-label' }, String(e.message || e))); }
}

// ---------- Handy: die Fernbedienung ----------
export async function openRemoteControl(code) {
  let peer = null, conn = null, wake = null, closed = false, retry = 0;
  const title = h('div', { class: 'rc-title' }, tr("Verbinde mit dem PC …"));
  const big = (type, label, sub, cls) => h('button', { class: 'rc-big ' + cls, onClick: () => send(type) },
    h('span', { class: 'rc-big-label' }, label), h('span', { class: 'rc-big-sub' }, sub));
  const lyrBtn = big('lyrics', tr("Text"), tr("Songtext weiter"), 'rc-lyr');
  // Ansicht „Griffe“: Das Handy zeigt die Griffbilder des Abschnitts, der am PC gerade oben steht
  const gripName = h('div', { class: 'rc-grip-name' });
  const gripPlay = h('div', { class: 'rc-grip-play' });
  const gripBox = h('div', { class: 'rc-grips' });
  const gripPanel = h('div', { class: 'rc-grip-panel' }, h('div', { class: 'rc-grip-top' }, gripName, gripPlay), gripBox);
  // Ansicht „Mehr“: Metronom, Tempo antippen, Aufnahme am PC, Tonart, Songtext
  const tile = (label, sub, onClick, cls = '') => {
    const subEl = h('span', { class: 'rc-tile-sub' }, sub);
    const b = h('button', { class: 'rc-tile ' + cls, onClick }, h('span', { class: 'rc-tile-label' }, label), subEl);
    b.sub = subEl;
    return b;
  };
  const metroT = tile(tr("Metronom"), tr("Start"), () => send('metro'));
  const tapT = tile(tr("Tap"), tr("Tempo antippen"), () => send('tap'), 'rc-tap');
  const recT = tile(tr("Aufnahme"), tr("am PC starten"), () => send('rec'), 'rc-rec');
  const keyT = tile(tr("Tonart"), tr("Original"), () => send('semis', { d: 0 }));
  const lyrT = tile(tr("Songtext"), tr("einblenden"), () => send('lyricsToggle'));
  const morePanel = h('div', { class: 'rc-more' },
    metroT, tapT,
    tile('−', tr("langsamer"), () => send('tempo', { d: -1 }), 'rc-mini'), tile('+', tr("schneller"), () => send('tempo', { d: 1 }), 'rc-mini'),
    recT, lyrT,
    tile('♭', tr("Halbton tiefer"), () => send('semis', { d: -1 }), 'rc-mini'), tile('♯', tr("Halbton höher"), () => send('semis', { d: 1 }), 'rc-mini'),
    keyT);
  function showInfo(m) {
    metroT.classList.toggle('on', !!m.metro);
    metroT.sub.textContent = (m.metro ? tr("Stopp") : tr("Start")) + (m.bpm ? ` · ${m.bpm} BPM` : '');
    recT.classList.toggle('on', !!m.rec);
    recT.sub.textContent = m.rec ? tr("läuft – tippen zum Sichern") : tr("am PC starten");
    keyT.sub.textContent = m.semis ? `${m.semis > 0 ? '+' : ''}${m.semis} · ${tr("zurück auf Original")}` : tr("Original");
    lyrT.sub.textContent = m.lyrics ? tr("ausblenden") : tr("einblenden");
  }
  // Ansicht „Songs“: am Handy suchen, am PC öffnen (auch vom Sofa aus, ohne Spielen)
  const search = h('input', { class: 'rc-search', type: 'search', placeholder: tr("Song suchen"), onInput: () => drawSongs() });
  const songBox = h('div', { class: 'rc-songs' }, h('p', { class: 'rc-hint' }, tr("Songs werden geladen …")));
  const songsPanel = h('div', { class: 'rc-songs-panel' }, search, songBox);
  let songs = null;
  function drawSongs() {
    if (!songs) return;
    const q = search.value.trim().toLowerCase();
    const hit = songs.filter((x) => !q || (x.t + ' ' + x.a).toLowerCase().includes(q)).slice(0, 200);
    songBox.replaceChildren(...hit.map((x) => h('button', { class: 'rc-song', onClick: () => { send('open', { id: x.id }); setView('pads'); } },
      h('span', { class: 'rc-song-t' }, x.t), x.a && h('span', { class: 'rc-song-a' }, x.a))));
    if (!hit.length) songBox.append(h('p', { class: 'rc-hint' }, tr("Nichts gefunden.")));
  }
  let view = 'pads';
  const VIEWS = ['pads', 'grips', 'more', 'songs'];
  const seg = (v, label) => h('button', { class: 'rc-seg-btn', 'aria-pressed': String(view === v), onClick: () => setView(v) }, label);
  const segs = h('div', { class: 'rc-seg' }, seg('pads', tr("Knöpfe")), seg('grips', tr("Griffe")), seg('more', tr("Mehr")), seg('songs', tr("Songs")));
  const page = h('div', { class: 'rc-page' },
    h('div', { class: 'rc-head' },
      h('button', { class: 'btn', onClick: () => close() }, tr("Beenden")),
      title),
    segs,
    gripPanel, morePanel, songsPanel,
    h('div', { class: 'rc-pads' }, big('chords', tr("Akkorde"), tr("weiter blättern"), 'rc-chords'), lyrBtn),
    h('div', { class: 'rc-small' },
      h('button', { class: 'btn', onClick: () => send('back') }, tr("Akkorde zurück")),
      h('button', { class: 'btn', onClick: () => send('top') }, tr("Nach oben"))));
  function setView(v) {
    view = v;
    page.classList.toggle('rc-show-grips', v === 'grips');
    page.classList.toggle('rc-show-more', v === 'more');
    page.classList.toggle('rc-show-songs', v === 'songs');
    for (const b of segs.children) b.setAttribute('aria-pressed', String(b === segs.children[VIEWS.indexOf(v)]));
    if (v === 'songs') send('songs', {}, true);
  }
  function showGrips(m) {
    gripName.textContent = m.name || '';
    gripPlay.textContent = m.play || '';
    gripBox.replaceChildren(...(m.grips || []).map((svg) => h('div', { class: 'rc-grip', html: svg })));
    if (!m.grips?.length) gripBox.append(h('p', { class: 'rc-hint' }, m.name ? tr("In diesem Abschnitt stehen keine Griffe.") : tr("Öffne am PC einen Song.")));
    gripPanel.classList.remove('rc-flash'); void gripPanel.offsetWidth; gripPanel.classList.add('rc-flash');
  }
  showGrips({});
  document.body.append(page);
  try { wake = await navigator.wakeLock?.request('screen'); } catch { /* ohne Wachhalten */ }

  function send(type, extra = {}, quiet = false) {
    if (!conn?.open) { if (!quiet) { toast(tr("Nicht verbunden – verbinde neu …")); connect(); } return; }
    if (!quiet) haptic();
    conn.send({ type, ...extra });
  }
  function close() {
    closed = true;
    try { conn?.close(); peer?.destroy(); } catch { /* egal */ }
    try { wake?.release(); } catch { /* egal */ }
    page.remove();
  }
  async function connect() {
    if (closed) return;
    try {
      const Peer = await loadPeer();
      if (!peer || peer.destroyed) {
        peer = new Peer({ debug: 0 });
        peer.on('error', (e) => {
          title.textContent = e.type === 'peer-unavailable' ? tr("PC nicht gefunden. Zeigt er den Code noch?") : tr("Verbindung klappt gerade nicht.");
        });
        await new Promise((res) => peer.on('open', res));
      }
      conn = peer.connect(PREFIX + code, { reliable: true });
      conn.on('open', () => { retry = 0; title.textContent = tr("Verbunden"); if (view === 'songs') send('songs', {}, true); });
      conn.on('data', (m) => {
        if (m?.type === 'grips') { showGrips(m); return; }
        if (m?.type === 'songs') { songs = m.list || []; drawSongs(); return; }
        if (m?.type !== 'state') return;
        showInfo(m);
        title.textContent = m.title || tr("Verbunden – öffne am PC einen Song");
        lyrBtn.lastChild.textContent = m.lyrics || !m.title ? tr("Songtext weiter") : tr("Songtext einblenden");
      });
      conn.on('close', () => {
        if (closed) return;
        title.textContent = tr("Verbindung weg – verbinde neu …");
        if (retry++ < 5) setTimeout(connect, 1500);
      });
    } catch (e) { title.textContent = String(e.message || e); }
  }
  // Nach dem Sperren des Handys: Display-Wachhalten erneuern und neu verbinden, falls die Verbindung weg ist
  document.addEventListener('visibilitychange', async () => {
    if (closed || document.visibilityState !== 'visible') return;
    try { wake = await navigator.wakeLock?.request('screen'); } catch { /* egal */ }
    if (!conn?.open) { retry = 0; connect(); }
  });
  connect();
}
