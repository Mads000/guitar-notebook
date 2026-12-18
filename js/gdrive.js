// Plekto © 2026 Mads (github.com/Mads000). Alle Rechte vorbehalten, siehe LICENSE.
// Google Drive: Anmeldung und Dateien im versteckten App-Ordner („appDataFolder“).
// Kein eigener Server: Die Anmeldung läuft als Weiterleitung zu Google und zurück (funktioniert auch als
// Home-Bildschirm-App auf dem iPhone, wo Popups unzuverlässig sind). Plekto bekommt nur Zugriff auf seinen
// eigenen versteckten Ordner, nie auf andere Dateien. Der Zugangsschlüssel gilt eine Stunde und liegt nur auf diesem Gerät.

// Client-ID aus der Google Cloud Console (OAuth-Client „Webanwendung“). Leer = Cloud-Backup nicht eingerichtet.
export const CLIENT_ID = '290389641603-6dp3erl3da7648mdcd2q7rv9dhu4djs3.apps.googleusercontent.com';

const SCOPE = 'https://www.googleapis.com/auth/drive.appdata';
const API = 'https://www.googleapis.com/drive/v3';
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3';
const LS = 'plekto-cloud';

// Gerätezustand (localStorage, nie im Backup): Schlüssel, Ablauf, Konto, Verschlüsselung
export function state() { try { return JSON.parse(localStorage.getItem(LS)) || {}; } catch { return {}; } }
export function setState(patch) { const s = { ...state(), ...patch }; try { localStorage.setItem(LS, JSON.stringify(s)); } catch { /* voll */ } return s; }
export function clearState() { try { localStorage.removeItem(LS); } catch { /* ignorieren */ } }

export const configured = () => !!CLIENT_ID;
export const connected = () => !!state().on;
export const tokenValid = () => { const s = state(); return !!s.token && Date.now() < (s.exp || 0) - 60e3; };
export const redirectUri = () => location.origin + location.pathname.replace(/index\.html$/, '');

const rand = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join('');

// Zu Google weiterleiten. silent: ohne Rückfrage (klappt nur, wenn schon einmal zugestimmt wurde).
export function login({ silent = false } = {}) {
  const st = rand();
  sessionStorage.setItem('gd-state', st);
  sessionStorage.setItem('gd-return', location.hash || '');
  if (silent) sessionStorage.setItem('gd-silent', '1'); else sessionStorage.removeItem('gd-silent');
  const p = new URLSearchParams({ client_id: CLIENT_ID, redirect_uri: redirectUri(), response_type: 'token', scope: SCOPE, state: st, include_granted_scopes: 'true' });
  const s = state();
  if (silent) p.set('prompt', 'none');
  if (s.email) p.set('login_hint', s.email);
  location.assign('https://accounts.google.com/o/oauth2/v2/auth?' + p);
}

// Beim Start aufrufen, bevor der Router die Adresse liest. Rückgabe: null (keine Anmeldung), 'ok', 'silentFailed' oder 'error'.
export function handleRedirect() {
  const hash = location.hash;
  if (!/[#&](access_token|error)=/.test(hash)) return null;
  const p = new URLSearchParams(hash.slice(1));
  const expected = sessionStorage.getItem('gd-state');
  if (!expected || p.get('state') !== expected) return null;
  const back = sessionStorage.getItem('gd-return') || '';
  const silent = sessionStorage.getItem('gd-silent') === '1';
  ['gd-state', 'gd-return', 'gd-silent'].forEach((k) => sessionStorage.removeItem(k));
  history.replaceState(null, '', location.pathname + location.search + back);
  if (p.get('access_token')) {
    setState({ on: true, token: p.get('access_token'), exp: Date.now() + (Number(p.get('expires_in')) || 3600) * 1000, needsLogin: false });
    return 'ok';
  }
  if (silent) { setState({ needsLogin: true }); return 'silentFailed'; }
  return 'error';
}

class DriveError extends Error { constructor(msg, status) { super(msg); this.status = status; } }
export const isAuthError = (e) => e?.status === 401 || e?.status === 403;

async function call(url, opts = {}) {
  if (!tokenValid()) throw new DriveError('token', 401);
  const res = await fetch(url, { ...opts, headers: { Authorization: 'Bearer ' + state().token, ...(opts.headers || {}) } });
  if (res.status === 401) setState({ token: null, exp: 0 });
  if (!res.ok) throw new DriveError(`Google Drive: ${res.status} ${(await res.text().catch(() => '')).slice(0, 200)}`, res.status);
  return res;
}

export async function listFiles() {
  const out = [];
  let token = '';
  // Mit Aufnahmen in der Cloud können es mehr als 100 Dateien werden – darum seitenweise
  for (let i = 0; i < 20; i++) {
    const q = new URLSearchParams({ spaces: 'appDataFolder', fields: 'nextPageToken,files(id,name,version,modifiedTime,size)', pageSize: '1000', orderBy: 'modifiedTime desc' });
    if (token) q.set('pageToken', token);
    const r = await (await call(`${API}/files?${q}`)).json();
    out.push(...(r.files || []));
    token = r.nextPageToken;
    if (!token) break;
  }
  return out;
}
export const fileMeta = async (id) => (await call(`${API}/files/${id}?fields=id,name,version,modifiedTime,size`)).json();
export const download = async (id) => (await call(`${API}/files/${id}?alt=media`)).text();
export const removeFile = (id) => call(`${API}/files/${id}`, { method: 'DELETE' });

export async function upload(name, text, id = null) {
  if (id) return (await call(`${UPLOAD}/files/${id}?uploadType=media&fields=id,name,version,modifiedTime,size`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: text })).json();
  const b = 'plekto' + rand();
  const body = `--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({ name, parents: ['appDataFolder'] })}\r\n--${b}\r\nContent-Type: application/json\r\n\r\n${text}\r\n--${b}--`;
  return (await call(`${UPLOAD}/files?uploadType=multipart&fields=id,name,version,modifiedTime,size`, { method: 'POST', headers: { 'Content-Type': `multipart/related; boundary=${b}` }, body })).json();
}

// Große Dateien (Aufnahmen) in zwei Schritten hochladen – „multipart“ erlaubt nur 5 MB
export async function uploadBig(name, text, id = null) {
  const meta = id ? {} : { name, parents: ['appDataFolder'] };
  const start = await call(`${UPLOAD}/files${id ? '/' + id : ''}?uploadType=resumable&fields=id,name,version,modifiedTime,size`, {
    method: id ? 'PATCH' : 'POST', headers: { 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': 'application/json' }, body: JSON.stringify(meta),
  });
  const loc = start.headers.get('Location');
  if (!loc) throw new DriveError('Google Drive: keine Upload-Adresse', 500);
  return (await call(loc, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: text })).json();
}

// Konto-Adresse für die Anzeige und als Hinweis beim stillen Neu-Anmelden (klappt nicht immer – dann eben ohne)
export async function fetchEmail() {
  try { const r = await (await call(`${API}/about?fields=user(emailAddress)`)).json(); return r.user?.emailAddress || ''; } catch { return ''; }
}

// ---------- Optionale Verschlüsselung mit Passwort (AES-GCM, Schlüssel aus PBKDF2) ----------
const b64 = (buf) => { let s = ''; const a = new Uint8Array(buf); for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode(...a.subarray(i, i + 0x8000)); return btoa(s); };
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

export async function deriveKey(password, saltB64 = null) {
  const salt = saltB64 ? unb64(saltB64) : crypto.getRandomValues(new Uint8Array(16));
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: 250000, hash: 'SHA-256' }, base, 256);
  return { salt: b64(salt), key: b64(bits) };
}
const aesKey = (k) => crypto.subtle.importKey('raw', unb64(k.key), 'AES-GCM', false, ['encrypt', 'decrypt']);

export async function encrypt(text, k) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await aesKey(k), new TextEncoder().encode(text));
  return JSON.stringify({ app: 'plekto', kind: 'cloud-encrypted', v: 1, salt: k.salt, iv: b64(iv), data: b64(data) });
}
export const isEncrypted = (obj) => obj?.kind === 'cloud-encrypted';
export async function decrypt(env, k) {
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(env.iv) }, await aesKey(k), unb64(env.data));
  return new TextDecoder().decode(plain);
}
