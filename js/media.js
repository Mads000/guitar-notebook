// Plekto © 2026 Mads (github.com/Mads000). Alle Rechte vorbehalten, siehe LICENSE.
// Fotos und Audioaufnahmen je Song – lokal in IndexedDB (Store „media“), getrennt vom App-Code.
// Datensatz: { id, songId, kind: 'image' | 'audio', type, name, data: ArrayBuffer, thumb?: ArrayBuffer,
//              width?, height?, duration?, createdAt }
import { tr } from './i18n.js';
import * as db from './storage.js';
import { h, fill, icon, sheet, actionSheet, confirmDialog, alertDialog, ask, toast, offerFile, note, sx, haptic } from './ui.js';
import { uid, now } from './songs.js';
import * as gd from './gdrive.js';

export const listMedia = async (songId) => (await db.getAllByIndex('media', 'songId', songId)).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
export const mediaBlob = (m, thumb = false) => new Blob([thumb ? m.thumb : m.data], { type: thumb ? 'image/jpeg' : m.type });

const toBuffer = (blob) => (blob.arrayBuffer ? blob.arrayBuffer() : new Promise((res, rej) => {
  const r = new FileReader();
  r.onload = () => res(r.result);
  r.onerror = () => rej(r.error);
  r.readAsArrayBuffer(blob);
}));

export function formatTime(sec) {
  sec = Math.max(0, Math.round(sec || 0));
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
}

// ---------- Fotos ----------
function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error(tr("Das Bild konnte nicht gelesen werden."))); };
    img.src = url;
  });
}

// Foto für den KI-Assistenten: verkleinert (lesbar, aber sparsam) als Base64-JPEG
export async function fileToAiImage(file) {
  const img = await loadImage(file);
  const { blob } = await toJpeg(img, 1600, 0.85);
  return toB64(await toBuffer(blob));
}
export const mediaToAiImage = (m) => toB64(m.data);

// Verkleinert auf maximal `max` Pixel Kantenlänge und speichert als JPEG (spart Speicher auf dem iPhone).
function toJpeg(img, max, quality) {
  const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(img.naturalWidth * scale));
  c.height = Math.max(1, Math.round(img.naturalHeight * scale));
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(img, 0, 0, c.width, c.height);
  return new Promise((resolve, reject) => c.toBlob((b) => (b ? resolve({ blob: b, w: c.width, h: c.height }) : reject(new Error(tr("Bild konnte nicht umgewandelt werden.")))), 'image/jpeg', quality));
}

export async function addImages(songId, files) {
  let n = 0;
  for (const file of files) {
    try {
      const img = await loadImage(file);
      const full = await toJpeg(img, 2048, 0.85);
      const thumb = await toJpeg(img, 360, 0.75);
      await db.put('media', {
        id: 'm' + uid(), songId, kind: 'image', type: 'image/jpeg', name: (file.name || tr("Foto")).replace(/\.[^.]+$/, ''),
        data: await toBuffer(full.blob), thumb: await toBuffer(thumb.blob), width: full.w, height: full.h, createdAt: now(),
      });
      n++;
    } catch (e) {
      console.error(e);
      await alertDialog(tr("Foto nicht gespeichert"), `${file.name || tr("Das Foto")}: ${e.message || e}`);
    }
  }
  return n;
}

// Öffnet Kamera oder Mediathek. Muss direkt aus einem Tippen heraus aufgerufen werden (iOS).
export function pickPhotos(songId, { camera = false } = {}, onDone) {
  const input = h('input', { type: 'file', accept: 'image/*', class: 'hidden', multiple: !camera, capture: camera ? 'environment' : null });
  input.addEventListener('change', async () => {
    const files = [...input.files];
    input.remove();
    if (!files.length) return;
    toast(files.length > 1 ? tr("{0} Fotos werden gespeichert …", files.length) : tr("Foto wird gespeichert …"), 1500);
    const n = await addImages(songId, files);
    if (n) toast(n === 1 ? tr("Foto hinzugefügt") : tr("{0} Fotos hinzugefügt", n));
    onDone();
  });
  document.body.append(input);
  input.click();
}

export function addPhotoMenu(songId, onDone) {
  actionSheet(tr("Foto hinzufügen"), [
    { label: tr("Foto aufnehmen"), quick: tr("Aufnehmen"), sIcon: 'camera', onClick: () => pickPhotos(songId, { camera: true }, onDone) },
    { label: tr("Aus Mediathek wählen"), quick: tr("Mediathek"), sIcon: 'photo', onClick: () => pickPhotos(songId, {}, onDone) },
  ]);
}

// Vollbildansicht mit Blättern, Zoom (Doppeltippen oder Lupe), Teilen und Löschen.
export function openLightbox(images, index, { editable = false, onChange, onAnalyze } = {}) {
  let i = index, zoom = false, url = null;
  const img = h('img', { class: 'lb-img', alt: '' });
  const stage = h('div', { class: 'lb-stage' }, img);
  const counter = h('span', { class: 'lb-count' });
  const show = () => {
    if (url) URL.revokeObjectURL(url);
    url = URL.createObjectURL(mediaBlob(images[i]));
    img.src = url;
    zoom = false;
    wrap.classList.remove('zoomed');
    counter.textContent = images.length > 1 ? `${i + 1} / ${images.length}` : '';
    prev.disabled = i === 0;
    next.disabled = i === images.length - 1;
  };
  const toggleZoom = () => { zoom = !zoom; wrap.classList.toggle('zoomed', zoom); };
  const close = () => { if (url) URL.revokeObjectURL(url); wrap.remove(); document.removeEventListener('keydown', onKey); };
  const prev = h('button', { class: 'lb-btn lb-prev', 'aria-label': tr("Vorheriges Foto"), onClick: () => { if (i > 0) { i--; show(); } } }, icon('back'));
  const next = h('button', { class: 'lb-btn lb-next', 'aria-label': tr("Nächstes Foto"), onClick: () => { if (i < images.length - 1) { i++; show(); } } }, icon('chevron'));
  const wrap = h('div', { class: 'lightbox', role: 'dialog', 'aria-label': tr("Foto") },
    h('div', { class: 'lb-bar' },
      h('button', { class: 'lb-btn', 'aria-label': tr("Schließen"), onClick: close }, icon('close')),
      counter,
      h('span', { class: 'lb-spacer' }),
      onAnalyze && h('button', { class: 'lb-btn', 'aria-label': tr("Mit KI auswerten"), onClick: () => { const m = images[i]; close(); onAnalyze([m]); } }, icon('magic')),
      h('button', { class: 'lb-btn', 'aria-label': tr("Zoomen"), onClick: toggleZoom }, icon('search')),
      h('button', { class: 'lb-btn', 'aria-label': tr("Teilen oder sichern"), onClick: () => offerFile(mediaBlob(images[i]), `${images[i].name || tr("Foto")}.jpg`, { title: tr("Foto"), openable: true }) }, icon('share')),
      editable && h('button', {
        class: 'lb-btn', 'aria-label': tr("Foto löschen"),
        onClick: async () => {
          if (!(await confirmDialog(tr("Foto löschen?"), tr("Das Foto wird aus diesem Song entfernt."), { ok: tr("Löschen"), destructive: true }))) return;
          await db.del('media', images[i].id);
          images.splice(i, 1);
          if (onChange) onChange();
          if (!images.length) { close(); return; }
          i = Math.min(i, images.length - 1);
          show();
        },
      }, icon('trash'))),
    stage, prev, next);
  stage.addEventListener('dblclick', toggleZoom);
  let x0 = null;
  stage.addEventListener('touchstart', (e) => { x0 = e.touches.length === 1 ? e.touches[0].clientX : null; }, { passive: true });
  stage.addEventListener('touchend', (e) => {
    if (x0 == null || zoom) return;
    const dx = e.changedTouches[0].clientX - x0;
    if (dx > 60) prev.click(); else if (dx < -60) next.click();
  });
  const onKey = (e) => { if (e.key === 'Escape') close(); if (e.key === 'ArrowLeft') prev.click(); if (e.key === 'ArrowRight') next.click(); };
  document.addEventListener('keydown', onKey);
  document.body.append(wrap);
  show();
}

// ---------- Audio ----------
// Mikrofon-Wahl (z. B. USB-Interface am PC). Gilt nur für dieses Gerät.
const MIC_KEY = 'plekto-mic';
const micId = () => { try { return localStorage.getItem(MIC_KEY) || ''; } catch { return ''; } };
// Ohne Rauschunterdrückung/Automatik – klingt bei Gitarre natürlicher.
const micConstraints = () => ({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, ...(micId() ? { deviceId: { ideal: micId() } } : {}) } });

// Auswahlfeld für das Mikrofon. Erscheint nur, wenn es mehr als eins gibt.
// Namen kennt der Browser erst nach der ersten Freigabe – darum nach jeder Aufnahme neu füllen (el.update()).
export function micPicker() {
  const sel = h('select', { class: 'field mic-select', 'aria-label': tr("Mikrofon") });
  const el = h('label', { class: 'mic-pick hidden' }, sel);
  el.update = async () => {
    let ins = [];
    try { ins = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'audioinput' && d.deviceId); } catch { /* egal */ }
    const ids = new Set(ins.map((d) => d.deviceId));
    el.classList.toggle('hidden', ins.length < 2);
    sel.replaceChildren(...ins.map((d, i) => h('option', { value: d.deviceId === 'default' ? '' : d.deviceId }, d.label || tr("Mikrofon {0}", i + 1))));
    sel.value = ids.has(micId()) ? micId() : '';
  };
  sel.addEventListener('change', () => { try { if (sel.value) localStorage.setItem(MIC_KEY, sel.value); else localStorage.removeItem(MIC_KEY); } catch { /* voll */ } });
  el.update();
  return el;
}

// Neue Aufnahmen gleich für die Cloud markieren (Einstellung unter Cloud-Backup)
const autoCloud = () => gd.connected() && !!gd.state().mediaAuto;
export const REMOTE_LIST = 'plekto-remote-media';
// Aufnahmen, die nur auf anderen Geräten liegen (aus der Cloud-Liste, ohne Ton)
function remoteRecordings(songId, localIds) {
  let all = {};
  try { all = JSON.parse(localStorage.getItem(REMOTE_LIST)) || {}; } catch { /* leer */ }
  return Object.values(all).flatMap((d) => (d.items || []).filter((i) => i.songId === songId && !localIds.has(i.id)).map((i) => ({ ...i, device: d.device })));
}
const cloudChanged = () => window.dispatchEvent(new Event('plekto-media-cloud'));

async function saveAudio(songId, blob, duration, name) {
  const m = { id: 'm' + uid(), songId, kind: 'audio', type: blob.type, name, data: await toBuffer(blob), duration, createdAt: now() };
  if (autoCloud()) m.cloud = true;
  await db.put('media', m);
  cloudChanged(); // auch ohne Cloud-Haken: die anderen Geräte sollen sehen, dass es hier eine Aufnahme gibt
  return m;
}
const AUDIO_TYPES = ['audio/mp4', 'audio/aac', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus'];
const extFor = (type) => (/mp4|aac/.test(type) ? 'm4a' : /ogg/.test(type) ? 'ogg' : 'webm');

export async function openRecorder(songId, onSaved) {
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
    alertDialog(tr("Aufnahme nicht möglich"), sx(tr("Dieser Browser unterstützt keine Audioaufnahme. Auf dem iPhone ist iOS 14.3 oder neuer nötig, und die App muss über HTTPS installiert sein."), tr("Hier nicht möglich (ab iOS 14.3, über HTTPS).")));
    return;
  }
  const existing = (await listMedia(songId)).filter((m) => m.kind === 'audio').length;
  let stream = null, rec = null, chunks = [], t0 = 0, timer = null, blob = null, duration = 0, saved = false;
  let actx = null, analyser = null, raf = 0, previewUrl = null;
  const mime = AUDIO_TYPES.find((t) => MediaRecorder.isTypeSupported?.(t)) || '';

  const time = h('div', { class: 'rec-time' }, '0:00');
  const level = h('div', { class: 'rec-level' }, h('span'));
  const hint = h('p', { class: 'hint center' }, sx(tr("Tippe auf den roten Knopf, um die Aufnahme zu starten."), tr("Roten Knopf antippen.")));
  const recBtn = h('button', { class: 'rec-btn', 'aria-label': tr("Aufnahme starten") }, h('span'));
  const nameInput = h('input', { class: 'field', value: tr("Aufnahme {0}", existing + 1), placeholder: tr("Name der Aufnahme") });
  const player = h('audio', { controls: true, class: 'rec-player hidden', preload: 'metadata' });
  const mic = micPicker();
  const after = h('div', { class: 'stack hidden' },
    nameInput,
    player,
    h('div', { class: 'btn-row' },
      h('button', { class: 'btn danger', onClick: () => { blob = null; s.close(); } }, tr("Verwerfen")),
      h('button', { class: 'btn primary', onClick: () => s.close() }, tr("Sichern"))));

  function meter() {
    if (!analyser) return;
    const data = new Uint8Array(analyser.fftSize);
    analyser.getByteTimeDomainData(data);
    let peak = 0;
    for (const v of data) peak = Math.max(peak, Math.abs(v - 128));
    level.firstChild.style.transform = `scaleX(${Math.min(1, peak / 90)})`;
    raf = requestAnimationFrame(meter);
  }

  function release() {
    cancelAnimationFrame(raf);
    clearInterval(timer);
    if (stream) stream.getTracks().forEach((t) => t.stop());
    stream = null;
    if (actx) actx.close().catch(() => {});
    actx = analyser = null;
  }

  async function start() {
    try {
      stream = await navigator.mediaDevices.getUserMedia(micConstraints());
      mic.update();
    } catch (e) {
      alertDialog(tr("Kein Zugriff auf das Mikrofon"), sx(tr("Bitte erlaube den Mikrofonzugriff (iPhone: Einstellungen → Safari → Mikrofon) und versuche es erneut."), tr("Mikrofon erlauben: Einstellungen → Safari → Mikrofon.")));
      return;
    }
    chunks = [];
    rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
    rec.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
    rec.onstop = () => {
      duration = (Date.now() - t0) / 1000;
      blob = new Blob(chunks, { type: rec.mimeType || mime || 'audio/mp4' });
      release();
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      previewUrl = URL.createObjectURL(blob);
      player.src = previewUrl;
      player.classList.remove('hidden');
      after.classList.remove('hidden');
      recBtn.classList.add('hidden');
      level.classList.add('hidden');
      mic.classList.add('hidden');
      hint.textContent = tr("Anhören, benennen und sichern.");
    };
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) {
        actx = new AC();
        analyser = actx.createAnalyser();
        analyser.fftSize = 512;
        actx.createMediaStreamSource(stream).connect(analyser);
        meter();
      }
    } catch { /* Pegelanzeige ist optional */ }
    rec.start(1000);
    t0 = Date.now();
    timer = setInterval(() => { time.textContent = formatTime((Date.now() - t0) / 1000); }, 250);
    recBtn.classList.add('recording');
    recBtn.setAttribute('aria-label', tr("Aufnahme stoppen"));
    hint.textContent = tr("Aufnahme läuft … Tippe erneut, um zu stoppen.");
  }

  function stop() { if (rec && rec.state !== 'inactive') rec.stop(); }

  recBtn.addEventListener('click', () => (rec && rec.state === 'recording' ? stop() : start()));
  const onHide = () => { if (document.visibilityState === 'hidden') stop(); };
  document.addEventListener('visibilitychange', onHide);

  // Schließen sichert eine vorhandene Aufnahme automatisch – nur „Verwerfen“ verwirft.
  async function finish() {
    document.removeEventListener('visibilitychange', onHide);
    if (rec && rec.state === 'recording') {
      await new Promise((r) => { rec.addEventListener('stop', r, { once: true }); rec.stop(); });
    }
    release();
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    if (!blob || saved) return;
    saved = true;
    try {
      await saveAudio(songId, blob, duration, nameInput.value.trim() || tr("Aufnahme {0}", existing + 1));
      toast(tr("Aufnahme gesichert"));
      onSaved();
    } catch (e) {
      alertDialog(tr("Aufnahme nicht gespeichert"), String(e.message || e));
    }
  }

  const s = sheet({
    title: tr("Aufnahme"), body: h('div', { class: 'recorder' }, time, level, recBtn, hint, mic, after),
    right: { label: tr("Fertig"), bold: true }, onClose: finish,
  });
}

// Aufnehmen beim Spielen: kleine Leiste unten, der Song bleibt bedienbar (Blättern, Metronom …).
// Stopp sichert sofort als „Aufnahme n“; danach kann gleich die nächste starten.
let live = null;
export const closeLiveRecorder = () => live?.close();
export function openLiveRecorder({ host = document.body, songId, onSaved } = {}) {
  if (live) return live;
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
    alertDialog(tr("Aufnahme nicht möglich"), sx(tr("Dieser Browser unterstützt keine Audioaufnahme. Auf dem iPhone ist iOS 14.3 oder neuer nötig, und die App muss über HTTPS installiert sein."), tr("Hier nicht möglich (ab iOS 14.3, über HTTPS).")));
    return null;
  }
  const mime = AUDIO_TYPES.find((t) => MediaRecorder.isTypeSupported?.(t)) || '';
  let stream = null, rec = null, chunks = [], t0 = 0, timer = 0, actx = null, analyser = null, raf = 0, closed = false;
  const time = h('b', { class: 'lr-time' }, '0:00');
  const level = h('span', { class: 'lr-level' }, h('span'));
  const recBtn = h('button', { class: 'tp-btn lr-rec', 'aria-label': tr("Aufnahme starten") }, h('span'));
  const mic = micPicker();
  const bar = h('div', { class: 'tab-player live-rec', role: 'toolbar', 'aria-label': tr("Aufnahme beim Spielen") },
    recBtn, h('div', { class: 'lr-val' }, time, level), mic,
    h('button', { class: 'tp-btn', 'aria-label': tr("Schließen"), onClick: () => close() }, icon('close', 'small')));
  const recording = () => rec && rec.state === 'recording';
  const draw = () => {
    bar.classList.toggle('on', recording());
    recBtn.setAttribute('aria-label', recording() ? tr("Aufnahme stoppen und sichern") : tr("Aufnahme starten"));
    mic.classList.toggle('busy', recording());
  };
  const meter = () => {
    if (!analyser) return;
    const d = new Uint8Array(analyser.fftSize);
    analyser.getByteTimeDomainData(d);
    let peak = 0;
    for (const v of d) peak = Math.max(peak, Math.abs(v - 128));
    level.firstChild.style.transform = `scaleX(${Math.min(1, peak / 90)})`;
    raf = requestAnimationFrame(meter);
  };
  const release = () => {
    cancelAnimationFrame(raf);
    clearInterval(timer);
    stream?.getTracks().forEach((t) => t.stop());
    stream = null;
    actx?.close().catch(() => {});
    actx = analyser = null;
    level.firstChild.style.transform = 'scaleX(0)';
  };
  async function start() {
    try { stream = await navigator.mediaDevices.getUserMedia(micConstraints()); } catch {
      alertDialog(tr("Kein Zugriff auf das Mikrofon"), sx(tr("Bitte erlaube den Mikrofonzugriff (iPhone: Einstellungen → Safari → Mikrofon) und versuche es erneut."), tr("Mikrofon erlauben: Einstellungen → Safari → Mikrofon.")));
      return;
    }
    if (closed) { release(); return; }
    mic.update();
    chunks = [];
    rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
    rec.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) { actx = new AC(); analyser = actx.createAnalyser(); analyser.fftSize = 512; actx.createMediaStreamSource(stream).connect(analyser); meter(); }
    } catch { /* Pegel ist optional */ }
    rec.start(1000);
    t0 = Date.now();
    time.textContent = '0:00';
    timer = setInterval(() => { time.textContent = formatTime((Date.now() - t0) / 1000); }, 250);
    haptic();
    draw();
  }
  async function stop() {
    if (!recording()) return;
    const r = rec;
    await new Promise((res) => { r.addEventListener('stop', res, { once: true }); r.stop(); });
    const duration = (Date.now() - t0) / 1000;
    const blob = new Blob(chunks, { type: r.mimeType || mime || 'audio/mp4' });
    rec = null;
    release();
    draw();
    if (!blob.size) return;
    try {
      const n = (await listMedia(songId)).filter((m) => m.kind === 'audio').length;
      const m = await saveAudio(songId, blob, duration, tr("Aufnahme {0}", n + 1));
      toast(m.cloud ? tr("„{0}“ gesichert, geht in die Cloud", m.name) : tr("„{0}“ gesichert", m.name), 2200);
      onSaved?.();
    } catch (e) { alertDialog(tr("Aufnahme nicht gespeichert"), String(e.message || e)); }
  }
  recBtn.addEventListener('click', () => (recording() ? stop() : start()));
  // iOS schaltet das Mikrofon im Hintergrund ab – darum vorher sichern
  const onHide = () => { if (document.visibilityState === 'hidden') stop(); };
  document.addEventListener('visibilitychange', onHide);
  async function close() {
    if (closed) return;
    closed = true;
    document.removeEventListener('visibilitychange', onHide);
    await stop();
    release();
    bar.remove();
    live = null;
  }
  host.append(bar);
  draw();
  live = { close };
  start();
  return live;
}

let playing = null; // { audio, url, id, btn }
function stopPlayback() {
  if (!playing) return;
  playing.audio.pause();
  URL.revokeObjectURL(playing.url);
  playing.btn.replaceChildren(icon('play'));
  playing.btn.classList.remove('on');
  playing = null;
}

function audioRow(m, editable, refresh) {
  const btn = h('button', { class: 'play-btn', 'aria-label': `${m.name} abspielen` }, icon('play'));
  const prog = h('span', { class: 'audio-time' }, formatTime(m.duration));
  btn.addEventListener('click', () => {
    if (playing && playing.id === m.id) { stopPlayback(); return; }
    stopPlayback();
    const url = URL.createObjectURL(mediaBlob(m));
    const audio = new Audio(url);
    playing = { audio, url, id: m.id, btn };
    btn.replaceChildren(icon('pause'));
    btn.classList.add('on');
    audio.ontimeupdate = () => { prog.textContent = `${formatTime(audio.currentTime)} / ${formatTime(m.duration || audio.duration)}`; };
    audio.onended = () => { stopPlayback(); prog.textContent = formatTime(m.duration); };
    audio.play().catch(() => { stopPlayback(); toast(tr("Wiedergabe nicht möglich")); });
  });
  const menu = () => actionSheet(m.name, [
    { label: tr("Umbenennen"), quick: tr("Umbenennen"), sIcon: 'rename', onClick: async () => { const n = await ask(tr("Aufnahme benennen"), { value: m.name, ok: tr("Sichern") }); if (n) { m.name = n; if (m.cloud) m.dirty = true; await db.put('media', m); refresh(); cloudChanged(); } } },
    gd.connected() && { label: m.cloud ? tr("Nicht mehr in der Cloud sichern") : tr("In der Cloud sichern"), quick: tr("Cloud"), sIcon: 'cloud', onClick: async () => {
      m.cloud = !m.cloud;
      if (!m.cloud) delete m.dirty;
      await db.put('media', m);
      toast(m.cloud ? tr("Wird mit der Cloud abgeglichen") : tr("Bleibt nur auf diesem Gerät"));
      refresh();
      cloudChanged();
    } },
    { label: tr("Teilen / Sichern"), quick: tr("Teilen"), sIcon: 'share', onClick: () => offerFile(mediaBlob(m), `${m.name}.${extFor(m.type)}`, { title: tr("Aufnahme"), openable: true }) },
    { label: tr("Löschen"), sIcon: 'trash', destructive: true, onClick: async () => {
      if (!(await confirmDialog(tr("Aufnahme löschen?"), tr("„{0}“ wird endgültig gelöscht.", m.name), { ok: tr("Löschen"), destructive: true }))) return;
      if (playing?.id === m.id) stopPlayback();
      await db.del('media', m.id);
      refresh();
      cloudChanged();
    } },
  ]);
  return h('div', { class: 'audio-row' }, btn,
    h('div', { class: 'audio-text' }, h('div', { class: 'audio-name' }, m.name, m.cloud && gd.connected() ? h('span', { class: 'audio-cloud', title: tr("In der Cloud") }, icon('cloud', 'small')) : null), prog),
    // Auch beim Spielen erreichbar: Aufnahmen von dort lassen sich gleich benennen oder in die Cloud geben
    h('button', { class: 'icon-btn', 'aria-label': tr("Optionen für {0}", m.name), onClick: menu }, icon('more')));
}

// Bereich „Fotos & Aufnahmen“ für Editor und Leseansicht. Bleibt über Neuzeichnen hinweg bestehen.
// onAnalyze(images): Fotos an den KI-Assistenten geben (nur im Bearbeiten-Modus angeboten)
export function mediaSection(song, { onAnalyze } = {}) {
  const el = h('section', { class: 'media-sec' });
  let editable = true, items = [], urls = [];
  const refresh = async () => { items = await listMedia(song.id); render(); };
  function render() {
    urls.forEach((u) => URL.revokeObjectURL(u));
    urls = [];
    const images = items.filter((m) => m.kind === 'image');
    const audios = items.filter((m) => m.kind === 'audio');
    const elsewhere = gd.connected() ? remoteRecordings(song.id, new Set(items.map((m) => m.id))) : [];
    el.classList.toggle('hidden', !editable && !items.length && !elsewhere.length);
    fill(el,
      h('div', { class: 'sec-head' }, h('span', { class: 'media-title' }, tr("Fotos & Aufnahmen")), h('span', { class: 'sec-rule' })),
      images.length ? h('div', { class: 'thumbs' }, images.map((m, i) => {
        const u = URL.createObjectURL(mediaBlob(m, !!m.thumb));
        urls.push(u);
        return h('button', { class: 'thumb', 'aria-label': tr("Foto {0} vergrößern", i + 1), onClick: () => openLightbox(images, i, { editable, onChange: refresh, onAnalyze: editable ? onAnalyze : null }) }, h('img', { src: u, alt: '' }));
      })) : null,
      audios.map((m) => audioRow(m, editable, refresh)),
      // Nur ein Hinweis: der Ton liegt auf dem anderen Gerät. Dort „In der Cloud sichern“, dann kommt er hierher.
      elsewhere.map((r) => h('div', { class: 'audio-row elsewhere', title: tr("Zum Anhören auf {0} über ··· „In der Cloud sichern“ wählen.", r.device || tr("dem anderen Gerät")) },
        h('span', { class: 'play-btn off', 'aria-hidden': 'true' }, icon('mic', 'small')),
        h('div', { class: 'audio-text' }, h('div', { class: 'audio-name' }, r.name || tr("Aufnahme")),
          h('span', { class: 'audio-time' }, tr("{0} · nur auf {1}", formatTime(r.duration), r.device || tr("einem anderen Gerät")))))),
      editable ? h('div', { class: 'add-row' },
        h('button', { class: 'pill', onClick: () => addPhotoMenu(song.id, refresh) }, icon('camera', 'small'), tr("Foto")),
        h('button', { class: 'pill', onClick: () => openRecorder(song.id, refresh) }, icon('mic', 'small'), tr("Aufnahme")),
        onAnalyze && images.length > 0 && h('button', { class: 'pill accent', onClick: () => onAnalyze(images) }, icon('magic', 'small'), images.length === 1 ? tr("Foto mit KI auswerten") : tr("Fotos mit KI auswerten"))) : null,
      editable && !items.length ? note(tr("Handschriftliche Zettel, Notenblätter oder ein kurzer Riff – alles bleibt nur auf diesem Gerät."), tr("Bleibt nur auf diesem Gerät."), { tag: 'p', cls: 'hint' }) : null);
  }
  el.setEditable = (v) => { editable = v; render(); };
  el.refresh = refresh;
  const onRemote = () => render();
  window.addEventListener('plekto-remote-media', onRemote);
  el.dispose = () => { window.removeEventListener('plekto-remote-media', onRemote); stopPlayback(); urls.forEach((u) => URL.revokeObjectURL(u)); };
  refresh();
  return el;
}

// ---------- Backup-Unterstützung ----------
function toB64(buf) {
  const bytes = new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
function fromB64(str) {
  const bin = atob(str);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out.buffer;
}

export async function exportMedia(songIds = null) {
  return (await db.getAll('media')).filter((m) => !songIds || songIds.has(m.songId)).map((m) => ({ ...m, data: toB64(m.data), thumb: m.thumb ? toB64(m.thumb) : undefined }));
}

// Ein einzelnes Foto oder eine Aufnahme zum Versenden (der Sync schickt sie nacheinander)
export async function exportOneMedia(id) {
  const m = await db.get('media', id);
  return m ? { ...m, data: toB64(m.data), thumb: m.thumb ? toB64(m.thumb) : undefined } : null;
}

export function normMedia(m) {
  if (!m || typeof m !== 'object' || !['image', 'audio'].includes(m.kind)) throw new Error(tr("unbekannte Medienart"));
  if (typeof m.songId !== 'string' || typeof m.data !== 'string') throw new Error(tr("unvollständiger Datensatz"));
  let data, thumb;
  try { data = fromB64(m.data); thumb = typeof m.thumb === 'string' ? fromB64(m.thumb) : undefined; } catch { throw new Error(tr("beschädigte Datei")); }
  const out = {
    id: typeof m.id === 'string' && m.id ? m.id : 'm' + uid(), songId: m.songId, kind: m.kind,
    type: typeof m.type === 'string' ? m.type.slice(0, 60) : m.kind === 'image' ? 'image/jpeg' : 'audio/mp4',
    name: String(m.name || (m.kind === 'image' ? tr("Foto") : tr("Aufnahme"))).slice(0, 120), data,
    createdAt: typeof m.createdAt === 'string' ? m.createdAt : now(),
  };
  if (thumb) out.thumb = thumb;
  for (const k of ['width', 'height', 'duration']) if (Number.isFinite(m[k])) out[k] = m[k];
  return out;
}

export async function mediaStats() {
  const all = await db.getAll('media');
  // Songs unter „Zuletzt gelöscht“ behalten ihre Medien, bis sie endgültig gelöscht werden
  const songs = new Set([...(await db.getAll('songs')), ...(await db.getAll('trash'))].map((s) => s.id));
  const orphans = all.filter((m) => !songs.has(m.songId));
  const bytes = all.reduce((a, m) => a + (m.data?.byteLength || 0) + (m.thumb?.byteLength || 0), 0);
  return { count: all.length, bytes, orphans };
}
