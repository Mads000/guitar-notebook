# Datenformat der Export-Dateien (JSON)

Gilt für Backups (`plekto-backup-*.json`, früher `sorell-backup-*.json`, früher `guitar-notebook-backup-*.json`), Song-Exporte (`plekto-<titel>.json`) und interne Sicherungen. Die Dateien sind UTF-8-JSON und lassen sich am PC mit jedem Texteditor (z. B. VS Code) bearbeiten.

## Kopf

| Feld | Bedeutung |
|---|---|
| `app` | immer `"guitar-notebook"` (bleibt auch unter dem neuen Namen Plekto) – andere Dateien werden abgelehnt |
| `format` | Version des Datenformats (aktuell `3`). Ältere Formate werden beim Import migriert, neuere abgelehnt („App aktualisieren“). |
| `kind` | `"full"` (vollständiges Backup) oder `"songs"` (Teil-Export einzelner Songs) |
| `exportedAt` | Zeitpunkt des Exports (ISO 8601) |
| `songs`, `tabs`, `chords`, `patterns`, `folders`, `setlists` | Datensätze (Listen, dürfen fehlen oder leer sein) |
| `settings` | nur in Voll-Backups; KI-Schlüssel und interne Werte sind nie enthalten. Der Eintrag `devicePrefs` enthält die Einstellungen, die sonst nur auf dem Gerät liegen |
| `media` | optional, Fotos/Aufnahmen Base64-kodiert |

## Song

```json
{
  "id": "lq2x8k3abc12",          // stabil, ändert sich nie – NICHT bearbeiten
  "title": "Lagerfeuer in G",
  "artist": "",
  "instrument": "guitar",        // "guitar" (6 Saiten) oder "ukulele" (4 Saiten); fehlt = Gitarre
  "folderId": "fabc123",         // Ordner-ID oder null
  "tuning": "", "capo": 0, "bpm": null, "timeSig": "",
  "chordLayout": "inline",       // optional: "inline" oder "rows"; fehlt = wie in den Einstellungen
  "transposed": 2,               // optional: Halbtöne gegenüber dem Original (-11 bis 11); fehlt = nicht transponiert
  "simplified": true,            // optional: Akkorde wurden vereinfacht; fehlt = nein
  "reharmonized": true,          // optional: Akkorde per KI-Vorschlag geändert; fehlt = nein
  "play": "D DU UDU",             // optional: Strumming für den ganzen Song; Abschnitte können eigenes haben
  "showLyrics": true,            // optional: Songtext unten einblenden (wird live von lrclib.net geladen, nie gespeichert); fehlt = aus
  "cover": "p:sonne:0",          // optional: selbst gewähltes Cover: Muster „p:<muster>:<farben>“ (js/coverart.js), Bildadresse (Apple/Deezer/Cover Art Archive) oder kleines JPEG als data:-Adresse; fehlt = automatisch
  "tags": ["Lagerfeuer", "Zupfen"], // optional: Schlagworte (zusätzlich zum Ordner, bis zu 20); fehlt = keine
  "versionOf": "lq2x8k3abc00",   // optional: ID des Songs, von dem dies eine Version ist; fehlt = eigenständiger Song bzw. die erste Fassung
  "versionName": "Capo 2",       // optional: Name der Fassung im Umschalter; fehlt = „Original“ bzw. „Version“
  "notes": "",
  "favorite": false,
  "createdAt": "2026-01-01T10:00:00.000Z",
  "updatedAt": "2026-01-02T10:00:00.000Z",   // beim Bearbeiten am PC aktualisieren
  "sections": [
    { "id": "…", "name": "Verse", "blocks": [
      { "id": "…", "type": "chords", "items": [{ "id": "…", "name": "G", "note": "P(1,3,4) – P2 ×2" }], "repeat": 1, "name": "Teil A (optional)" },
      { "id": "…", "type": "strum", "name": "", "grid": 8, "strokes": [{ "k": "D" }, { "k": "R" }], "repeat": 1 },
      { "id": "…", "type": "tab", "tabId": "<ID eines Eintrags in tabs>", "repeat": 2 },
      { "id": "…", "type": "notes", "text": "Freitext" }
    ] }
  ]
}
```

Anschlag `k`: `D` Ab, `U` Auf, `R` Pause, `X` gedämpft; `"a": true` = Akzent.

## Ordner

```json
{ "id": "fabc123", "name": "Lagerfeuer", "createdAt": "…", "updatedAt": "…" }
```

Ordner sind flach (keine Unterordner). Ein Song liegt in höchstens einem Ordner (`folderId`).

## Setlisten

```json
{ "id": "lx1", "name": "Konzert Samstag", "songIds": ["s1", "s7", "s3"], "createdAt": "…", "updatedAt": "…" }
```

`songIds` ist die Spielreihenfolge. Eine Setlist enthält nur Verweise: Gelöschte Songs werden beim Spielen übersprungen, das Löschen einer Setlist löscht keinen Song.

## Tabs, Akkorde, Muster

- **Tab:** `{ id, songId, name, measures: [{ id, cols, notes: [[{ f: 3 } | { x: true } | null, …] je Saite], pm: [bool, …], dur?: [0|1|2|4|8|16, …], lr?: [bool, …], st?: [0|'d'|'u', …], ch?: ['G', '', …] }] }` – lr = Let Ring je Position (optional). – st = Anschlag je Position (Abschlag ↓ / Aufschlag ↑, optional); ohne Noten an der Position gilt er dem zuletzt gesetzten Akkord. – ch = Akkordname über der Position (optional). – dur = Notenwert je Position (Rhythmus unter dem Tab), optional. – 6 Zeilen (Gitarre, oben hohe e-Saite) oder 4 (Ukulele).
- **Eigener Akkord:** `{ id, name, frets: [-1|0..], fingers: [0..5], base }` – 6 oder 4 Werte.
- **Anschlagmuster:** `{ id, name, grid: 8|16, strokes: [...] }`.

## So importiert die App (immer zusammenführen)

1. **Fehlende Datensätze bedeuten nie „löschen“.** Eine Datei mit nur einem Song lässt alle anderen Songs unverändert.
2. **Gleiche `id`, gleicher Inhalt** → übersprungen (kein Duplikat, auch bei wiederholtem Import).
3. **Gleiche `id`, anderer Inhalt** → Konflikt. Die Vorschau zeigt, welche Version laut `updatedAt` neuer ist. Standard: lokale Version behalten. Wählbar: „Import“ (ersetzen) oder „Beide“ (Import als Kopie).
4. **Neue `id`** → neu angelegt. Hat ein vorhandener Song denselben Titel + Künstler, wird er als „mögliches Duplikat“ angezeigt und standardmäßig übersprungen.
5. **Ohne `id`** (z. B. am PC neu geschrieben) → inhaltlich identische Songs werden erkannt und übersprungen; sonst wie Punkt 4.
6. **Ordner** werden per `id`, sonst per Name zugeordnet – nie doppelt angelegt. Unbekannte `folderId` → Song ohne Ordner.
7. **Setlisten** werden per `id` zugeordnet (Konflikt: Standard lokal behalten), sonst gilt eine Setlist mit gleichem Namen und gleichen Songs als vorhanden. Verweise auf als Kopie importierte Songs werden auf die Kopie umgestellt.
8. **Ungültige Datensätze** werden einzeln übersprungen und in der Vorschau genannt. Ist nichts Gültiges enthalten, bricht der Import ohne Änderung ab.
9. Vor jedem Import entsteht eine interne Sicherung. „Alles ersetzen“ gibt es nur als ausdrücklich bestätigte Sonderaktion.

## Was nicht in die Dateien gehört

Geräte-ID, Kopplungen und der gemeinsame Stand für den Sync (`sync…`) sowie „Zuletzt gelöscht“ gehören zum jeweiligen Gerät und stehen in keinem Backup.

**Tipp für die Bearbeitung am PC:** `id`-Felder nicht ändern, bei geänderten Songs `updatedAt` auf die aktuelle Zeit setzen. Neue Songs dürfen ohne `id` angelegt werden.


### Block-Feld `beside` (seit 1.58.14)

Optional `beside` an einem Element (Block): `true` = steht auf breiten Bildschirmen (PC, Handy quer) neben dem Element davor, `false` = nie daneben. Fehlt das Feld, stehen Elemente untereinander. (Eine Automatik `autoBeside` in songview.js ist vorbereitet, aber ausgeschaltet.)


### Song-Feld `cols` (seit 1.58.26)

Optional `cols: 1` oder `cols: 2`: Spalten für diesen Song im Querformat und am PC (ohne Songtext). Fehlt das Feld, entscheidet die App: bei langen Tabs eine Spalte, sonst zwei.
