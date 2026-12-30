// Plekto © 2026 Mads (github.com/Mads000). Alle Rechte vorbehalten, siehe LICENSE.
// Neuigkeiten: was sich in den letzten Versionen geändert hat. Neueste zuerst.
// Nach einem Update erscheint der neue Eintrag einmal von selbst; danach unter Einstellungen → Über Plekto.
import { tr, lang } from './i18n.js';
import * as db from './storage.js';
import { h, sheet, icon } from './ui.js';

export const NEWS = [
  { v: '1.59', date: tr("Dezember 2026"), title: tr("QR-Sync & Handbuch"), items: [
    tr("Songtext am PC: Er steht jetzt immer direkt neben den Abschnitten, ohne Lücke dazwischen."),
    tr("Song-Ansicht nach Platz: Passt ein Song in eine Spalte, bleibt es bei einer, mit den Griffen direkt daneben. Eine zweite Spalte kommt erst dazu, wenn es nicht mehr passt, und nur mit dem Rest. Am Handy hochkant gibt es unten wieder eine dezente Leiste, mit der du schnell zu Vers oder Chorus springst."),
    tr("Akkorde sehen wieder aus wie früher: alle gleich groß und gleich dick. Notizen in den Abschnitten stehen jetzt ohne Linien links und oben."),
    tr("Import: Akkorde wie Em7sus, A7sus oder F/Dsus werden jetzt erkannt. Bisher landeten solche Zeilen samt Griffen als Text in den Notizen."),
    tr("Zum Ausprobieren: Akkorde stehen nur noch dort untereinander, wo Anschlagmuster an den einzelnen Akkorden stehen, sonst nebeneinander. Zurück geht es unter Einstellungen → Darstellung → Akkorde."),
    tr("Zweiter Griff: Die kleine Nummer am Akkord gehört jetzt fest zum Griff. Bisher tauschten die Nummern beim Umstellen, dadurch sah es so aus, als würde der andere Griff nicht übernommen."),
    tr("Griffe für den Song sammeln: „+ Griff“ beim Bearbeiten öffnet jetzt die Akkord-Bibliothek. Tippe alle Griffe an, die du brauchst, auch bestehende, oder zeichne neue. In der Akkord-Tastatur stehen sie dann oben zum Antippen."),
    tr("Zweiter Griff für einen Akkord: Tippe beim Bearbeiten auf den Akkord → „Griff wählen“, oder in der Akkord-Tastatur auf das Griffbild. Dort legst du auch eine neue Variante an. Hat ein Akkord mehrere Griffe, zeigt eine kleine Nummer, welcher gemeint ist."),
    tr("Songs mit nur einem Abschnitt: Am PC stehen Notizen und Abschnitt jetzt untereinander, die Griffe rechts daneben. Am Handy quer nutzt der Abschnitt die ganze Breite."),
    tr("PC-App ohne Titelleiste: Überschrift, Suche und „Neuer Song“ in der Songliste liegen nicht mehr unter den Fensterknöpfen."),
    tr("Coverbilder sind jetzt von Anfang an da, in der Songliste und neben dem Titel. Plekto sucht dafür online nach Titel und Künstler. Abschalten geht unter Einstellungen → Darstellung. Was dabei wohin geht, steht unter Über Plekto → Datenschutz. „Cover-Design“ schaltet nur noch den Farbverlauf hinter dem Song."),
    tr("Plekto als App am PC: Der Farbverlauf läuft jetzt auch hinter der linken Leiste und geht oben weich in die Fensterleiste über statt hart abgeschnitten. Blendest du die Titelleiste mit dem kleinen Pfeil neben den Fensterknöpfen aus, läuft er bis ganz nach oben."),
    tr("Am PC gibt es im Song keinen Scrollbalken mehr, wenn ohnehin alles ins Bild passt. Die Angaben beim Zeigen auf den Titel stehen direkt darunter."),
    tr("Cover-Design am PC aufgeräumt: Das Cover steht klein oben neben dem Titel wie am Handy. Seine Farben laufen weich über den ganzen Hintergrund, auch hinter der Kopfleiste. Scrollbalken sind schmal und erscheinen im Song nur, wenn du mit der Maus darüber bist."),
    tr("Cover am PC: Die Albumcover stehen jetzt auch in der Ansicht mit Liste und Song nebeneinander."),
    tr("Startet Plekto einmal nicht, bleibt der Bildschirm nicht mehr weiß: Du siehst einen Hinweis und kannst neu laden oder die App-Dateien neu holen. Deine Songs bleiben dabei unberührt."),
    tr("Neuigkeiten: Nach einem Update siehst du nur noch die neuen Punkte, höchstens fünf. Alles Ältere steht hinter „Alle Neuigkeiten“."),
    tr("Cover-Editor: Tippe im Song auf das Cover oder halte einen Song in der Liste gedrückt → „Cover ändern“. Du wählst ein gefundenes Albumcover, ein eigenes Design aus acht Mustern und zehn Farbreihen oder ein eigenes Foto. Songs ohne Albumcover haben schönere Muster. Oben am iPhone ist die Leiste jetzt deckend statt verschwommen, und die Cover in der Liste sind kleiner."),
    tr("Am PC sind Griffe und Cover jetzt auch bei Songs ohne Schlagworte rechts zu sehen."),
    tr("Cover-Design: Der farbige Cover-Hintergrund ist jetzt auch hochkant am Handy da, bis ganz an den Rand. Beim Laden erscheint kein falsches Cover mehr, das richtige blendet weich ein und ist beim nächsten Öffnen schneller da. Neu: Die Songliste zeigt vor jedem Titel das Cover."),
    tr("Cover-Design am Handy: Hochkant sieht der Song wieder aus wie gewohnt, das Cover steht klein neben dem Titel. Quer und am PC liegen die Farben des Covers dahinter, die grauen Streifen am Rand sind weg."),
    tr("Neu: Cover-Design. Jeder Song bekommt sein Albumcover, und die Farben des Covers liegen weich hinter der normalen Song-Ansicht. Sieht auch gespiegelt auf dem Fernseher gut aus. Einschalten im Song über ··· → „Cover-Design“, es gilt dann für alle Songs. Das Cover antippen zeigt ein anderes. Gesucht wird online mit Titel und Künstler, ohne Treffer bekommt der Song ein eigenes Motiv."),
    tr("Im dunklen Design ist der blaue Textmarker auf Akkorden jetzt deutlich kräftiger."),
    tr("Textmarker repariert: Nach dem Tippen leuchtet jetzt wirklich der nächste Akkord blau – auch wenn der nächste Abschnitt nach oben rückt, dann sein erster Akkord."),
    tr("Der blaue Textmarker gilt jetzt überall: Nach dem Tippen leuchtet auch bei Akkorden, Tabs und Notizen kurz die Zeile, mit der es weitergeht."),
    tr("Songtext: Nach dem Antippen leuchtet die Zeile, mit der es weitergeht, kurz blau wie mit einem Textmarker. Am PC landet beim Blättern jetzt genau diese Zeile oben (vorher rutschte es zu kurz). Im Song: Ziehst du oben nach unten, bleibt die Kopfleiste stehen, Griffe und Abschnitte rutschen nach unten und darüber erscheinen Angaben und Schlagworte. Beim Loslassen gleitet alles wieder hoch."),
    tr("Antippen blättert jetzt sichtbar und ruhiger, wie echtes Scrollen, damit man mit den Augen folgen kann – bei Akkorden und beim Songtext. Ein Tipp auf den Bildschirm hält es sofort an."),
    tr("Aufnahmen auf anderen Geräten: Ist die Cloud verbunden, zeigt ein Song jetzt auch Aufnahmen an, die nur auf deinem anderen Gerät liegen, etwa „Aufnahme 1 · 0:42 · nur auf iPhone“. Der Ton bleibt dort. Willst du ihn hier hören, wähle dort ··· → „In der Cloud sichern“."),
    tr("Controller-Design am PC: Der Ansichten-Umschalter oben ist eine graue Leiste wie Alle/Favoriten, Filter, ···, Suche und „Neuer Song“ sind Kacheln. Seitenleiste, Einstellungen und das Bearbeiten-Feld rechts haben Überschriften in der neuen Schrift und weiche Ecken."),
    tr("Controller-Design: Der Kasten um die Griffe fällt nur noch am PC (und quer) weg, wenn der Songtext daneben steht. Am Handy bleibt er immer."),
    tr("Das Controller-Design ist jetzt das feste Design: Kacheln, kompaktes „Mehr“ und der einfache Editor sind Standard, ohne Testzeit. Das bisherige Design kannst du weiter wählen: Einstellungen → Darstellung → Beim Spielen → Controller-Design ausschalten."),
    tr("Controller-Design (Test): Die Griffe stehen nur ohne Kasten, wenn der Songtext an ist. Ohne Songtext haben sie wieder ihren Kasten."),
    tr("Controller-Design (Test): „Handy als Fernbedienung“ steht jetzt in den Einstellungen unter Daten (bei Sync). Im ···-Menü der Startseite sind die beiden Backup-Punkte zu einem „Backup …“ zusammengefasst. Der Songtitel steht oben immer linksbündig, am PC zeigt die Maus über dem Titel Angaben und Schlagworte. Die Griffe stehen ohne Kasten frei auf der Seite."),
    tr("Controller-Design (Test): Der zuletzt geöffnete Song ist auf der Startseite nicht mehr markiert, die Trennlinie im ···-Menü ist wieder dünn. Die Einstellungen passen ohne Scrollen auf eine Seite, der Plus-Knopf ist weicher. Im Song erscheinen Angaben und Schlagworte, solange man oben nach unten zieht und hält. Das „Mehr“ zeigt vorne nur das Wichtigste, der Rest liegt unter „Werkzeuge“. Antippen blättert jetzt auch im Abschnittskopf und zwischen den Abschnitten, und die Griffe werden nicht mehr blass."),
    tr("Controller-Design (Test): Der Song startet aufgeräumt. Der Titel steht groß oben in der Leiste, Angaben und Schlagworte sind jetzt unter „Mehr“ (···) zu finden."),
    tr("Controller-Design (Test): Die Songliste sieht wieder aus wie im normalen Design und passt so zu Suche und Reitern. Stern und ··· sind wieder ein gemeinsamer Knopf. Beim Scrollen im Song schrumpft „Bearbeiten“ jetzt fließend zum Stift, und der Titel gleitet weich in die Leiste."),
    tr("Controller-Design (Test): Stern und ··· oben im Song sind zwei einzelne Kacheln wie der Zurück-Knopf. Suche und Ordner-Reiter auf der Startseite sehen wieder aus wie im normalen Design."),
    tr("Controller-Design (Test): Versionen (z. B. Original / Capo 3) stehen jetzt als ruhige Umschalt-Leiste wie Alle/Favoriten, der ···-Knopf auf der Startseite ist kleiner."),
    tr("Controller-Design (Test) kompakter und weicher: Die Leiste unten im Song ist weg, „Mehr“ sitzt oben und zeigt alles auf einen Blick ohne Scrollen. Beim Bearbeiten sind die Schlagworte raus, die Notizen stehen in einer eigenen Kachel. Knöpfe oben und alle Menüs sind kompakter und passen mit weichen Ecken zur Schrift. Das Testdesign gibt es jetzt auch am PC."),
    tr("Controller-Design (Test): Jetzt überall Kacheln. Die Sprung-Leiste unten zeigt jeden Abschnitt als kleine Kachel, der aktuelle ist schwarz. Auch die Unterseiten der Einstellungen und die Spielansicht (Abschnitte, Griffe, Angaben) haben denselben feinen Kachel-Rahmen."),
    tr("Controller-Design (Test) aufgeräumt: Beim Bearbeiten steht oben nur noch Titel, eine Kachel mit allen Details, Schlagworte, Versionen und Notizen. Der zuletzt geöffnete Song ist auf der Startseite nicht mehr schwarz. Einstellungen und alle Menüs erscheinen als Kacheln. Im Song ist die Abschnitt-Leiste zum Springen wieder da, fest in der Steuerleiste unten. Es gibt nur noch ein „Mehr“ (unten) mit Steuerung und allen Song-Aktionen."),
    tr("Controller-Design (Test): Der Editor ist jetzt im selben einfachen Stil, ohne zweiten „ausführlichen“ Editor. Akkorde stehen als große Chips, „+ Akkorde“ öffnet die Akkord-Tastatur (Grundton tippen, dann m, 7 …, mit Griffbild). Einen Akkord antippen zum Ändern, Verschieben oder Löschen. Anschlag und ×n stehen direkt darunter. Tabs, Notizen, Fotos, Versionen, Schlagworte und Rückgängig funktionieren wie gewohnt."),
    tr("Controller-Design (Test) überarbeitet: Alle Seiten bleiben wie gewohnt, mit Ordnern, Setlisten und Filtern, bekommen aber durchgehend den Kachel-Look der Fernbedienung. Im Song unten eine feinere Steuerleiste (Akkorde, Text, Zurück, Anfang, Mehr). Einschalten unter Einstellungen → Darstellung → „Controller-Design (Test)“. Der alte Spielmodus-Test ist dafür raus."),
    tr("Fernbedienung mit mehr Möglichkeiten: Unter „Mehr“ startest du vom Handy aus das Metronom am PC, tippst das Tempo, startest und sicherst eine Aufnahme am PC (z. B. mit USB-Interface), transponierst halbtonweise und blendest den Songtext ein. Unter „Songs“ suchst du am Handy einen Song und er öffnet sich am PC. Die Fernbedienung gibt es jetzt auch auf der Startseite unter ···."),
    tr("Fernbedienung quer: Drehst du das Handy, füllen die zwei Knöpfe je eine Bildschirmhälfte. Bei „Griffe“ stehen die Griffe links und die Knöpfe rechts."),
    tr("Fernbedienung: Oben auf dem Handy wechselst du auf „Griffe“. Dann zeigt das Handy groß die Griffbilder des Abschnitts, der am PC gerade oben steht, mit Name und Strumming. Blätterst du am PC weiter, wechseln die Griffe mit."),
    tr("Neu: Handy als Fernbedienung. Am PC im Song über ··· → „Handy als Fernbedienung“ erscheint ein QR-Code. Mit der Handy-Kamera scannen, dann hast du dort zwei große Knöpfe: links blättern die Akkorde weiter, rechts der Songtext. Darunter „Akkorde zurück“ und „Nach oben“."),
    tr("Neu: Aufnehmen beim Spielen. Im Song über ··· → „Aufnehmen“ erscheint unten eine kleine Leiste, der Song bleibt dabei sichtbar. Stopp sichert die Aufnahme sofort, danach kannst du gleich die nächste starten. Am PC wählst du dort auch das Mikrofon (z. B. ein USB-Interface)."),
    tr("Aufnahmen in der Cloud: Über ··· neben einer Aufnahme → „In der Cloud sichern“ gleicht Plekto sie mit deinem Google Drive ab, sie erscheinen dann auch auf deinen anderen Geräten. Unter Einstellungen → Cloud-Backup kannst du neue Aufnahmen auch automatisch in die Cloud geben."),
    tr("Am PC sind die Notizen in den Abschnitten jetzt größer, dunkler und mit einer feinen Linie links abgesetzt, damit sie gut lesbar sind."),
    tr("Das Strumming neben dem Abschnittsnamen ist etwas größer und in voller Textfarbe, damit es beim Spielen besser ins Auge fällt."),
    tr("Spielmodus (Test): Die Griffe stehen wieder direkt da wie in der normalen Ansicht, der Knopf zum Ein- und Ausblenden ist weg."),
    tr("Griffe am Handy: Alle Griffbilder des Songs sind auf einen Blick zu sehen, klein und in Reihen, fixiert und nicht fixiert. Kein seitliches Wischen mehr nötig."),
    tr("Spielmodus (Test): Die Kopfleiste bleibt beim Scrollen stehen. Die Akkordfelder sind jetzt im ganzen Song gleich breit, mit gleich vielen Feldern pro Reihe, statt in jedem Abschnitt anders umzubrechen."),
    tr("Plekto zeigt jetzt, von wem es ist: unter Einstellungen → Über Plekto steht „Entwickelt von Mads“. Der Code trägt überall einen Urheber-Hinweis und eine Lizenz (alle Rechte vorbehalten)."),
    tr("Neu zum Ausprobieren: „Spielmodus (Test)“ unter Einstellungen → Darstellung → Beim Spielen. Akkorde stehen groß als Raster nebeneinander, der Anschlag groß darüber, die Griffe sind eingeklappt – gut lesbar, wenn das Handy beim Spielen etwas weiter weg liegt. Die bisherige Ansicht bleibt Standard, im Song wechselst du über ··· schnell hin und her."),
    tr("Die Einstellungen passen jetzt zum restlichen Design: Gruppen mit feinem Rand und kleineren Ecken, Überschriften in der Akkord-Schrift und Trennlinien mit Abstand zum Rand."),
    tr("Am PC stehen die Schnellfilter (Gitarre, Ukulele, Capo …) jetzt rechts direkt unter dem Suchfeld."),
    tr("Schwarze Knöpfe (z. B. „Aktualisieren“, „Neuer Song“) haben keinen Schatten mehr."),
    tr("Einheitliche Regel für Knöpfe: Knöpfe mit Text (z. B. „Neuer Song“, „Bearbeiten“, Suche, Auswahlfelder in den Einstellungen) haben Ecken, reine Symbol-Knöpfe und Schalter bleiben rund."),
    tr("Die Knöpfe oben sind wieder rund, passend zur Abschnittsleiste unten. Die Trennlinien in Menüs lassen jetzt links und rechts Platz."),
    tr("Auch die Schildchen unter dem Songtitel (Instrument, Künstler, Capo) passen jetzt mit ihren Ecken zu den Knöpfen."),
    tr("Eigene Knöpfe: Alle Knöpfe haben jetzt die gleichen, leicht abgerundeten Ecken, der Hauptknopf einen kleinen versetzten Schatten. Menüs haben feine Trennlinien, und die Akkorde sind etwas schmaler gesetzt."),
    tr("Neue Schriften für alles: DM Sans für Texte und IBM Plex Mono für Akkorde und Tabs, passend zu den neuen Überschriften. Die alten Schriften gibt es unter Einstellungen → Darstellung → Schriftart → Klassisch."),
    tr("Neuer Look: Titel und Überschriften haben eine eigene Schrift, die Symbole sind feiner und runder. Die alte Schrift gibt es unter Einstellungen → Darstellung → Schriftart → Klassisch."),
    tr("Am PC sind die Notizen jetzt die erste Karte in der Abschnitts-Spalte: Sie scrollen ganz natürlich weg und wieder herein, nichts ruckelt mehr. Der Schatten unter klebenden Abschnittsnamen blendet passend zum Scrollen weich ein und vor dem nächsten Abschnitt wieder aus."),
    tr("Cloud-Backup: Tippe auf „Zuletzt abgeglichen“, um zu sehen, welche Songs hoch- oder heruntergeladen wurden, wie groß die Cloud-Daten sind und welche Cloud-Backups bereitliegen."),
    tr("Songtext am PC: Er reicht jetzt genau bis zum Fensterrand, so lässt er sich wieder bis zum Ende scrollen. Die Griffe darin wachsen mit der Breite des Songtexts, auf großen Bildschirmen sind sie größer als auf dem Laptop."),
    tr("Neu: Cloud-Backup mit Google Drive. Unter Einstellungen → Cloud-Backup verbinden, dann sichert Plekto jede Änderung automatisch und gleicht deine Songs zwischen deinen Geräten ab. Plekto sieht dabei nur einen eigenen, versteckten Ordner."),
    tr("Einstellungen aufgeräumt wie beim iPhone: weniger Text, Seltenes (Backup-Ordner, Sicherungen, Speicher, PC-Spalten, App-Größe) liegt eine Ebene tiefer. Einführung und Anleitung stehen unter „Hilfe & Extras“. Deine Einstellungen bleiben, wie sie sind."),
    tr("Bestehende Songs lassen sich jetzt als Version zusammenfügen: Im Song über „…“ → „Als Version zu … hinzufügen“ den Hauptsong wählen. Danach steht der Song nur noch einmal in der Liste, die Fassungen (z. B. mit Capo) schaltest du oben im Song um."),
    tr("Handy quer: Auch mit fixierten Griffen stehen wieder drei Spalten nebeneinander (Griffe links, zwei Spalten Abschnitte)."),
    tr("Mit Songtext daneben: Der Kopf „Songtext“ hat immer einen Schatten. Die Griffe darin lassen sich mit der Nadel fixieren, dann bleiben sie oben stehen, ohne Fixieren scrollen sie mit weg und der Songtext hat den ganzen Platz. Die Notizen über den Abschnitten kommen beim Hochscrollen weich zurück."),
    tr("Der Schatten unter „Songtext“ erscheint jetzt zuverlässig, sobald du den Songtext scrollst, und verschwindet ganz oben wieder – genau wie bei den Abschnittsnamen."),
    tr("Mit Songtext daneben stehen die Griffe am PC jetzt klein oben im Songtext und bleiben dort beim Scrollen stehen. Die Abschnitte links haben wieder die ganze Breite, gut für lange Tabs."),
    tr("Mit Songtext daneben sieht die Song-Ansicht am PC jetzt genauso aus wie ohne: Notizen über den Abschnitten (beim Scrollen ausgeblendet), Griffe als schmale Spalte zwischen Abschnitten und Songtext."),
    tr("Am PC sind die Griffbilder rechts etwas kleiner und bleiben gleich groß, egal welche App-Größe eingestellt ist (Griffgröße unter Darstellung wirkt weiter)."),
    tr("Am PC reicht die Griff-Box rechts bei jeder App-Größe genau bis zum Fensterrand, alle Griffe bleiben sichtbar."),
    tr("Abschnittsnamen, die beim Scrollen oben kleben, bekommen ihren Schatten und die Fortschrittslinie jetzt mit weichem Übergang."),
    tr("Am PC beginnt die Griff-Box auf gleicher Höhe wie Notizen und Abschnitte. Die Notizen gleiten beim Scrollen weich weg, die Abschnitte wachsen fließend mit, und die Abschnittsleiste hat einen deutlicheren Schatten."),
    tr("Am PC laufen die Abschnitte bis zum unteren Fensterrand weiter, die Abschnittsleiste schwebt darüber."),
    tr("Am PC stehen die Notizen wieder über den Abschnitten und verschwinden, sobald du in den Abschnitten scrollst. So haben die Abschnitte mehr Platz, rechts stehen nur noch die Griffe. Ganz oben erscheinen die Notizen wieder."),
    tr("Am PC haben die Abschnitte wieder die volle Breite, nur ihr Inhalt ist etwas kleiner. Der letzte Griff rechts wird nicht mehr abgeschnitten."),
    tr("Am PC wirkt „App-Größe“ (Einstellungen → Darstellung) jetzt wirklich und steht standardmäßig auf 80 %, damit mehr ins Fenster passt."),
    tr("Am PC stehen die Notizen rechts jetzt über den Griffbildern, und die Griffe werden so groß gezeigt, dass alle ohne Scrollen hineinpassen."),
    tr("Am PC: Die Griffbilder rechts stehen immer zu zweit nebeneinander und laufen nicht mehr in die Notizen, auch wenn sie fixiert sind. Die Abschnitte links sind schmaler."),
    tr("Am PC stehen die Griffbilder jetzt rechts als eigene Box, die Abschnitte bekommen links die ganze Breite."),
    tr("Akkorde stehen jetzt auch auf Geräten untereinander, auf denen noch die alte Einstellung „Nebeneinander“ gespeichert war (z. B. am PC). Wer lieber nebeneinander mag, stellt es unter Einstellungen → Darstellung → „Akkorde“ wieder um."),
    tr("Kleinigkeiten beim Spielen: In der Abschnittsleiste haben verschiedene Abschnitte nie mehr dasselbe Kürzel (z. B. „Int“ für Intro und „Ins“ für Instrumental statt zweimal „In“). Pre-Chorus ist jetzt pink und lässt sich so besser vom Chorus unterscheiden. Der weiche Rand an der Griffleiste sitzt genau am Ende, es schaut kein halber Griff mehr heraus. Metronom: Nach dem Gedrückthalten von + oder − kommt beim Loslassen kein zusätzlicher Schritt mehr dazu."),
    tr("Akkorde stehen jetzt standardmäßig untereinander, jeder Akkord auf einer eigenen Zeile mit Platz für Anschlag und Notiz. Wer sie lieber nebeneinander mag, stellt das unter Einstellungen → Darstellung → „Akkorde“ um."),
    tr("Teilen sieht besser aus: Song-Links zeigen in WhatsApp, iMessage & Co. ein Vorschaubild und einen kurzen Satz, was Plekto ist. Wer einen Link öffnet, liest oben kurz, woher die Songs kommen. Im PDF steht unten klein „Erstellt mit Plekto“."),
    tr("Griffe zum Abschnitt: Am Anfang ist nichts mehr ausgegraut. Erst wenn du in einen Abschnitt tippst oder über die Abschnittsleiste hinspringst, werden die Griffe blasser, die dieser Abschnitt nicht braucht."),
    tr("iPad hochkant: Die Griffbilder sind größer und gut vom Notenständer aus lesbar."),
    tr("Tab-Editor im Querformat: Tab links, Tasten rechts – so siehst du wieder alle Saiten. Bearbeiten im Querformat ist wieder wie vorher (alles untereinander)."),
    tr("Tab-Editor aufgeräumt: Am Handy gibt es über den Zahlen nur noch eine Reihe, oben umschaltbar zwischen Techniken, Verschieben und Akkorde. Tippst du auf eine Note, springt sie von selbst auf „Verschieben“."),
    tr("Hilfe nur, wo sie gebraucht wird: Im Tab-Editor, beim Koppeln und bei den Spalten führt ein kleiner Link direkt zur passenden Stelle im Handbuch."),
    tr("Griffe zum aktuellen Abschnitt: Beim Spielen werden die Griffbilder, die im Abschnitt oben gerade nicht vorkommen, blasser – so siehst du sofort, welche Griffe jetzt dran sind."),
    tr("Songs starten jetzt immer ganz oben (keine gemerkte Position mehr)."),
    tr("Neu: Das Plekto-Handbuch mit allen Funktionen und Einstellungen – mit Bildern zum Antippen und kleinen Demos. Unter Einstellungen → Über Plekto → Handbuch. Die Website ist auch neu gemacht."),
    tr("Sync per QR-Code: Bei „Code anzeigen“ erscheint jetzt zusätzlich ein QR-Code. Auf dem anderen Gerät „QR scannen“ antippen – die Kamera öffnet sich in Plekto, und die Geräte verbinden sich. Mit der normalen Handy-Kamera geht es auch: Dann öffnet sich Plekto im Browser und verbindet sich direkt."),
  ] },
  { v: '1.58', date: tr("Dezember 2026"), title: tr("Aufgeräumt"), items: [
    tr("Antippen zum Weiterblättern: Der Abschnitt, mit dem es weitergeht, blinkt kurz farbig auf. Am Ende einer Spalte geht es per Tippen in der nächsten Spalte weiter – deren erster Abschnitt kommt nach oben und blinkt auf."),
    tr("Spalten: Am Ende einer Spalte steht klein, wo es weitergeht („Weiter rechts mit Bridge →“). Antippen holt den Anfang der nächsten Spalte nach oben, der Abschnitt blinkt kurz farbig auf."),
    tr("Fixierte Griffe: Der Kasten ist nur noch so breit wie die Griffe. Am PC gibt es den Fixieren-Knopf nicht mehr, weil Titel und Griffe dort ohnehin oben stehen bleiben."),
    tr("PC: Die Seite selbst scrollt nicht mehr. Titel und Griffe bleiben oben stehen, scrollen lassen sich nur die Abschnitte (eine oder zwei Spalten) und der Songtext – jeweils für sich."),
    tr("Lange Tabs im Querformat: Songs mit langen Tabs bekommen automatisch eine breite Spalte statt zwei, am PC stehen sie untereinander. Pro Song einstellbar im ··· → Darstellung → „Spalten in diesem Song“: Automatisch, 1 oder 2."),
    tr("Handy quer mit Songtext: genauso aufgeräumt – links die Griffe, in der Mitte die Abschnitte, rechts der Songtext. Alle drei Spalten fangen oben gleich an, enden über der Abschnittsleiste und scrollen jeweils für sich."),
    tr("Handy quer: Die Griffe stehen jetzt als schmale dritte Spalte links, untereinander und für sich scrollbar. So sind die beiden Akkord-Spalten so lang wie möglich. Der Raster-Knopf oben blendet die Griff-Spalte aus. Am PC ändert sich nichts."),
    tr("Handy quer: Die Seite selbst rutscht nicht mehr, gescrollt wird nur in den Spalten. Die eingeblendeten Griffe stehen fest über den Spalten statt darüber zu schweben. Abschnitte klappen nur noch beim Tippen auf den Namen zu, nicht mehr auf die ganze Leiste."),
    tr("Handy quer: „Abschnitte nebeneinander“ ist jetzt Standard. In Einstellungen → Darstellung → „PC und Querformat“ lassen sich PC und Handy quer getrennt einstellen."),
    tr("Handy quer mit „Abschnitte nebeneinander“: Die Spalten füllen gleich den ganzen Bildschirm, der Titel steht oben in der Leiste. Die Griffe holst du mit dem neuen Raster-Knopf oben ein und wieder weg."),
    tr("Einstellungen → Darstellung aufgeräumt: oben ein Beispiel-Song, der sofort zeigt, was du einstellst (Akkorde, Griffbilder, Schrift, Hell/Dunkel). Darunter Aussehen, Song-Ansicht, Beim Spielen, PC und Querformat, App."),
    tr("Neuer Song: Im „+“-Menü stehen jetzt alle Wege als Kacheln – Leer, Aus Text, Aus Foto, KI-Idee. Das Erstellen-Fenster ist in allen drei Arten gleich aufgebaut: oben Instrument, Titel und Künstler, dann die Quelle, die Vorschau erst, wenn es etwas zu sehen gibt."),
    tr("Abschnitte nebeneinander (PC, Querformat, ohne Songtext): jetzt wie Zeitungsspalten ohne Lücken – erst links runter, dann rechts weiter. Jede Spalte scrollt für sich; beim ersten Scrollen rutscht der Kopf weg, damit die Spalten den ganzen Bildschirm haben. Antippen blättert nur die Spalte weiter, die Abschnittsleiste springt in die richtige Spalte."),
    tr("Querformat: Akkorde stehen wieder untereinander wie hochkant (keine Spalten mit Pfeilen mehr). Neu in Einstellungen → Darstellung → „PC und Querformat“: „Abschnitte nebeneinander“ nutzt den Platz, wenn der Songtext aus ist – zwei Spalten."),
    tr("Ecken vereinheitlicht: Griffkarte, Notizen, Songtext und Kacheln haben jetzt dieselben 8 px Rundung wie die Abschnitte (vorher 10 px)."),
    tr("Neu: Zwei Elemente in einem Abschnitt nebeneinander, z. B. Akkorde links und Tab rechts. Beim Bearbeiten im ··· des Elements „Neben das vorige“ wählen. Gilt am PC und im Querformat, am Handy hochkant bleibt alles untereinander. Zurück mit „Wieder untereinander“."),
    tr("PC: Auch im Songtext rechts zeigt ein Klick die „weiter“-Linie über der Zeile, mit der es weitergeht."),
    tr("PC: Songtext springt beim Öffnen wirklich nicht mehr. Ursache war die Einblend-Animation der Karten, die die feste Spalte kurz verschoben hat. Ohne Songtext sind die Akkorde so breit wie mit Songtext."),
    tr("PC: Der Songtext daneben springt beim Öffnen eines Songs nicht mehr, er blendet an der richtigen Stelle ein. Ohne Songtext ist die Notizen-Box nur noch so breit wie nötig. Leertaste oder Bild ↓ blättert weiter wie ein Klick, mit „weiter“-Linie."),
    tr("Tab-Editor: Noten verschieben ohne „Auswahl“. Steht der Cursor auf einer Note, schieben die Pfeile in der oberen Leiste genau diese Note (liegt am Ziel schon eine, tauschen beide). −1/+1 ändert den Bund. „Auswahl“ brauchst du nur noch für mehrere Noten. Am PC: Alt + Pfeil."),
    tr("Umstellen auf Ukulele bzw. Gitarre geht jetzt auch „nur zum Spielen“: Der Song bleibt, wie er ist, oben steht „Nur Anzeige: Ukulele“ mit ×. Dauerhaft umstellen geht nur bei neuen, leeren Songs – sonst als neue Version, damit nichts verloren geht."),
    tr("Griff-Leiste: Wischen am Handy reagiert sofort (vorher oft erst nach langem Drücken). Am PC lässt sie sich mit dem Mausrad und durch Ziehen mit der Maus scrollen."),
    tr("Neu: Songs von Gitarre auf Ukulele umstellen und zurück (··· → „Auf Ukulele umstellen“). Entweder als neue Version, dann bleibt das Original erhalten, oder direkt im Song. Dazu neue Ukulele-Griffe: Dsus2, Dsus4, Asus2, Esus4, A7sus4, A5."),
    tr("Keine Klammern mehr bei Wiederholungen: „×4“ steht jetzt im Abschnittskopf neben dem Strumming, ohne Strumming an derselben Stelle. Hat ein Abschnitt mehrere Akkordfolgen, steht „×4“ oben neben dem Strumming der jeweiligen Folge."),
    tr("Auch in den Unterseiten der Einstellungen stehen die Aktionen jetzt als Kacheln oben: Backups (Als Datei, Per Mail, Importieren, Notfallpaket), Instrumente (Stimmgerät, Akkorde), Import & Export und Über Plekto."),
    tr("Einstellungen am Handy: Darstellung, Sync, Backups und Gelöscht stehen oben als Kacheln, wie in den Menüs. Ein roter Punkt auf „Backups“ heißt: Es ist Zeit für eine neue Backup-Datei."),
    tr("Die App startet jetzt standardmäßig mit 90 % App-Größe. Wer es größer mag, stellt unter Einstellungen → Darstellung → App-Größe wieder 100 % ein."),
    tr("Weniger Einstellungen: Akzentfarbe, Stil der Abschnittsköpfe, Schriftart und „Bereich oben“ sind jetzt fest so, wie die App am besten aussieht. Hell und Dunkel bleiben wählbar."),
    tr("Unter der Haube aufgeräumt: Die Hilfen beim Spielen haben eigene Dateien bekommen. An der Bedienung ändert sich nichts."),
    tr("Menüs sortiert: Beim Ansehen stehen Metronom, Stimmgerät, Transponieren und Teilen oben als Kacheln, darunter „Anzeige“. Beim Bearbeiten ist alles zu Tonart und Akkorden beisammen, Versionen stehen am Ende. In „Meine Songs“ liegen Backups und „Zuletzt gelöscht“ unter „Sicherung“."),
  ] },
  { v: '1.57', date: tr("Dezember 2026"), title: tr("Akkorde aufräumen"), items: [
    tr("Neu beim Bearbeiten unter „···“: „Akkorde aufräumen“. Lange Akkordreihen werden wie beim Import zu Mustern zusammengefasst, z. B. „G D Em C ×4“ plus abweichender Schluss. Läuft ohne KI und lässt sich mit ↶ rückgängig machen."),
    tr("Griffkarte, Notizen und Songtext haben jetzt dieselben Ecken wie die Abschnitte."),
    tr("Wird eine Akkordfolge mehrmals gespielt, fasst eine Klammer rechts alle Akkorde zusammen, und „×3“ sitzt mittig auf der Klammer – nicht mehr nur beim letzten Akkord."),
  ] },
  { v: '1.56', date: tr("Dezember 2026"), title: tr("Songtext am PC und quer daneben"), items: [
    tr("Am PC und auf großen Bildschirmen steht der Songtext rechts neben den Akkorden und scrollt für sich. So hast du beides gleichzeitig im Blick. Am Handy auch, wenn du es quer hältst; hochkant bleibt er unten."),
    tr("Handy quer: Kopf, Griffbilder und Abschnittsleiste sind flacher, Akkorde untereinander laufen in mehreren Spalten, und nichts liegt mehr unter der Notch."),
  ] },
  { v: '1.55', date: tr("Dezember 2026"), title: tr("Strumming für den ganzen Song"), items: [
    tr("Neu in den Details eines Songs: „Strumming“ für den ganzen Song, z. B. „D DU UDU“. Es steht in der Song-Ansicht oben unter dem Titel und automatisch in jedem Abschnitt. Trägst du in einem Abschnitt ein eigenes Strumming ein, gilt dort das eigene."),
  ] },
  { v: '1.54', date: tr("Dezember 2026"), title: tr("Sync nimmt automatisch die neuere Version"), items: [
    tr("Haben beide Geräte denselben Song geändert, nimmt der Sync jetzt ohne Rückfrage die neuere Version. Was nur auf einem Gerät geändert wurde, bleibt trotzdem erhalten. Am Ende haben beide Geräte denselben, neuesten Stand."),
    tr("Bei gelöschten Songs fragt Plekto weiterhin nach. Wer lieber selbst entscheidet: Sync → Optionen → „Neuere Version automatisch“ ausschalten."),
  ] },
  { v: '1.53', date: tr("Dezember 2026"), title: tr("Sehen, wie weit du im Abschnitt bist"), items: [
    tr("Bist du mitten in einem Abschnitt, hat der Name oben einen leichten Schatten und darunter einen Balken in der Farbe des Abschnitts. Der Balken zeigt, wie weit du schon bist. Am Anfang eines Abschnitts ist beides weg."),
  ] },
  { v: '1.52', date: tr("Dezember 2026"), title: tr("Notfall-Paket der ganzen App"), items: [
    tr("Neu unter Einstellungen → Backups: „App-Paket herunterladen (Notfall)“. Eine ZIP mit dem kompletten App-Code und deinem aktuellen Backup. Ist die Website einmal weg, entpackst du sie am PC und startest Plekto mit „Plekto starten.bat“."),
    tr("Das Paket wird nur auf Knopfdruck und nur mit Internet geladen (ca. 2 MB, am besten im WLAN). Im Offline-Speicher der App landet davon nichts."),
  ] },
  { v: '1.51', date: tr("Dezember 2026"), title: tr("Kompaktere Akkordblätter beim Import"), items: [
    tr("„Aus Text erstellen“ erkennt wiederkehrende Akkordmuster: Aus 30 Akkorden über dem Liedtext wird z. B. „G D Em C ×3“ und danach der abweichende Schluss."),
    tr("Im Songtext bleibt die Überschrift beim Scrollen oben stehen, und die Linie „weiter“ zeigt auch dort, wo es nach dem Blättern weitergeht."),
  ] },
  { v: '1.50', date: tr("Dezember 2026"), title: tr("Bessere Orientierung beim Spielen"), items: [
    tr("Der Name des Abschnitts (Verse, Chorus …) bleibt beim Scrollen oben stehen, bis die ganze Karte vorbei ist. So weißt du immer, wo du gerade bist."),
    tr("Nach dem Blättern per Tippen zeigt eine gestrichelte Linie mit „weiter“ kurz an, bis wohin du vorher gelesen hast."),
  ] },
  { v: '1.49', date: tr("Dezember 2026"), title: tr("Antippen blättert weiter"), items: [
    tr("Beim Spielen reicht ein Tipp irgendwo in den Song, auch auf einen Tab oder eine lange Akkordliste: Plekto blättert eine Seite weiter. Ist ein Abschnitt zu Ende, rückt der nächste nach oben. Das gilt auch für den Songtext unten."),
    tr("Dafür öffnet ein Tipp auf einen Akkordnamen nicht mehr das große Griffbild. Das geht weiter über die Griffbilder oben. Ausschalten kannst du das Blättern unter „···“ → Darstellung & Tonart."),
  ] },
  { v: '1.48', date: tr("Dezember 2026"), title: tr("Bessere Suche und Songtext auf Wunsch"), items: [
    tr("Die Suche versteht Stichwörter: „Gitarre“, „Ukulele“, „Capo“ (auch „Capo 2“ oder „ohne Capo“), „Favoriten“, „Tabs“, „Songtext“ sowie deine Schlagworte und Ordner. Kombinieren geht auch, z. B. „Oasis Capo“. Beim Suchen erscheinen darunter Chips zum Antippen."),
    tr("Treffer sind jetzt sinnvoll sortiert: Titel, die mit dem Suchwort anfangen, stehen oben. Ein einzelner Buchstabe findet nur noch Titel und Künstler, die damit anfangen. Umlaute und ein kleiner Tippfehler sind egal."),
    tr("Neu in den Details eines Songs: „Songtext anzeigen“. Der Text wird aus dem Internet geladen (LRCLIB, ohne KI) und steht ganz unten unter den Abschnitten. Er wird nicht im Song oder im Backup gespeichert. Schnell ein- und ausblenden geht auch im Menü „···“ beim Ansehen."),
    tr("Akkorde eingeben: Die Akkord-Knöpfe springen nicht mehr. Ein benutzter Akkord bleibt an seinem Platz, so tippst du nicht mehr daneben."),
    tr("Ein leerer Abschnitt zeigt direkt „+ Akkorde“ – ein Tipp und du gibst Akkorde ein. Tab und Notiz stehen klein daneben."),
    tr("Beim Bearbeiten stehen „+ Version“ und „+ Schlagwort“ in einer Zeile, damit die Akkorde weiter oben beginnen."),
  ] },
  { v: '1.47', date: tr("November 2026"), title: tr("KI stabiler, Video-Prompt und lange Videos"), items: [
    tr("Die KI bricht seltener ab: Ist Gemini kurz überlastet, die Verbindung weg oder das Minutenlimit erreicht, versucht Plekto es automatisch noch einmal – bei Überlastung zur Not mit Gemini Flash-Lite. Wechselst du während der Anfrage kurz die App, macht Plekto danach weiter."),
    tr("Auch lange YouTube-Videos lassen sich jetzt auswerten. Ist ein Video zu lang für das Kontingent, schaut die KI automatisch weniger Bilder pro Sekunde an – der Ton bleibt vollständig."),
    tr("Neu unter „Ohne Schlüssel“: „Video-Prompt kopieren“. Damit wertet Gemini ein YouTube-Tutorial oder ein Video aus – Akkorde, Griffe, Anschläge, Riffs und Tipps mit Zeitangabe. Die Antwort fügst du wie gewohnt ein.")
  ] },
  { v: '1.46', date: tr("November 2026"), title: tr("Sorell heißt jetzt Plekto"), items: [
    tr("Neuer Name, sonst bleibt alles gleich: Deine Songs, Griffe, Einstellungen und Backups sind unverändert da. Alte Backup-Dateien und Song-Links funktionieren weiter."),
    tr("Beim ersten Start ist die App jetzt hell. Automatisch oder Dunkel kannst du unter Einstellungen → Darstellung wählen."),
  ] },
  { v: '1.45', date: tr("November 2026"), title: tr("Plekto auf Englisch"), items: [
    tr("Plekto gibt es jetzt auch auf Englisch: Einstellungen → „Sprache · Language“. Beim ersten Start fragt die App, welche Sprache du möchtest."),
    tr("Auf Englisch antwortet auch der KI-Assistent auf Englisch, und der Prompt für ChatGPT, Gemini oder Claude ist englisch."),
  ] },
  { v: '1.44', date: tr("November 2026"), title: tr("Backup per Mail"), items: [
    tr("Neu unter Einstellungen → Backups: „Backup per Mail senden“. Einmal deine Adresse hinterlegen, dann erstellt Plekto das Backup und öffnet das Teilen-Menü mit der Datei – „Mail“ wählen, Betreff und Text sind schon ausgefüllt. So liegt dein Backup in deinem Postfach und ist überall abrufbar."),
    tr("Wahlweise klein (ohne Fotos & Aufnahmen) oder komplett. Ist die Datei für viele Mail-Anbieter zu groß, sagt Plekto das vorher. Der bisherige Weg „Backup als Datei sichern“ bleibt unverändert."),
  ] },
  { v: '1.43', date: tr("November 2026"), title: tr("Schlagworte, Versionen und Songs per Link"), items: [
    tr("Schlagworte: Ein Song kann mehrere haben, z. B. „Lagerfeuer“ und „Zupfen“, zusätzlich zum Ordner. Setzen im Menü eines Songs oder beim Bearbeiten unter dem Titel. Filtern unter „Ordner“ bzw. am PC in der Seitenleiste."),
    tr("Versionen: „Neue Version …“ legt eine Fassung desselben Songs an, z. B. „Capo 2“ oder „vereinfacht“. In der Liste steht der Song nur einmal, im Song wechselst du oben zwischen den Fassungen."),
    tr("Teilen → „Als Link“: Der Song steckt komplett im Link. Wer ihn öffnet, bekommt die übliche Import-Vorschau – ohne Datei und ohne Konto."),
    tr("Der Prompt für ChatGPT, Gemini oder Claude passt jetzt genau zum gewählten Instrument."),
  ] },
  { v: '1.42', date: tr("November 2026"), title: tr("Fotos auswerten ohne eigenen Schlüssel"), items: [
    tr("Neu unter „Song erstellen“ → „Foto & Video“: „Prompt kopieren“. Der Prompt passt genau zum gewählten Instrument, Gitarre oder Ukulele. Gib ihn zusammen mit deinem Foto an ChatGPT, Gemini oder Claude und füge die Antwort mit „Antwort einfügen“ ein. Plekto macht daraus den Song mit Akkordfolgen, Anschlägen, Griffen und Tabs."),
    tr("Die Musiktheorie ist jetzt eine eigene Seite wie ein Song, mit Zurück-Pfeil oben links. Am PC bleibt die Seitenleiste daneben. Aus einem Song heraus geöffnet, kommst du danach wieder genau dorthin zurück, auch ins Bearbeiten."),
    tr("Neue Beispiel-Songs: Backseat, Don’t Look Back in Anger und Heart of Ice (Ukulele). Hinzufügen unter Einstellungen → „Beispiel-Songs hinzufügen“."),
  ] },
  { v: '1.38', date: tr("November 2026"), title: tr("Plekto am PC wird eine richtige Arbeitsfläche"), items: [
    tr("Am PC ist die Songliste jetzt eine Tabelle mit Instrument, Capo und Datum. Suche und „+“ stehen in der Seitenleiste, Filter im Menü „···“."),
    tr("Bearbeiten läuft am PC in zwei Spalten wie die Song-Ansicht."),
    tr("Tab-Editor am PC: Die Bildschirmtastatur lässt sich einklappen, getippt wird direkt auf der Tastatur."),
    tr("Hauptaktionen wie „Fertig“ und „+“ sind wieder kräftig, Weiß markiert nur noch die Auswahl. Die Filter auf der Startseite liegen in einem gemeinsamen Umschalter."),
    tr("Bearbeiten: Foto, Aufnahme und „+ Abschnitt“ liegen in einer gemeinsamen Leiste. In der Musiktheorie sind die Griffbilder größer."),
    tr("Behoben: Die Kopfzeile verwischte auf dem iPhone den Titel."),
  ] },
  { v: '1.37', date: tr("November 2026"), title: tr("Plekto fühlt sich an wie eine App"), items: [
    tr("Die Markierung gleitet: In der Abschnittsleiste, bei den Filtern und in allen Umschaltern wandert sie zum neuen Eintrag."),
    tr("Knöpfe und Zeilen geben beim Drücken nach und federn zurück. Fenster, Schalter und das Auf- und Zuklappen der Abschnitte laufen weich. Mit „Bewegung reduzieren“ im System bleibt es bei kurzen Überblendungen."),
    tr("Bearbeiten: Foto, Aufnahme und „+ Abschnitt“ schweben unten. Das Menü „···“ eines Blocks erscheint erst, wenn du ihn antippst, und öffnet auch durch langes Drücken."),
    tr("„×2“ steht jetzt direkt hinter dem letzten Akkord. Tabs nutzen beim Bearbeiten die ganze Breite."),
    tr("Am PC ist die Seitenleiste auch auf der Startseite da, mit Alle, Favoriten, Ordnern und Setlisten. Abschnitte laufen zeilenweise in zwei Spalten, Griffbilder sind größer."),
    tr("Gefüllte Knöpfe sind wieder deckend, Glas gibt es nur noch dort, wo Inhalt dahinter durchläuft."),
    tr("Griffbilder zeigen überall einheitliche Punkte ohne Fingerzahlen, auch im PDF. Im Griff-Editor wählst du jetzt zwischen Punkt und Barré."),
    tr("Ruhigere Bewegungen, und am PC öffnen die Einstellungen als schwebendes Fenster."),
    tr("Ruhiger Hintergrund ohne Farbverlauf. Im hellen Modus sind die Knöpfe jetzt weiß."),
  ] },
  { v: '1.36', date: tr("November 2026"), title: tr("Plekto wird kompakter und gläsern"), items: [
    tr("Das Plekto-Design hat jetzt dieselben Größen und Abstände wie das klassische Design. So passt mehr auf den Bildschirm."),
    tr("Mehr Liquid Glass: Karten, Knöpfe, Leisten und Menüs sind durchscheinend, der Inhalt läuft unter Kopfzeile und Leisten sichtbar durch."),
    tr("Die Griffleiste im Song kommt ohne die Überschrift „Akkorde“ aus."),
  ] },
  { v: '1.35', date: tr("November 2026"), title: tr("Plekto sieht neu aus"), items: [
    tr("Die ganze App hat ein neues Design: schlicht, viel Weißraum, schwarz-weiß, eigene Schriften, Akkorde und Tabs in Monospace. Hell und Dunkel wie gewohnt."),
    tr("Das bisherige Design ist nicht weg: Unter Einstellungen → Darstellung → Design kannst du jederzeit auf „Klassisch“ zurückschalten."),
    tr("In der Songliste öffnest du das Menü eines Songs jetzt durch langes Drücken. Alle Funktionen sind geblieben."),
    tr("Im Song stehen Favorit und Bearbeiten direkt oben rechts."),
  ] },
  { v: '1.34', date: tr("November 2026"), title: tr("Ein neues App-Symbol"), items: [
    tr("Neues App-Symbol: ein Plektrum aus weißen Balken auf orangem Grund. Die Auswahl unter Einstellungen → Darstellung entfällt, es gibt nur noch dieses eine."),
    tr("Das Orange des Symbols findet sich jetzt auch in der App: beim Plus unten, bei den Ordnern, den Favoriten-Sternen, kleinen Links, dem Metronom und bei „Fertig“ im Bearbeiten-Modus."),
    tr("Die dunklen Knöpfe sind jetzt leichter und leicht durchscheinend."),
    tr("Tab-Editor aufgeräumt: Akkorde in einer eigenen Zeile, Techniken und Anschlag in einem Raster, links die Zahlen, rechts die Pfeile als Kreuz. Alle Funktionen sind geblieben."),
    tr("Neu unter Einstellungen → Darstellung: App-Größe, damit kannst du die ganze App verkleinern oder vergrößern. Backups enthalten jetzt alle Einstellungen, auch solche, die bisher nur auf dem Gerät lagen."),
    tr("iOS übernimmt ein Symbol nur beim Hinzufügen zum Home-Bildschirm. Eine neu hinzugefügte App startet leer: Sichere vorher unbedingt ein Backup und spiele es danach wieder ein."),
  ] },
  { v: '1.33', date: tr("November 2026"), title: tr("Neues App-Symbol"), items: [
    tr("Neues App-Symbol mit Plektrum und Saiten, zur Wahl stehen Schwarz, Metall, Rauch und Glas: unter Einstellungen → Darstellung → App-Symbol."),
    tr("iOS übernimmt ein Symbol nur beim Hinzufügen zum Home-Bildschirm. Eine neu hinzugefügte App startet leer: Sichere vorher unbedingt ein Backup und spiele es danach wieder ein."),
  ] },
  { v: '1.32', date: tr("November 2026"), title: tr("1, 4, 5: in der Box bleiben"), items: [
    tr("Neuer Tab „Box“ in der Musiktheorie: ein Griffmuster der Moll-Pentatonik, in dem die Töne 1, 4 und 5 markiert sind. Dazu ihre Lage, die passenden Akkorde und ein Übungsweg, für Gitarre und Ukulele. Aus einem Song heraus startet er in dessen Tonart."),
  ] },
  { v: '1.31', date: tr("November 2026"), title: tr("Alle Abschnitte und Griffe auf einen Blick"), items: [
    tr("Akkorde stehen jetzt standardmäßig untereinander. Unter Einstellungen → Darstellung kannst du wieder „Nebeneinander“ wählen, einzelne Songs abweichend im Song unter ••• → Darstellung & Tonart."),
    tr("Abschnitts-Leiste: Alle Abschnitte sind immer gleichzeitig zu sehen, seitliches Wischen entfällt. Passen die Namen nicht, stehen dort Kürzel wie St1, Ch oder Br, bei sehr vielen Abschnitten gibt es eine zweite Reihe. So springst du mit einem Tipp vom Ende zum Anfang."),
    tr("Fixierte Griffe brechen jetzt um und werden so weit kleiner, dass alle gleichzeitig zu sehen sind. Antippen zeigt einen Griff weiterhin groß."),
    tr("Vereinfacht anzeigen: Unter ••• → Darstellung & Tonart lassen sich die Akkorde jetzt auch nur für die Anzeige vereinfachen, zusammen mit einer anderen Tonart oder einem anderen Capo. Dort schlägt Plekto auch einen Capo vor, wenn der Song damit leichter zu greifen ist."),
    tr("Wurde ein Song transponiert oder vereinfacht, steht das jetzt in seinen Angaben, zum Beispiel „Transponiert +2 · Vereinfacht“, auch im PDF und beim Teilen als Text. Das gilt auch, solange du es nur anzeigst, und für Akkorde aus KI-Vorschlägen."),
    tr("Nur-Anzeige: Akkorde ohne hinterlegten Griff fehlen nicht mehr in der Griffleiste, dort steht jetzt „kein Griff“."),
    tr("Musiktheorie erklärt deinen Song: Öffnest du sie im Song, zeigt der neue Bereich „Song“ die Tonart, jeden Abschnitt in Stufen (I, V, vi, IV), was jeder Akkord tut und die Solo-Töne am Griffbrett."),
    tr("Musiktheorie für die Ukulele: Tonleitern lassen sich jetzt auch hier einzeln als Griff-Positionen zeigen, und unter „Akkorde“ gibt es Barré- und Powerchords mit A- und G-Form."),
  ] },
  { v: '1.30', date: tr("November 2026"), title: tr("Richtige Tonnamen, mehr Platz beim Spielen"), items: [
    tr("Akkorde nebeneinander: Eine Folge steht jetzt platzsparend in einer Zeile. Unter Einstellungen → Darstellung kannst du wieder „Untereinander“ wählen, einzelne Songs abweichend im Song unter ••• → Darstellung & Tonart."),
    tr("Abschnitte schneller wechseln: In der Leiste unten ist jeder Abschnitt direkt antippbar, der aktuelle ist markiert und rückt in die Mitte. Weite Sprünge gehen sofort."),
    tr("Transponieren nimmt jetzt die Tabs mit: Bünde und Akkordnamen rücken mit. Passt ein Tab nicht mehr aufs Griffbrett, wandert er um eine Oktave. Abschaltbar."),
    tr("Nur anzeigen: Unter ••• → Darstellung & Tonart siehst du den Song in einer anderen Tonart oder mit anderem Capo, ohne ihn zu ändern."),
    tr("Metronom: im Song unter •••, mit Tempo antippen. Die Taktart kommt aus dem Song."),
    tr("Tabs wachsen mit der Textgröße. Der Anschlag über den Akkorden ist besser zu sehen. Im Querformat bleibt mehr Platz für den Song."),
    tr("Akkorde ohne Griff erscheinen als „Griff fehlt“, ein Tipp legt ihn an."),
    tr("Schrift: Unter Einstellungen → Darstellung gibt es jetzt Gemischt (Überschriften in der Systemschrift, Texte in Serif), System und Serif."),
    tr("Musiktheorie korrigiert: Töne heißen jetzt richtig (C E♭ G statt C D♯ G, C♯m statt D♭m, E♯ in F♯-Dur), die Andalusische Folge endet auf Dur, „Blue Note“ steht nur noch beim Blues."),
    tr("Musiktheorie übersichtlicher: feste Grundton-Knöpfe, erst das Griffbrett und dann die Erklärung, Tabellen eingeklappt. Neu: Solo je Abschnitt und, mit Capo, Umschalten zwischen gegriffener und klingender Tonart. Moll steht im Text als „Bm“, damit es nicht mit B♭ verwechselt wird."),
    tr("Weniger Text: Hilfen in den Editoren stehen nur beim ersten Mal da, danach hinter „?“. Viele Hinweise sind kürzer."),
    tr("Behoben: Im Tab-Editor hängt das h für Hammer-on nicht mehr vom Tempo ab. Akkorde in der Akkordfolge reagieren jetzt auch auf Mausklicks. Der Backup-Hinweis verdeckt die Menütaste nicht mehr, die Stimmung im Stimmgerät wird nicht mehr abgeschnitten, und graue Texte sind im hellen Modus besser lesbar."),
  ] },
  { v: '1.29', date: tr("November 2026"), title: tr("Neuer Sync, einheitliches Design"), items: [
    tr("Sync: Geräte einmal per Code koppeln, danach reicht ein Tipp auf „Mit iPad synchronisieren“. Auf dem anderen Gerät muss nur Einstellungen → Sync geöffnet sein. Beim ersten Mal auf dem neuen Stand vergleicht Plekto alles einmal gründlich."),
    tr("Sync versteht jetzt, wer was geändert hat: Hat nur ein Gerät etwas geändert, wird es übernommen. Haben beide am selben Song gearbeitet, werden Titel, Favorit, Ordner und jeder Abschnitt einzeln zusammengeführt. Du wirst nur gefragt, wenn beide denselben Teil verschieden geändert haben. Auch Löschungen kommen jetzt auf dem anderen Gerät an."),
    tr("Zuletzt gelöscht: Gelöschte Songs bleiben 30 Tage wiederherstellbar, und direkt nach dem Löschen gibt es „Rückgängig“. Du findest sie im Menü ••• der Startseite und in den Einstellungen."),
    tr("Beim Spielen: Griffe und Akkorde öffnen sich mit einem einfachen Tipp groß. Die Abschnitts-Leiste ist neu: große Pfeile für voriger und nächster Abschnitt, in der Mitte der aktuelle mit „Weiter: Chorus“. Ein Tipp darauf zeigt alle Abschnitte. In Setlisten sitzt das Blättern zwischen Songs in derselben Leiste."),
    tr("Plekto merkt sich, wo du warst: Die Songliste bleibt beim Zurückkommen an ihrer Stelle, ein Song öffnet dort, wo du aufgehört hast."),
    tr("Teilen als Text oder ChordPro: im Song unter ••• → Teilen, zum Beispiel für die Band."),
    tr("Tab-Editor im Querformat: Tab links, Tasten rechts."),
    tr("Startseite: Ordner als Pillen, mehr Platz für Songs, in den Zeilen Tonart und Capo statt der Uhrzeit."),
    tr("Einheitliches Design nach den Apple-Richtlinien: Bedienelemente stehen jetzt immer in der Systemschrift, Songtitel und Texte in deiner gewählten Schrift. Einstellungen und Backups sind aufgeräumt, Unterseiten gleiten von rechts herein."),
    tr("Behoben: Anschläge und Akkordnamen im Tab gingen beim Import und Wiederherstellen von Backups verloren."),
  ] },
  { v: '1.28', date: tr("November 2026"), title: tr("Akkorde und Anschlag im Tab"), items: [
    tr("Tab-Editor: Über den Zifferntasten steht jetzt eine Akkordleiste – zuerst die Griffe deines Songs, dann gängige Akkorde, mit „…“ die ganze Bibliothek. Antippen setzt den Akkord als Spalte, sein Name steht über dem Tab."),
    tr("Anschlag im Tab: „⊓ ab“ und „V auf“ setzen einen senkrechten Pfeil neben den Akkord (Abschlag zeigt nach oben – von der tiefen Saite unten zur hohen oben), darunter ⊓ bzw. V. Der Griff muss nur einmal im Tab stehen: Anschläge an leeren Stellen schlagen ihn erneut an – z. B. G antippen, dann ab, ab, auf, auf, ab, auf. Beim Abspielen klingt das geschrammt, im PDF steht es mit. ⌫ entfernt einen Anschlag."),
    tr("Rhythmus ist jetzt eine Taste: Sie zeigt den Notenwert der Position, Antippen öffnet die Auswahl (Halbe bis Sechzehntel, automatisch, entfernen)."),
  ] },
  { v: '1.27', date: tr("November 2026"), title: tr("Soli und Akkorde verstehen"), items: [
    tr("Solo über deinen Song: Unter „Tonleitern“ schlägt Plekto die passende Pentatonik vor. Tippe einen Akkord an – seine Zieltöne (Grundton, Terz, Quinte) leuchten, Akkordtöne außerhalb der Tonleiter sind gestrichelt."),
    tr("Geborgte Akkorde: Unter „Tonarten“ steht bei jedem Akkord deines Songs, ob er zur Tonart gehört, geborgt ist (z. B. ♭VII aus Moll) oder eine Zwischendominante ist. Im Quintenzirkel sind sie gestrichelt markiert."),
    tr("Neu „Akkorde“: Akkord-Baukasten mit Formeln (1 3 5, 1 ♭3 5 …), alle Akkordtöne am Hals, Barré- und Powerchords mit E- und A-Form."),
    tr("Alle Modi (Lydisch bis Lokrisch) und „Alle Töne“ am Griffbrett, Töne der Tonart, Capo-Tabelle und CAGED-Tabelle „Form verschieben“."),
    tr("iPad und PC: Abschnitte nebeneinander oder untereinander – einstellbar unter Einstellungen → Darstellung."),
    tr("Griffe zeichnen ohne Namen: Gibt es den gezeichneten Griff schon (z. B. Am), schlägt Plekto ihn vor – „Am verwenden“ übernimmt ihn, ohne einen neuen Griff anzulegen. So kannst du einen neuen Song mit „+ Griff“ beginnen; die Griffe werden dann in den Abschnitten zuerst vorgeschlagen."),
    tr("Akkordfolgen lassen sich benennen (z. B. „Teil A“, „Übergang“) – praktisch, wenn ein Abschnitt mehrere Folgen hat. Beim Bearbeiten im Menü ••• der Akkordfolge → „Benennen …“."),
  ] },
  { v: '1.26', date: tr("November 2026"), title: tr("Musiktheorie"), items: [
    tr("Neu: Musiktheorie – im Song unter ••• → „Tonart & Musiktheorie“ (mit der Tonart deines Songs) oder auf der Startseite unter •••."),
    tr("Quintenzirkel zum Antippen: zeigt die Akkorde einer Tonart als Griffbilder (I–vii°), typische Akkordfolgen („+“ übernimmt sie in den Song) und einen Capo-Rechner, welche leichten Griffe mit welchem Capo passen."),
    tr("Die Tonart deines Songs wird aus den Akkorden erkannt – mit Capo auch, wie er klingt."),
    tr("Tonleitern auf dem Griffbrett: Pentatonik, Blues, Dur, Moll, Modi – mit Stufen oder Tönen, auf der Gitarre auch einzeln als Positionen 1–5."),
    tr("CAGED: die fünf Griffformen jedes Dur- und Moll-Akkords am Hals, für Gitarre und Ukulele."),
  ] },
  { v: '1.25', date: tr("November 2026"), title: tr("Import aus Dateien, aufgeräumtes KI-Menü"), items: [
    tr("Dateien öffnen: ChordPro (.cho, .chopro, .pro), OnSong, Text – auch mehrere auf einmal, jede wird ein eigener Song. Griffe aus ChordPro ({define: …}) werden als eigene Griffe übernommen."),
    tr("Von Ultimate Guitar kopierter Text wird zum Akkord-Sheet: je Abschnitt die Akkordfolge (Wiederholungen als ×2), ohne Liedtext. Griff-Listen wie „G 320033“ werden eigene Griffe des Songs, wenn sie vom Standard abweichen. Liedtext gibt es auf Wunsch unter Optionen."),
    tr("PDFs (Akkordblätter, Songbooks) liest die KI unter „Foto & Video“ aus."),
    tr("Neuer Song / KI-Idee aufgeräumt: erst das Instrument, dann wählen, was entstehen soll (Akkorde, Riff/Tab, ganzer Song, Anschlag), Beschreibung mit Beispielen zum Antippen."),
    tr("Synchronisieren steht jetzt ganz oben in den Einstellungen."),
  ] },
  { v: '1.24', date: tr("November 2026"), title: tr("Besser auf dem iPad"), items: [
    tr("iPad quer: Die Songliste steht links neben dem geöffneten Song – wie bei Apple Notizen. Mit Suche, antippen wechselt direkt den Song. Ein- und ausblenden mit dem Listen-Knopf oben links."),
    tr("Auf dem iPad sind Schrift, Griffbilder und Tabs größer."),
    tr("Zwei Spalten wie in einer Zeitung: links der Reihe nach von oben nach unten, dann rechts weiter – beide Spalten etwa gleich lang, auch mit Seitenleiste, sobald der Platz reicht."),
    tr("Abschnitte mit langem Tab (z. B. Solos) stehen immer über die volle Breite, damit der Tab nicht so klein wird wie am Handy."),
  ] },
  { v: '1.23', date: tr("November 2026"), title: tr("Tabs abspielen, iPad-Ansicht, Let Ring"), items: [
    tr("Tabs abspielen: „Abspielen“ neben jedem Tab. Ein Cursor läuft mit, Tempo aus dem Song, langsamer/schneller (25 % bis 150 %) und Schleife. Hammer-ons, Slides, Bends, Vibrato, Palm Mute und Dead Notes sind zu hören."),
    tr("Im Tab-Editor spielt ▶ ab dem Cursor – mit „Auswahl“ die markierte Stelle in Schleife."),
    tr("iPad quer und PC: Beim Spielen stehen die Abschnitte in zwei Spalten nebeneinander."),
    tr("Neue Technik „Let Ring“ (Taste L.R.): Töne ausklingen lassen, wird über dem Tab angezeigt, im PDF gedruckt und beim Abspielen berücksichtigt."),
    tr("Tipp: Ist kein Ton zu hören, den Stummschalter am iPhone prüfen."),
  ] },
  { v: '1.22', date: tr("Oktober 2026"), title: tr("Rhythmus im Tab"), items: [
    tr("Unter Tabs können jetzt Notenhälse mit Balken stehen – wie in Noten: Viertel, Achtel (ein Balken), Sechzehntel (zwei Balken), Halbe."),
    tr("Tab-Editor: neue Reihe „Rhythmus“. Position wählen und 1/2, 1/4, 1/8 oder 1/16 tippen – danach springt der Cursor zur nächsten Note. Mit „Auswahl“ für mehrere Noten auf einmal."),
    tr("„Auto“ setzt die Notenwerte des Takts aus den Abständen der Noten; für den ganzen Tab unter •••."),
    tr("Der Rhythmus erscheint auch im PDF."),
  ] },
  { v: '1.21', date: tr("Oktober 2026"), title: tr("Noten verschieben, Suche repariert"), items: [
    tr("Tab-Editor: Noten gedrückt halten und an die richtige Stelle ziehen – auf eine andere Saite oder Position. Mit „Auswahl“ verschiebst du mehrere Noten auf einmal. Liegt am Ziel schon eine Note, tauschen beide den Platz."),
    tr("Die Suche in der Songliste bricht nicht mehr nach jedem Buchstaben ab."),
    tr("Browser-Gesten sind aus: kein Zoomen, kein Ziehen zum Neuladen, kein Wischen für Vor/Zurück, kein Kontextmenü bei langem Drücken."),
  ] },
  { v: '1.20', date: tr("Oktober 2026"), title: tr("Nur ausgewählte Songs synchronisieren"), items: [
    tr("Beim Synchronisieren stellst du pro Gerät ein, was gesendet wird: alles, nur ausgewählte Songs oder nichts (nur empfangen)."),
    tr("Direkt senden: in der Mehrfachauswahl „An anderes Gerät senden …“, bei einem Song unter Teilen → „An anderes Gerät (Sync)“."),
    tr("Mitgesendet werden die Tabs, eigenen Griffe und auf Wunsch Fotos und Aufnahmen dieser Songs."),
    tr("Die Abschnitts-Leiste beim Spielen zeigt jetzt immer alle Abschnitte auf einmal (bei vielen in mehreren Reihen) – kein Wischen mehr."),
  ] },
  { v: '1.19', date: tr("Oktober 2026"), title: tr("Tabs übersichtlich, schneller schreiben"), items: [
    tr("Beim Spielen: unten eine Leiste mit allen Abschnitten – antippen springt direkt dorthin. Abschaltbar unter ••• → Schrift- und Griffgröße."),
    tr("Lange Tabs brechen in Zeilen um, statt seitlich zu scrollen. Hammer-on, Pull-off und Slides sind deutlicher, darunter steht, was die Zeichen bedeuten."),
    tr("Die KI schreibt Tabs jetzt Note für Note statt als Textgrafik – dadurch verrutschen keine Töne mehr auf falsche Saiten oder Positionen."),
    tr("Tab-Editor: „Auto →“ springt nach jeder Note weiter, ganze Akkorde als Spalte einfügen, Tabs als Text bearbeiten oder aus dem Internet einfügen (unter •••)."),
    tr("Neuer Song: Gerüst mit einem Tipp (z. B. Verse · Chorus) oder alles als Text schreiben. „+ Abschnitt“ bietet „Wie Chorus“ an – Akkorde und Tabs werden übernommen, Strophen werden durchnummeriert."),
    tr("Versehentliches Zoomen mit zwei Fingern ist gesperrt."),
  ] },
  { v: '1.18', date: tr("Oktober 2026"), title: tr("Weniger Notizen, Backup-Hinweis"), items: [
    tr("Text-Import und KI setzen Hinweise als Funktion um statt als Notiz: „x2“ wird zur Wiederholung, „Chorus x2“, „Strophe 2 wie Strophe 1“, „Refrain wiederholen“ und „wie oben, aber gezupft“ übernehmen Akkorde und Tabs des Vorbilds."),
    tr("Tabs können wiederholt werden („2× spielen“) – im Menü des Tabs."),
    tr("Zeichenerklärungen und „Tab:“-Beschriftungen landen nicht mehr als Notiz, Capo und Tempo aus KI-Notizen kommen in ihre Felder."),
    tr("Backup-Erinnerung, sobald Songs in keiner Backup-Datei stecken. Vor dem Löschen der App: Hinweis in den Einstellungen."),
  ] },
  { v: '1.17', date: tr("Oktober 2026"), title: tr("Aufgeräumte Menüs und Vibration"), items: [
    tr("Das Menü im Song zeigt nur, was gerade passt: beim Ansehen Schriftgröße, Display, Stimmgerät, Transponieren und Teilen – beim Bearbeiten Details, Ergänzen, KI und Löschen."),
    tr("Alle Menüs mit Symbolen und kürzer; Seltenes (Teilen, Import) steckt in kleinen Untermenüs."),
    tr("Kurze Vibration beim Tippen auf Knöpfe, in Menüs und beim Doppeltipp auf Akkorde (iPhone ab iOS 18). Abschaltbar unter Einstellungen → Darstellung."),
    tr("Alte Notizen wie „Spielweise: …“ stehen jetzt als Anschlag über den Akkorden."),
  ] },
  { v: '1.16', date: tr("Oktober 2026"), title: tr("Übersichtlicher und mehr wie eine App"), items: [
    tr("Akkorde stehen immer untereinander – daneben, was bei jedem Akkord gespielt wird."),
    tr("Das eigene Anschlagmuster-Feld ist weg: Der Anschlag steht jetzt als Text über den Akkorden („DDU UDU“). Alte Songs wurden automatisch umgestellt, vorher wurde eine Sicherung angelegt."),
    tr("Wiederholungen je Akkord („×2“) sind ein eigenes Feld statt Text."),
    tr("KI und Text-Import nutzen alle Funktionen: Capo, Wiederholungen, Spielweise, Griffe und Tabs landen im passenden Feld."),
    tr("Aufgeräumte Kopfzeile: nur noch Zurück-Pfeil und ein Menü. Bearbeiten, Darstellung, Display anlassen und Stimmgerät findest du unter •••."),
    tr("Vom linken Rand nach rechts wischen führt zurück zur Songliste."),
    tr("Spürbares Feedback beim Tippen (iPhone ab iOS 18) und weichere Animationen."),
  ] },
  { v: '1.15', date: tr("Oktober 2026"), title: tr("Hit und Mute"), items: [
    tr("Neue Schläge „Hit“ (H) und „Mute“ (M/X)."),
  ] },
  { v: '1.14', date: tr("Oktober 2026"), title: tr("KI liest dein Notizbuch"), items: [
    tr("KI und Text-Import erkennen Spielweisen je Akkord und legen gezeichnete Griffe als eigene Griffe des Songs an."),
    tr("Griffe als Text: „Griff Abm: 4 3 4 2“."),
  ] },
  { v: '1.13', date: tr("Oktober 2026"), title: tr("Spielweise je Akkord"), items: [
    tr("Zu jedem Akkord kannst du notieren, wie er gespielt wird, z. B. „P(1,3,4) – P2“."),
  ] },
  { v: '1.12', date: tr("Oktober 2026"), title: tr("Akkordfolgen direkt bearbeiten"), items: [
    tr("Akkordfolge antippen: ersetzen, verschieben (auch per Ziehen), einfügen und entfernen – ohne extra Fenster."),
    tr("„+“ am Ende eines Abschnitts fügt Akkorde, Tab oder Notiz direkt ein."),
    tr("Doppeltipp auf einen Akkord zeigt das Griffbild groß."),
    tr("Fenster lassen sich nach unten wegwischen, Liquid-Glass-Optik, interaktive Einführung, helles App-Symbol."),
  ] },
];

// Auf Englisch nur die neueren Einträge (ab 1.38) – die ältere Versionsgeschichte gibt es nur auf Deutsch
const shownNews = () => (lang === 'en' ? NEWS.filter((n) => parseFloat(n.v) >= 1.38) : NEWS);

const newsItem = (n, items, latest) => h('section', { class: 'news-item' + (latest ? ' latest' : '') },
  h('div', { class: 'news-head' }, h('span', { class: 'news-v' }, tr("Version ") + n.v), h('span', { class: 'news-date' }, n.date)),
  h('h3', { class: 'news-title' }, n.title),
  h('ul', { class: 'news-list' }, items.map((t) => h('li', null, icon('check', 'small'), h('span', null, t)))));

const newsSheet = (body) => sheet({ title: tr("Neuigkeiten"), body, full: true, right: { label: tr("Fertig"), bold: true } });

export function openNews() {
  return newsSheet(h('div', { class: 'news' }, shownNews().map((n, i) => newsItem(n, n.items, i === 0))));
}

// Nach einem Update höchstens so viele Punkte zeigen, der Rest steht hinter „Alle Neuigkeiten“
const MAX_NEW = 5;

// Nur die neuen Punkte der aktuellen Version (die neuesten stehen vorn)
function openFreshNews(count) {
  const body = h('div', { class: 'news' }, newsItem(NEWS[0], NEWS[0].items.slice(0, count), true));
  const all = h('button', { class: 'btn', onClick: () => { all.remove(); body.replaceChildren(...shownNews().map((n, i) => newsItem(n, n.items, i === 0))); } }, tr("Alle Neuigkeiten"));
  body.append(all);
  return newsSheet(body);
}

// Einmal nach einem Update zeigen; bei der ersten Installation nur merken.
// Gemerkt wird auch die Zahl der gesehenen Punkte, damit sich spätere 1.59.x wieder melden.
export async function showNewsOnce(isFirstRun) {
  const { v, items } = NEWS[0];
  const seen = await db.getSetting('newsSeen', null);
  const count = seen === v ? await db.getSetting('newsCount', null) : 0;
  const fresh = count == null ? items.length : items.length - count; // ohne gemerkte Zahl: die neuesten zeigen
  if (seen === v && count === items.length) return;
  await db.setSetting('newsSeen', v);
  await db.setSetting('newsCount', items.length);
  if (fresh > 0 && (seen || !isFirstRun)) openFreshNews(Math.min(fresh, MAX_NEW));
}
