// Plekto © 2026 Mads (github.com/Mads000). Alle Rechte vorbehalten, siehe LICENSE.
// Neuer Song / In Song einfügen – Oberfläche. Die Erkennung steht in importparse.js.
import { tr, lang } from './i18n.js';
import * as db from './storage.js';
import { h, fill, sheet, toggle, toast, icon, formRow, segmented, confirmDialog, note, sx } from './ui.js';
import { newSong, newSection, newBlock, newChordItem, uid, now, TUNINGS, UKE_TUNINGS, INSTRUMENTS, touch, tuningLabel, instrumentOf, stringsOf } from './songs.js';
import { newTab, newMeasure, isEmptyTab, tabView, MAX_FRET } from './tabs.js';
import { isChordName, saveUserChord, diagramSVG, findChord } from './chords.js';
import { aiUnavailable, generateJSON, generatePrompt, analyzePrompt, mediaPrompt, imagePart, youtubePart, youtubeUrl, SONG_SCHEMA } from './ai.js';
import { externalPrompt } from './extprompt.js';
import { addImages, fileToAiImage, mediaToAiImage, mediaBlob, listMedia } from './media.js';
export * from './importparse.js';
import { label, parseText, fromAi, isPdf, IMPORT_ACCEPT, readImportFile, fileB64, lyricsPref, setLyricsPref, importFiles, saveShapes, buildSections, EXAMPLE } from './importparse.js';

// ---------- Oberfläche ----------
// mode: 'text' (Text erkennen, lokal), 'ai' (aus Beschreibung erzeugen) oder 'media' (Fotos / YouTube-Link mit KI)
// photos: bereits gespeicherte Fotos eines Songs, die im Modus 'media' vorausgewählt sind
export function openImporter({ intoSong = null, onDone, mode = 'text', photos = [] } = {}) {
  let parsed = null, aiResult = null, titleTouched = false, timer = 0, busy = false;
  let inst = intoSong ? instrumentOf(intoSong) : null, instTouched = !!intoSong;
  let kind = 'auto';
  // Standard: nur Akkord-Sheet (Akkordfolgen je Abschnitt), Liedtext auf Wunsch – die Wahl wird gemerkt
  const opts = { lyrics: lyricsPref(), inline: true };

  const ta = h('textarea', {
    class: 'field import-text', rows: 10, spellcheck: 'false', autocapitalize: 'off', autocomplete: 'off',
    placeholder: tr("Notizen, Akkordblatt, ChordPro oder Tabs hier einfügen …\n\n[Verse]\nG D Em C x2\n\nCapo 2 · Strumming: D DU UDU"),
  });
  const idea = h('textarea', {
    class: 'field idea-text', rows: 3, autocomplete: 'off',
    placeholder: tr("Was brauchst du? z. B. „Ruhiges Picking in Am“"),
  });
  const titleIn = h('input', { type: 'text', placeholder: tr("Titel"), 'aria-label': tr("Titel") });
  const artistIn = h('input', { type: 'text', placeholder: tr("Optional"), 'aria-label': tr("Künstler") });
  titleIn.addEventListener('input', () => { titleTouched = true; });
  artistIn.addEventListener('input', () => { titleTouched = true; });
  const preview = h('div', { class: 'import-preview' });
  const aiState = h('div', { class: 'ai-state' });
  // Dateien: ChordPro, OnSong, Text (lokal erkannt); PDF liest die KI. Mehrere Dateien → je ein Song.
  const fileIn = h('input', { type: 'file', accept: IMPORT_ACCEPT, multiple: !intoSong, class: 'hidden' });
  fileIn.addEventListener('change', async () => {
    const files = [...fileIn.files];
    fileIn.value = '';
    if (!files.length) return;
    const pdfs = files.filter(isPdf), texts = files.filter((f) => !isPdf(f));
    if (pdfs.length) { shots.push(...pdfs.map((file) => ({ file }))); drawShots(); }
    if (texts.length > 1) {
      if (!(await confirmDialog(tr("{0} Songs importieren?", texts.length), tr("Jede Datei wird ein eigener Song:\n{0}{1}", texts.slice(0, 12).map((f) => '• ' + f.name).join('\n'), texts.length > 12 ? '\n…' : ''), { ok: tr("Importieren") }))) return;
      const made = await importFiles(texts, curInst());
      s.close();
      toast(`${made.length} ${made.length === 1 ? tr("Song") : tr("Songs")} importiert`);
      if (location.hash === '#/' || !location.hash) window.dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = '#/';
      return;
    }
    if (texts.length === 1) { setText(await readImportFile(texts[0])); if (!titleIn.value) titleIn.value = texts[0].name.replace(/\.[^.]+$/, ''); }
    else if (pdfs.length) { setMode('media'); toast(pdfs.length === 1 ? sx(tr("PDF hinzugefügt – „Mit KI auswerten“ liest es aus."), tr("PDF hinzugefügt")) : sx(tr("{0} PDFs hinzugefügt – „Mit KI auswerten“ liest sie aus.", pdfs.length), tr("{0} PDFs hinzugefügt", pdfs.length)), 3500); }
  });

  const curInst = () => inst || parsed?.instrument || 'guitar';
  const instSeg = segmented(Object.entries(INSTRUMENTS).map(([value, i]) => ({ value, label: i.label })), curInst(), (v) => { inst = v; instTouched = true; update(); });

  let prevBox = null;
  function update() {
    if (mode !== 'text') parsed = aiResult || { title: '', artist: '', capo: 0, tuning: '', bpm: null, timeSig: '', notes: [], sections: [], instrument: null };
    else parsed = aiResult || parseText(ta.value);
    if (!instTouched && !inst) instSeg.set(curInst());
    if (!titleTouched) { titleIn.value = parsed.title; artistIn.value = parsed.artist; }
    const it = curInst();
    const meta = [it === 'ukulele' ? tr("Ukulele") : '', parsed.capo ? tr("Capo {0}", parsed.capo) : '', parsed.tuning ? tuningLabel(parsed.tuning, it) : '', parsed.bpm ? `${parsed.bpm} BPM` : '', parsed.timeSig].filter(Boolean);
    const { sections, tabs } = buildSections(parsed, 'preview', opts);
    const tabsById = new Map(tabs.map((t) => [t.id, t]));
    syncAiState();
    // Vorschau erst zeigen, wenn es etwas zu sehen gibt (aufgeräumt)
    if (prevBox) prevBox.hidden = (mode === 'text' && !ta.value.trim()) || (mode !== 'text' && !aiResult);
    if (mode === 'text' && !ta.value.trim()) { fill(preview, h('p', { class: 'hint' }, sx(tr("Die Vorschau erscheint, sobald du Text einfügst."), tr("Vorschau nach dem Einfügen.")))); return; }
    if (mode !== 'text' && !aiResult) { fill(preview, h('p', { class: 'hint' }, sx(tr("Das Ergebnis erscheint hier, bevor etwas gespeichert wird."), tr("Ergebnis erscheint hier.")))); return; }
    fill(preview,
      parsed.ai && h('div', { class: 'ai-badge' }, icon('magic', 'small'), tr("Ergebnis des KI-Assistenten – bitte prüfen")),
      meta.length > 0 && h('div', { class: 'meta-row' }, meta.map((p) => h('span', { class: 'meta-chip' }, p))),
      parsed.notes.length > 0 && h('p', { class: 'hint' }, tr("Notizen: {0}", parsed.notes.join(' · '))),
      parsed.shapes?.length > 0 && h('div', { class: 'ip-sec' }, h('div', { class: 'ip-name' }, tr("Eigene Griffe für diesen Song")),
        h('div', { class: 'ip-shapes' }, parsed.shapes.map((c) => h('div', { class: 'chord-card mini', html: diagramSVG(c) })))),
      sections.length ? sections.map((sec) => {
        const ch = sec.blocks.find((b) => b.type === 'chords');
        const tx = sec.blocks.filter((b) => b.type === 'notes');
        const lines = tx.reduce((a, b) => a + b.text.split('\n').filter(Boolean).length, 0);
        return h('div', { class: 'ip-sec' },
          h('div', { class: 'ip-name' }, sec.name),
          ch && h('div', { class: 'ip-chords' }, ch.items.map((i) => i.name).join(' → ') + (ch.repeat > 1 ? `  ×${ch.repeat}` : '')),
          ch && ch.items.some((i) => i.note || i.rep > 1) && h('div', { class: 'ip-info' }, ch.items.filter((i) => i.note || i.rep > 1).map((i) => `${i.name}: ${[i.note, i.rep > 1 && '×' + i.rep].filter(Boolean).join(' ')}`).join(' · ')),
          ch?.play && h('div', { class: 'ip-info' }, tr("Anschlag: {0}", ch.play)),
          sec.blocks.filter((b) => b.type === 'tab').map((b) => {
            const t = tabsById.get(b.tabId);
            return t && !isEmptyTab(t) && h('div', { class: 'ip-tab' }, tabView(t, { tuning: parsed.tuning, colW: 17, rowH: 12, top: 20, fs: 10, legend: false }));
          }),
          lines > 0 && h('div', { class: 'ip-info' }, lines === 1 ? tr("1 Textzeile") : tr("{0} Textzeilen", lines)));
      }) : h('p', { class: 'hint' }, mode !== 'text' ? sx(tr("Die KI hat nichts Verwertbares geliefert. Formuliere die Beschreibung genauer oder gib einen Hinweis."), tr("Nichts Verwertbares. Genauer beschreiben.")) : sx(tr("Keine Abschnitte oder Akkorde erkannt – der Text wird als Notiz übernommen."), tr("Nichts erkannt – wird als Notiz übernommen."))));
  }
  ta.addEventListener('input', () => { aiResult = null; clearTimeout(timer); timer = setTimeout(update, 200); });

  // ---------- KI ----------
  const instName = () => INSTRUMENTS[curInst()]?.label || tr("Gitarre");
  const copyLabel = h('span'); // Beschriftung „Prompt für … kopieren“, folgt dem Instrument
  const copyVideoLabel = h('span');
  const aiBtn = h('button', { class: 'btn block accent-btn', onClick: () => runAi('analyze') }, icon('magic', 'small'), tr("Mit KI strukturieren"));
  // Warum ein KI-Knopf gerade nicht geht (statt eines kommentarlos ausgegrauten Knopfs)
  const aiWhy = h('p', { class: 'hint btn-why' }), genWhy = h('p', { class: 'hint btn-why' }), mediaWhy = h('p', { class: 'hint btn-why' });
  const genBtn = h('button', { class: 'btn primary block', onClick: () => runAi('generate') }, icon('magic', 'small'), tr("Mit KI erzeugen"));
  const mediaBtn = h('button', { class: 'btn primary block', onClick: () => runAi('media') }, icon('magic', 'small'), tr("Mit KI auswerten"));

  // ---------- Fotos und YouTube-Link ----------
  // Einträge: { file } (neu aufgenommen/gewählt) oder { media } (bereits im Song gespeichert)
  const shots = photos.filter((m) => m.kind === 'image').map((m) => ({ media: m }));
  let keepPhotos = true, thumbUrls = [];
  const shotRow = h('div', { class: 'thumbs ai-thumbs' });
  const keepRow = h('div');
  const ytIn = h('input', { type: 'url', class: 'field', placeholder: tr("YouTube-Link (optional), z. B. https://youtu.be/…"), autocapitalize: 'off', autocomplete: 'off', spellcheck: 'false', inputmode: 'url' });
  const ytInfo = h('p', { class: 'hint yt-info' });
  const mediaHint = h('textarea', { class: 'field idea-text', rows: 2, placeholder: tr("Hinweis (optional), z. B. „nur das Intro-Riff“ oder „ab 2:30 wird der Refrain erklärt“") });
  const pickIn = (camera) => {
    const input = h('input', { type: 'file', accept: camera ? 'image/*' : 'image/*,application/pdf,.pdf', class: 'hidden', multiple: !camera, capture: camera ? 'environment' : null });
    input.addEventListener('change', () => { shots.push(...[...input.files].map((file) => ({ file }))); input.remove(); drawShots(); });
    document.body.append(input);
    input.click();
  };
  function drawShots() {
    thumbUrls.forEach((u) => u && URL.revokeObjectURL(u));
    thumbUrls = shots.map((x) => (x.file && isPdf(x.file) ? '' : URL.createObjectURL(x.file || mediaBlob(x.media, !!x.media.thumb))));
    fill(shotRow, shots.map((x, k) => h('div', { class: 'thumb' + (thumbUrls[k] ? '' : ' pdf') },
      thumbUrls[k] ? h('img', { src: thumbUrls[k], alt: '' }) : h('div', { class: 'thumb-pdf' }, icon('doc'), h('span', null, x.file.name)),
      h('button', { class: 'thumb-del', 'aria-label': tr("Foto entfernen"), onClick: () => { shots.splice(k, 1); drawShots(); } }, icon('close', 'small')))));
    const fresh = shots.filter((x) => x.file && !isPdf(x.file)).length;
    fill(keepRow, fresh > 0 && h('div', { class: 'form-group', style: 'margin-top:10px' },
      formRow(fresh === 1 ? tr("Foto im Song speichern") : tr("Fotos im Song speichern"), toggle(keepPhotos, (v) => { keepPhotos = v; }), tr("unter „Fotos & Aufnahmen“"))));
    syncAiState();
  }
  function checkYt() {
    const v = ytIn.value.trim();
    ytInfo.textContent = !v ? '' : youtubeUrl(v) ? tr("YouTube-Video erkannt. Auch lange Videos gehen – sie brauchen aber viel vom kostenlosen Kontingent und einige Minuten.") : tr("Kein YouTube-Link erkannt. Andere Webseiten kann die KI hier nicht öffnen – kopiere deren Text unter „Text“.");
    ytInfo.classList.toggle('error-text', !!v && !youtubeUrl(v));
    syncAiState();
  }
  ytIn.addEventListener('input', checkYt);

  function syncAiState() {
    copyLabel.textContent = tr("Prompt für {0} kopieren", instName());
    copyVideoLabel.textContent = tr("Video-Prompt für {0} kopieren", instName());
    const why = aiUnavailable();
    aiBtn.disabled = busy || !!why || !ta.value.trim();
    genBtn.disabled = busy || !!why;
    mediaBtn.disabled = busy || !!why || (!shots.length && !youtubeUrl(ytIn.value));
    aiWhy.textContent = why ? tr("Nicht verfügbar: {0}", why) : !ta.value.trim() ? tr("Zuerst oben Text einfügen.") : '';
    genWhy.textContent = why ? tr("Nicht verfügbar: {0}", why) : '';
    mediaWhy.textContent = why ? tr("Nicht verfügbar: {0}", why) : !shots.length && !youtubeUrl(ytIn.value) ? tr("Zuerst ein Foto, PDF oder einen YouTube-Link hinzufügen.") : '';
    if (busy) fill(aiState, h('div', { class: 'ai-busy' }, h('span', { class: 'spinner' }), mode === 'media' && youtubeUrl(ytIn.value) ? tr("KI sieht sich das Video an … Bei langen Videos kann das 10 Minuten und mehr dauern – Plekto dabei bitte geöffnet lassen.") : tr("KI arbeitet … (kann bis zu einer Minute dauern)")));
    else if (why) fill(aiState);
    else if (mode === 'text' && aiResult) fill(aiState, h('p', { class: 'hint' }, tr("Vorschau zeigt das KI-Ergebnis. "), h('button', { class: 'link-btn', onClick: () => { aiResult = null; update(); } }, tr("Zur lokalen Erkennung zurück"))));
    else fill(aiState);
  }

  async function runAi(task) {
    const why = aiUnavailable();
    if (why) { toast(why, 3500); return; }
    const video = task === 'media' ? youtubeUrl(ytIn.value) : null;
    const text = task === 'analyze' ? ta.value.trim() : task === 'generate' ? idea.value.trim() : 'media';
    if (!text) { toast(task === 'analyze' ? sx(tr("Bitte zuerst Text einfügen."), tr("Erst Text einfügen.")) : sx(tr("Bitte beschreibe kurz, was du brauchst."), tr("Kurz beschreiben, was du brauchst."))); return; }
    if (task === 'media' && !shots.length && !video) { toast(ytIn.value.trim() ? sx(tr("Bitte einen gültigen YouTube-Link eingeben."), tr("Ungültiger YouTube-Link.")) : sx(tr("Bitte ein Foto wählen oder einen YouTube-Link eingeben."), tr("Foto oder YouTube-Link fehlt."))); return; }
    busy = true;
    syncAiState();
    try {
      const it = curInst();
      let req, media = [];
      if (task === 'media') {
        for (const x of shots.slice(0, 10)) {
          if (x.file && isPdf(x.file)) {
            if (x.file.size > 15e6) { toast(tr("„{0}“ ist zu groß (max. 15 MB).", x.file.name), 3500); continue; }
            media.push(imagePart(await fileB64(x.file), 'application/pdf'));
          } else media.push(imagePart(x.file ? await fileToAiImage(x.file) : mediaToAiImage(x.media)));
        }
        if (video) media.push(youtubePart(video));
        req = mediaPrompt({ inst: it, photos: Math.min(shots.length, 10), video, hint: mediaHint.value.trim() });
      } else req = task === 'analyze' ? analyzePrompt({ text, inst: it, lyrics: opts.lyrics }) : generatePrompt({ description: text, inst: it, kind });
      const res = await generateJSON({ ...req, schema: SONG_SCHEMA, temperature: task === 'generate' ? 0.8 : 0.2, media });
      aiResult = fromAi(res, it);
      if (video) aiResult.notes.push(tr("Quelle: {0}", video));
      if (task === 'analyze' && parsed && !aiResult.title) { aiResult.title = parsed.title; aiResult.artist = aiResult.artist || parsed.artist; }
      if (task === 'analyze' && parsed?.tuning) aiResult.tuning = parsed.tuning;
      if (!titleTouched && task === 'generate' && !aiResult.title) aiResult.title = text.slice(0, 60);
      if (!aiResult.sections.length) toast(tr("Die KI hat keine Abschnitte geliefert."));
    } catch (e) {
      console.warn(e);
      toast(String(e.message || e), 4500);
    } finally {
      busy = false;
      update();
    }
  }

  // ---------- Übernehmen ----------
  async function create() {
    update();
    if (mode === 'text' && !ta.value.trim()) { toast(sx(tr("Bitte zuerst Text einfügen."), tr("Erst Text einfügen."))); return; }
    if (mode !== 'text' && !aiResult?.sections.length) { toast(mode === 'media' ? sx(tr("Bitte zuerst „Mit KI auswerten“ antippen."), tr("Erst „Mit KI auswerten“.")) : sx(tr("Bitte zuerst etwas mit der KI erzeugen."), tr("Erst mit der KI erzeugen."))); return; }
    // Neu aufgenommene Fotos auf Wunsch beim Song ablegen
    const keep = mode === 'media' && keepPhotos ? shots.filter((x) => x.file && !isPdf(x.file)).map((x) => x.file) : [];
    if (!parsed.sections.length) {
      parsed.sections.push({ name: tr("Notizen"), segs: [], strums: [], tabs: [], lyrics: [...parsed.notes.splice(0)], plain: [], repeatOf: null });
      parsed.sections[0].plain = parsed.sections[0].lyrics;
    }
    const it = curInst();
    if (intoSong) {
      const { sections, tabs } = buildSections(parsed, intoSong.id, opts);
      await saveShapes(parsed.shapes, intoSong.id, sections);
      intoSong.sections.push(...sections);
      if (!intoSong.capo && parsed.capo) intoSong.capo = parsed.capo;
      if (!intoSong.tuning && parsed.tuning && parsed.tuning.split(' ').length === stringsOf(it)) intoSong.tuning = parsed.tuning;
      if (!intoSong.bpm && parsed.bpm) intoSong.bpm = parsed.bpm;
      if (!intoSong.timeSig && parsed.timeSig) intoSong.timeSig = parsed.timeSig;
      if (!intoSong.artist && parsed.artist) intoSong.artist = parsed.artist;
      if (parsed.notes.length && mode !== 'text') intoSong.notes = [intoSong.notes, ...parsed.notes].filter(Boolean).join('\n');
      await db.putMany(tabs.map((t) => ['tabs', t]));
      touch(intoSong);
      await db.flush();
      if (keep.length) await addImages(intoSong.id, keep);
      s.close();
      toast(tr("{0} {1} hinzugefügt", sections.length, sections.length === 1 ? tr("Abschnitt") : tr("Abschnitte")));
      onDone(intoSong);
      return;
    }
    const song = newSong(titleIn.value.trim() || (mode === 'ai' ? tr('KI-Idee') : mode === 'media' ? tr("Aus Foto/Video") : tr("Importierter Song")), it);
    const tuning = parsed.tuning && parsed.tuning.split(' ').length === stringsOf(it) ? parsed.tuning : '';
    Object.assign(song, { artist: artistIn.value.trim(), capo: parsed.capo, tuning, bpm: parsed.bpm, timeSig: parsed.timeSig, notes: parsed.notes.join('\n') });
    const { sections, tabs } = buildSections(parsed, song.id, opts);
    await saveShapes(parsed.shapes, song.id, sections);
    song.sections = sections;
    await db.putMany([['songs', song], ...tabs.map((t) => ['tabs', t])]);
    if (keep.length) await addImages(song.id, keep);
    db.setSetting('lastInstrument', it);
    s.close();
    toast(tr("Song erstellt"));
    onDone(song);
  }

  // ---------- Aufbau ----------
  // Aufgeräumt: oben die Art (Text / Foto & Video / KI-Idee), darunter nur, was dafür nötig ist, dann Vorschau und Song.
  const KINDS = [['chords', tr("Akkorde"), tr("Folge mit Anschlag"), 'music'], ['tab', tr("Riff / Tab"), tr("spielbar, 2–8 Takte"), 'strings'],
    ['song', tr("Ganzer Song"), tr("Intro, Verse, Chorus …"), 'list'], ['strum', tr("Anschlag"), tr("Muster zum Üben"), 'wave']];
  const kindRow = h('div', { class: 'kind-grid' });
  const drawKinds = () => kindRow.replaceChildren(...KINDS.map(([v, l, sub, ic]) => h('button', {
    class: 'kind-card' + (v === kind ? ' on' : ''), 'aria-pressed': String(v === kind),
    onClick: () => { kind = kind === v ? 'auto' : v; drawKinds(); },
  }, icon(ic, 'small'), h('span', { class: 'kind-t' }, l), h('span', { class: 'kind-s' }, sub))));
  drawKinds();
  const IDEAS = [tr("Lagerfeuer-Akkorde in G"), tr("Trauriges Picking in Am"), tr("Blues-Riff in E"), tr("Pop-Song mit vier Akkorden"), tr("Reggae-Anschlag")];
  const ideaChips = h('div', { class: 'pills idea-chips' }, IDEAS.map((t) => h('button', { class: 'pill', onClick: () => { idea.value = t; idea.focus(); } }, t)));

  const setText = (t) => { ta.value = t; aiResult = null; titleTouched = false; update(); };
  const canPaste = !!navigator.clipboard?.readText;
  const instSlot = { text: h('div'), ai: h('div'), media: h('div') };
  const instRow = null; // Instrument steht jetzt immer in der Song-Karte oben
  const textPane = h('div', null,
    note(tr("Akkordblatt, Apple Notizen, Ultimate Guitar, ChordPro oder OnSong – erkannt wird ohne Internet."), tr("Text einfügen oder Datei öffnen."), { tag: 'p', cls: 'pane-intro' }),
    ta,
    h('div', { class: 'btn-row tool-row' },
      canPaste && h('button', { class: 'btn small', onClick: async () => {
        try { const t = await navigator.clipboard.readText(); if (t.trim()) setText(t); else toast(tr("Die Zwischenablage ist leer.")); } catch { toast(sx(tr("Einfügen nicht erlaubt – lange ins Textfeld tippen und „Einfügen“ wählen."), tr("Einfügen nicht erlaubt.")), 3500); }
      } }, icon('paste', 'small'), tr("Einfügen")),
      h('button', { class: 'btn small', onClick: () => fileIn.click() }, icon('doc', 'small'), intoSong ? tr("Datei") : tr("Dateien")),
      h('button', { class: 'btn small', onClick: () => setText(EXAMPLE) }, tr("Beispiel")),
      h('button', { class: 'btn small', onClick: () => setText('') }, tr("Leeren"))),
    fileIn,
    h('details', { class: 'ai-more' },
      h('summary', null, icon('magic', 'small'), tr("Erkennung nicht gut? Mit KI ordnen")),
      note(tr("Google Gemini ordnet den Text in Abschnitte, Akkorde, Anschlag und Tabs."), tr("Die KI ordnet den Text."), { tag: 'p', cls: 'hint' }),
      aiBtn, aiWhy));
  const aiPane = h('div', null,
    h('div', { class: 'form-label' }, tr("Was soll entstehen?")),
    kindRow,
    h('div', { class: 'form-label', style: 'margin-top:14px' }, tr("Beschreibung")),
    idea,
    ideaChips,
    h('div', { style: 'margin-top:14px' }, genBtn, genWhy));
  // Ohne eigenen Schlüssel: Prompt kopieren, Foto bei einer anderen KI auswerten lassen, Antwort hier als Text einlesen.
  // Der Prompt gilt nur für das oben gewählte Instrument (beim Import in einen Song: dessen Instrument).
  // source: 'image' (Foto/PDF) oder 'video' (YouTube-Link oder Videodatei)
  const copyPrompt = async (source = 'image') => {
    const text = externalPrompt(curInst(), source);
    const done = source === 'video' ? tr("Video-Prompt für {0} kopiert", instName()) : tr("Prompt für {0} kopiert", instName());
    try { await navigator.clipboard.writeText(text); toast(done); return; } catch { /* Ersatzweg unten */ }
    const tmp = h('textarea', { class: 'hidden', readonly: true });
    tmp.value = text;
    document.body.append(tmp);
    tmp.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { /* nicht möglich */ }
    tmp.remove();
    toast(ok ? done : tr("Kopieren ist hier nicht möglich."));
  };
  const pasteAnswer = async () => {
    setMode('text');
    try { const t = await navigator.clipboard.readText(); if (t.trim()) { setText(t.replace(/^\s*```[^\n]*\n|\n```\s*$/g, '')); return; } } catch { /* selbst einfügen */ }
    ta.focus();
    toast(sx(tr("Antwort ins Textfeld einfügen (lange tippen → „Einfügen“)."), tr("Antwort ins Textfeld einfügen.")), 3500);
  };
  const extBox = h('details', { class: 'ai-more', style: 'margin-top:18px' },
    h('summary', null, icon('copy', 'small'), tr("Ohne Schlüssel: mit ChatGPT, Gemini oder Claude")),
    h('p', { class: 'hint' }, tr("1. Oben Gitarre oder Ukulele wählen und den Prompt kopieren.")),
    h('p', { class: 'hint' }, tr("2. In ChatGPT, Gemini oder Claude das Foto hochladen (beim Video: Link oder Datei) und den Prompt dazu einfügen.")),
    h('p', { class: 'hint', style: 'margin-bottom:10px' }, tr("3. Die Antwort kopieren und hier einfügen – Plekto liest sie ohne Internet ein.")),
    h('button', { class: 'btn block', onClick: () => copyPrompt('image') }, icon('copy', 'small'), copyLabel),
    h('button', { class: 'btn block', style: 'margin-top:8px', onClick: () => copyPrompt('video') }, icon('copy', 'small'), copyVideoLabel),
    h('p', { class: 'hint', style: 'margin-top:6px' }, tr("Video-Prompt: am besten mit Gemini – dort den YouTube-Link oder das Video dazugeben. ChatGPT und Claude können Videos meist nicht ansehen.")),
    h('button', { class: 'btn block', style: 'margin-top:8px', onClick: pasteAnswer }, icon('paste', 'small'), tr("Antwort einfügen")));
  extBox.open = !!aiUnavailable();
  const songPhotos = intoSong ? h('div') : null;
  const mediaPane = h('div', null,
    note(tr("Die KI liest Fotos, PDFs (Akkordblätter, Notizen, Tabs) oder ein YouTube-Tutorial aus."), tr("Die KI liest deine Datei."), { tag: 'p', cls: 'pane-intro' }),
    h('div', { class: 'form-label' }, tr("Fotos oder PDF")),
    h('div', { class: 'btn-row' },
      h('button', { class: 'btn small', onClick: () => pickIn(true) }, icon('camera', 'small'), tr("Aufnehmen")),
      h('button', { class: 'btn small', onClick: () => pickIn(false) }, icon('photo', 'small'), tr("Auswählen")),
      songPhotos),
    shotRow,
    keepRow,
    h('div', { class: 'form-label', style: 'margin-top:14px' }, tr("Oder YouTube-Link")),
    ytIn,
    ytInfo,
    h('details', { class: 'ai-more', style: 'margin-top:10px' },
      h('summary', null, tr("Hinweis an die KI (optional)")),
      mediaHint),
    h('div', { style: 'margin-top:14px' }, mediaBtn, mediaWhy),
    extBox);
  if (songPhotos) listMedia(intoSong.id).then((all) => {
    const imgs = all.filter((m) => m.kind === 'image');
    if (imgs.length) fill(songPhotos, h('button', { class: 'btn small', onClick: () => { imgs.forEach((m) => { if (!shots.some((x) => x.media?.id === m.id)) shots.push({ media: m }); }); drawShots(); } }, tr("Fotos aus diesem Song ({0})", imgs.length)));
  });
  const PANES = { text: textPane, ai: aiPane, media: mediaPane };
  const panes = h('div');
  // Instrument: bei KI vor dem Erzeugen wählen, beim Text steht es beim Song
  const placeInst = () => { if (instRow) (mode === 'text' ? instSlot.text : instSlot[mode]).append(instRow); };
  function setMode(v) {
    mode = v; aiResult = null; titleTouched = false; panes.replaceChildren(PANES[v]); modeSeg.set(v); placeInst(); update();
    optsBox.hidden = v === 'ai';
    if (v === 'ai') idea.focus();
  }
  const modeSeg = segmented([{ value: 'text', label: tr("Text & Datei") }, { value: 'media', label: tr("Foto & Video") }, { value: 'ai', label: tr('KI-Idee') }], mode, (v) => setMode(v));
  panes.append(PANES[mode] || textPane);
  placeInst();
  drawShots();

  const optsBox = h('details', { class: 'ai-more import-opts' },
    h('summary', null, tr("Optionen")),
    h('div', { class: 'form-group' },
      formRow(tr("Liedtext übernehmen"), toggle(opts.lyrics, (v) => { opts.lyrics = v; setLyricsPref(v); update(); }), tr("sonst nur die Akkordfolgen")),
      formRow(tr("Akkorde im Text"), toggle(true, (v) => { opts.inline = v; update(); }), tr("als [G] über dem Liedtext"))));
  optsBox.hidden = mode === 'ai';

  // Aufgeräumt, in allen drei Arten gleich: Art wählen → Song (Instrument, Titel, Künstler) → Quelle → Vorschau → Optionen
  prevBox = h('div', { class: 'import-prev' }, h('div', { class: 'form-label', style: 'margin-top:22px' }, tr("Vorschau")), preview);
  const body = h('div', { class: 'importer' },
    h('div', { style: 'margin-bottom:14px' }, modeSeg),
    !intoSong && h('div', { class: 'form-group', style: 'margin-bottom:16px' },
      formRow(tr("Instrument"), instSeg),
      formRow(tr("Titel"), titleIn),
      formRow(tr("Künstler"), artistIn)),
    panes,
    aiState,
    prevBox,
    optsBox);

  const s = sheet({
    title: intoSong ? tr("Importieren") : tr("Neuer Song"), body, full: true,
    left: { label: tr("Abbrechen") }, right: { label: intoSong ? tr("Hinzufügen") : tr("Erstellen"), bold: true, onClick: create },
    onClose: () => { window.removeEventListener('online', onNet); window.removeEventListener('offline', onNet); thumbUrls.forEach((u) => URL.revokeObjectURL(u)); },
  });
  // Online/offline wechselt die KI-Knöpfe live
  const onNet = () => syncAiState();
  window.addEventListener('online', onNet);
  window.addEventListener('offline', onNet);
  update();
  if (mode === 'ai') idea.focus();
  return s;
}

