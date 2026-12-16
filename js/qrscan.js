// Plekto © 2026 Mads (github.com/Mads000). Alle Rechte vorbehalten, siehe LICENSE.
// QR-Code mit der Kamera lesen (z. B. Sync-Code vom anderen Gerät).
// Die Kamera läuft nur, solange das Fenster offen ist; Bilder verlassen das Gerät nicht.
// Erkennung: jsQR (vendor/jsQR.js, Apache-2.0), weil Safari auf dem iPhone keinen eingebauten QR-Leser (BarcodeDetector) hat.
import { tr } from './i18n.js';
import { h, sheet, toast } from './ui.js';

function loadJsQR() {
  if (window.jsQR) return Promise.resolve(window.jsQR);
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'vendor/jsQR.js';
    s.onload = () => (window.jsQR ? resolve(window.jsQR) : reject(new Error(tr("QR-Leser fehlt."))));
    s.onerror = () => reject(new Error(tr("QR-Leser konnte nicht geladen werden.")));
    document.head.append(s);
  });
}

// accept(text) gibt den gewünschten Wert zurück (oder null, dann wird weitergesucht). Ergebnis: Wert oder null (abgebrochen).
export function scanQr({ title = tr("QR-Code scannen"), hint = '', accept = (t) => t } = {}) {
  return new Promise((resolve) => {
    let stream = null, timer = 0, done = false;
    const video = h('video', { class: 'qr-video', playsinline: '', muted: '', autoplay: '' });
    video.setAttribute('playsinline', ''); // iPhone: nicht im Vollbild öffnen
    const msg = h('p', { class: 'qr-scan-hint' }, hint || tr("Halte die Kamera auf den QR-Code."));
    const body = h('div', { class: 'qr-scan' }, h('div', { class: 'qr-frame' }, video, h('div', { class: 'qr-aim' })), msg);
    const stop = () => { clearInterval(timer); stream?.getTracks().forEach((t) => t.stop()); stream = null; };
    const finish = (val) => { if (done) return; done = true; stop(); s.close(); resolve(val); };
    const s = sheet({ title, body, left: { label: tr("Abbrechen"), onClick: () => finish(null) }, onClose: () => { stop(); if (!done) { done = true; resolve(null); } } });
    (async () => {
      try {
        const jsQR = await loadJsQR();
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
        if (done) { stop(); return; }
        video.srcObject = stream;
        await video.play().catch(() => {});
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        timer = setInterval(() => {
          if (!video.videoWidth) return;
          // verkleinert auslesen: schneller, reicht für einen QR-Code auf einem Bildschirm
          const scale = Math.min(1, 640 / video.videoWidth);
          canvas.width = Math.round(video.videoWidth * scale);
          canvas.height = Math.round(video.videoHeight * scale);
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const hit = jsQR(img.data, img.width, img.height, { inversionAttempts: 'dontInvert' });
          if (!hit?.data) return;
          const val = accept(hit.data);
          if (val != null) { navigator.vibrate?.(30); finish(val); } else msg.textContent = tr("Das ist kein Plekto-Code.");
        }, 200);
      } catch (e) {
        console.warn(e);
        msg.textContent = e?.name === 'NotAllowedError'
          ? tr("Kein Zugriff auf die Kamera. Erlaube ihn in den Einstellungen des Browsers bzw. der App – oder gib den Code von Hand ein.")
          : tr("Die Kamera lässt sich hier nicht öffnen. Gib den Code von Hand ein.");
        toast(tr("Kamera nicht verfügbar"));
      }
    })();
  });
}
