// Plekto © 2026 Mads (github.com/Mads000). Alle Rechte vorbehalten, siehe LICENSE.
// Handy als Fernbedienung: Der PC zeigt einen QR-Code, das Handy scannt ihn (Kamera-App oder Plekto) und zeigt
// zwei große Knöpfe. Links blättert die Akkorde weiter, rechts den Songtext. Direktverbindung über PeerJS wie beim Sync.
// Der PC bleibt verbunden, solange Plekto offen ist; der jeweils offene Song meldet sich über setRemoteTarget an.
import { tr } from './i18n.js';
import { h, sheet, toast, haptic } from './ui.js';
import { qrSvg } from './qrcode.js';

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

let lastGrips = '';
function sendState() {
  if (!host) return;
  lastGrips = '';
  const ok = target && target.alive();
  const msg = { type: 'state', title: ok ? target.title() : '', lyrics: ok ? target.hasLyrics() : false };
  for (const c of host.conns) { try { if (c.open) c.send(msg); } catch { /* egal */ } }
}

// Griffe des Abschnitts, der am PC gerade oben steht: nur senden, wenn sich etwas ändert
function sendGrips() {
  if (!host || ![...host.conns].some((c) => c.open)) return;
  const g = target?.alive() ? target.grips() : null;
  const key = g ? g.idx + '|' + g.name + '|' + g.grips.length : '';
  if (key === lastGrips) return;
  lastGrips = key;
  const msg = { type: 'grips', name: g?.name || '', play: g?.play || '', grips: g?.grips || [] };
  for (const c of host.conns) { try { if (c.open) c.send(msg); } catch { /* egal */ } }
}

function onCommand(msg) {
  if (!target || !target.alive()) { toast(tr("Fernbedienung: Bitte einen Song öffnen.")); return; }
  if (msg.type === 'chords') target.chords(1);
  else if (msg.type === 'back') target.chords(-1);
  else if (msg.type === 'lyrics') target.lyrics();
  else if (msg.type === 'top') target.top();
  setTimeout(sendState, 600);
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
    host = { peer, code, conns: new Set(), timer: setInterval(sendGrips, 700) };
    peer.on('open', () => { showCode(code); showStatus(); });
    peer.on('connection', (c) => {
      host?.conns.add(c);
      c.on('open', () => { showStatus(); sendState(); sendGrips(); toast(tr("Fernbedienung verbunden")); });
      c.on('data', (m) => { if (m?.type) onCommand(m); });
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
  let view = 'pads';
  const seg = (v, label) => h('button', { class: 'rc-seg-btn', 'aria-pressed': String(view === v), onClick: () => setView(v) }, label);
  const segs = h('div', { class: 'rc-seg' }, seg('pads', tr("Knöpfe")), seg('grips', tr("Griffe")));
  const page = h('div', { class: 'rc-page' },
    h('div', { class: 'rc-head' },
      h('button', { class: 'btn', onClick: () => close() }, tr("Beenden")),
      title),
    segs,
    gripPanel,
    h('div', { class: 'rc-pads' }, big('chords', tr("Akkorde"), tr("weiter blättern"), 'rc-chords'), lyrBtn),
    h('div', { class: 'rc-small' },
      h('button', { class: 'btn', onClick: () => send('back') }, tr("Akkorde zurück")),
      h('button', { class: 'btn', onClick: () => send('top') }, tr("Nach oben"))));
  function setView(v) {
    view = v;
    page.classList.toggle('rc-show-grips', v === 'grips');
    for (const b of segs.children) b.setAttribute('aria-pressed', String(b === segs.children[v === 'pads' ? 0 : 1]));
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

  function send(type) {
    if (!conn?.open) { toast(tr("Nicht verbunden – verbinde neu …")); connect(); return; }
    haptic();
    conn.send({ type });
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
      conn.on('open', () => { retry = 0; title.textContent = tr("Verbunden"); });
      conn.on('data', (m) => {
        if (m?.type === 'grips') { showGrips(m); return; }
        if (m?.type !== 'state') return;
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
