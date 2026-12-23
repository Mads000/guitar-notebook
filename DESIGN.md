# Plekto – Gestaltungsregeln (ab Version 1.58)

Kurze, feste Regeln, an denen jede Design-Änderung gemessen wird. Grundlage ist das Design, das in 1.57 im Alltag
benutzt wurde (Einstellungen: Hell, Akzent Schwarz, Abschnitte als Punkt, Akkorde untereinander, Schrift „Gemischt“).
Farben, Schriften und Bausteine im Detail: `SORELL-DESIGN.md`. Spiel-Hilfen im Code: `styles/play.css`, `js/playaids.js`.

## 1. Feste Entscheidungen (keine Einstellung mehr)

| Thema | Festgelegt | Warum |
|---|---|---|
| Akzentfarbe | Schwarz (im Dunkelmodus Weiß) | Farbe gehört den Abschnitten, nicht der Bedienung |
| Abschnittsköpfe | Punkt in Abschnittsfarbe + Name | Ruhig, gut lesbar, klebt sauber oben |
| Schrift | Titel/Überschriften Bricolage Grotesque, Text DM Sans, Akkorde und Tabs IBM Plex Mono (ab 1.59.46; „Klassisch“ = Inter Tight/Inter/JetBrains Mono wählbar) | Eigener Charakter, Akkorde immer gleich breit |
| Icons | Strich 1,6, runde Enden | ruhiger, eigener Look |
| Bereich oben (Uhrzeit, Akku) | „Wie die App“ | Kein Farbsprung zwischen Statusleiste und App |

Einstellbar bleiben nur Dinge, die beim Spielen wirklich unterschiedlich gebraucht werden:
Hell/Dunkel/Automatisch, Größe von Griffbildern und Schrift, Akkorde neben- oder untereinander,
die Spiel-Hilfen (Griffe fixieren, Abschnitte unten, Antippen blättert weiter, Fortschrittsbalken),
Abschnitte auf großen Bildschirmen, App-Größe und Vibration.

## 2. Farbe

- **Farbe nur für Abschnittsarten** (Verse, Chorus, Bridge …): Punkt, Fortschrittsbalken, Abschnittsleiste unten.
- **Alles Hilfsmäßige ist grau**: Linien, Hinweistexte.
- **Schwarz** für Hauptaktionen (Fertig, +) und Auswahl. Keine bunten Knöpfe.

## 3. Formen

- **Karten 8 px Ecken**: Abschnitte, Griffkarte, Notizen, Songtext, Kacheln, Einstellungs-Gruppen (mit feinem Rand, Trennlinien 16 px vom Rand, Titel in Monospace). Überall gleich (geprüft mit getComputedStyle).
- **Kopfleiste und Abschnittsleiste unten rund (Pillen)**, außer Text-Knöpfen. **Regel: Text-Knöpfe, Suchfeld und Segmente mit Text 12 px; reine Symbol-Knöpfe, Schalter und Ansicht-Umschalter rund.** **Übrige Knöpfe mit 12 px Ecken** (`--r-ctl`, ab 1.59.47): Hauptknöpfe, Nebenknöpfe, Dialoge. Hauptknopf schwarz ohne Schatten, Nebenknöpfe grau mit feinem Rand (`--ctl-edge`). Chips/Schildchen (Instrument, Künstler, Capo, „Beispiel“) 8 px (`--r-chip`, ab 1.59.48). Segmente bleiben Pillen. Menüs: feine Trennlinien mit 20 px Abstand zum Rand.
- **Kein Glas, keine Verläufe**, Schatten nur leicht (Karten) oder als Hinweis (klebender Abschnittsname mitten im Abschnitt).

## 4. Akkorde und Wiederholungen

- Akkorde in **Monospace**, untereinander mit feiner Linie zwischen den Zeilen.
- **„×n“ immer im gleichen Kästchen** (Rahmen, kein Füllen):
  - einzelner Akkord: direkt dahinter,
  - ganze Folge: **„×n“ im Abschnittskopf** rechts neben dem Strumming, ohne Strumming an dessen Stelle. Keine Klammern. Hat ein Abschnitt mehrere Akkordfolgen, steht „×n“ oben neben dem Strumming der jeweiligen Folge (ohne Strumming an dessen Stelle).
- **Test-Ausnahme „Spielmodus (Test)“** (ab 1.59.55, Einstellungen → Darstellung → Beim Spielen, nur dieses Gerät): Akkorde als Raster mit gleich breiten Feldern und feinen Linien (hochkant bis 4, quer/PC bis 8 pro Reihe, lange Namen → weniger Felder), große Schrift, Anschlag groß in voller Textfarbe. Code: `js/playmode.js`, `styles/playmode.css` (nur unter `.pm`/`.pm-on`). Die Ansicht „untereinander“ bleibt Standard.
- Im Querformat bleiben Akkorde untereinander wie hochkant. Mehr Platz nutzt die Einstellung „Abschnitte nebeneinander“ (nur ohne Songtext): zwei Spalten.

## 5. Lesen beim Spielen

- Abschnittsname **klebt oben**, bis die ganze Karte vorbei ist; mitten im Abschnitt mit Schatten (und optional Fortschrittsbalken).
- Blättern per Tippen setzt die **„weiter“-Linie** direkt über die erste Zeile, die vorher nicht ganz zu sehen war.
- Songtext: ruhig gesetzt (16–17 px, viel Zeilenabstand, Strophen durch feine Linien getrennt), am PC und quer als eigene Spalte, die für sich scrollt.

## 6. Platz

- Handy hochkant: volle Breite. Handy quer: Safe Area (Notch) links/rechts immer freihalten, Kopf und Leisten flach.
- PC: der ganze Bildschirm wird genutzt (Akkorde ca. 55 %, Songtext der Rest). Keine großen leeren Ränder.

## 7. So wird geändert

1. Erst prüfen, ob die Änderung zu diesen Regeln passt – sonst die Regel bewusst anpassen (hier eintragen).
2. Spiel-Hilfen in `styles/play.css`, nicht ans Ende anderer Dateien hängen.
3. Vor dem Veröffentlichen: Handy hochkant, Handy quer, PC ansehen, hell und dunkel.

- **Nebeneinander in Abschnitten:** höchstens zwei Elemente pro Reihe, nur ab PC-Breite bzw. Querformat, getrennt durch eine feine Linie. Hochkant immer untereinander.
- **Cover-Design** (ab 1.59.93, abschaltbar, `styles/cover.css`): bewusste Ausnahme bei Farbe und Verlauf. Aufbau wie die normale Song-Ansicht, dahinter das weichgezeichnete Cover, Karten deckend und leicht getönt. Bedienung bleibt schwarz/weiß.
