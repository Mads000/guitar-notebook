# Plekto (guitar-notebook) – Arbeitsweise

Notizbuch-App für Akkorde und Tabs (Gitarre/Ukulele). Vanilla JS (ES-Module), kein Build, PWA.
Live: https://mads000.github.io/guitar-notebook/ · Website & Handbuch: Repo `mads000/plekto` (handbuch.html).
Antworten an den Nutzer auf Deutsch, kurz und direkt. Nutzer: Mads.

## Vor dem Ändern
- Erst lesen, was betroffen ist – nicht ganze große Dateien, sondern gezielt mit `grep -n`.
- Gestaltung: **DESIGN.md** einhalten (Akzent schwarz, Farbe nur für Abschnitte, Karten 8 px, Hilfsmittel grau).
- Datenformat-Änderungen (neue Felder an Song/Block): **DATENFORMAT.md**, `js/backup.js` (normSong/normBlock),
  `js/syncmerge.js` (SONG_FIELDS/OPTIONAL_FIELDS/LATEST_WINS) mit anpassen.
- Bestehendes nicht ungefragt umbauen; nur das ändern, worum es geht.

## Wo liegt was
| Bereich | Datei |
|---|---|
| Start, Songliste, Menüs, Neu-Menü | `js/app.js` |
| Einstellungen (alle Seiten) | `js/settings.js` |
| Song bearbeiten/ansehen (Rahmen, Menüs, Darstellung & Tonart) | `js/editor.js` |
| Spiel-Ansicht (Abschnitte, Spalten, Griffleiste) | `js/songview.js` |
| Spiel-Hilfen (Antippen blättert, weiter-Linie, klebende Köpfe, Songtext-Spalte, Spalten-Höhe) | `js/playaids.js` |
| Akkordfolgen-Anzeige (×n, Strumming) | `js/progression.js` |
| Tab-Editor / Tabs / Abspielen | `js/tabeditor.js`, `js/tabs.js`, `js/tabplayer.js` |
| Import (Text/Foto/KI) | `js/importer.js` |
| Sync (PeerJS) / QR-Scan | `js/sync.js`, `js/syncmerge.js`, `js/qrscan.js` |
| Suche mit Stichwörtern | `js/search.js` |
| Songtext (LRCLIB, nie speichern) | `js/lyrics.js` |
| UI-Bausteine (h, sheet, actionSheet, icons, Einstellungen-Schalter) | `js/ui.js` |
| Plekto-Design | `styles/sorell.css` (Basis), **`styles/play.css` (alles rund ums Spielen, neue Regeln hierhin)** |

## Texte & Sprache
- Jeder sichtbare Text über `tr("Deutscher Text")`. Englisch in `js/i18n-en.js` ergänzen
  (Eintrag vor dem letzten `};` anhängen; Schlüssel = exakter deutscher Text).

## Jede Änderung, die der Nutzer bekommt
1. `sw.js`: `VERSION` erhöhen (Patch: 1.59.1 → 1.59.2). Neue Dateien in `ASSETS` eintragen.
2. `js/news.js`: kurzer Eintrag in der aktuellen Version (deutsch, verständlich), plus Englisch in `i18n-en.js`.
3. Prüfen:
   - `for f in js/*.js; do node --input-type=module --check < $f || echo BAD $f; done`
   - `for t in tests/*.mjs; do node $t || echo FAIL $t; done`
   - `node ci/check-assets.mjs` (neue Datei → in `ASSETS` von `sw.js`)
   - Sichtprüfung im Browser (lokal `python3 -m http.server 8765`): Handy hochkant 390×844, quer 844×390, PC 1440×900,
     hell **und** dunkel, wenn Layout betroffen ist.
4. Commit & Push:
   ```
   git -c user.name="mads000" -c user.email="mads000@users.noreply.github.com" commit -m "Version x.y.z: …"
   git -c push.negotiate=true push origin HEAD:main
   ```
   Neue Branches/Tags pushen ist nicht erlaubt (403) – nur `main`.

## Wichtige Verhaltensregeln (vom Nutzer so gewünscht)
- Songs starten immer ganz oben (keine gemerkte Scroll-Position).
- Abschnitte klappen nur über den Namen zu.
- PC und Handy quer: Seite selbst scrollt nicht, nur Spalten/Songtext (`.cols-fixed`). Höchstens 2 Spalten.
- Bearbeiten im Querformat: alles untereinander (keine zwei Spalten). Tab-Editor quer: Tab links, Tasten rechts.
- Wiederholung „×n“ im Abschnittskopf neben dem Strumming, keine Klammern.
- Songtext nie speichern, immer live von LRCLIB.
- Keine echten Songtexte in Tests/Screenshots (Platzhalter verwenden).

## Automatische Prüfung (GitHub Actions)
`.github/workflows/pruefung.yml` läuft bei jedem Push/PR: Syntax, Tests, `ci/check-assets.mjs`, Browser-Ladetest `ci/browser-smoke.cjs`.
Absichtlich nicht offline gespeicherte Dateien stehen in `AUSNAHMEN` in `ci/check-assets.mjs`.
