# Karte und Institutionenprofile

So sollen sich Karte und Profile auf `main` verhalten. Geplante Änderungen stehen in der [Roadmap](https://github.com/fabianvoss/Beteiligungsatlas-ffentliche-Fnanzinstitute/issues/1). Die [gemeinsame Platzregel](#platz-und-erreichbarkeit) ist am 31.12.2026 beschlossen, aber noch nicht vollständig umgesetzt und abgenommen. Die fachliche Grundlage steht in [ADR-0005](adr/0005-institutionen-und-kapitalstruktur.md).

## Auf der Karte

Der Atlas öffnet das gesamte erfasste Beziehungsnetz ohne Vorauswahl. Auf der Karte bleiben Titel, Suche, Navigation, Zoom, Hilfe und ein dezenter Zugang zum Datenstand. Die bisherige Fußzeile und die globale Quellenliste entfallen. Die Hilfe erklärt die Bedienung unabhängig vom aktuellen Datenbestand.

Ein Klick, ein Tipp oder ein Suchtreffer fokussiert die Institution. Unbeschriftete Sterne und Symbole zeigen beim Überfahren mit der Maus ihre Kurzbezeichnung, bei den einzeln anwählbaren auch beim Tastaturfokus. Die Kurzvorschau zeigt Kurzbezeichnung, gegebenenfalls den abweichenden vollständigen Namen, die Art der Institution und die Zahl ihrer Verbindungen. „Profil“ führt zum vollständigen Institutionenprofil. Belegte Kapitalquoten und festgelegte Anteile an einem Verband stehen an den jeweiligen Verbindungen. Mitgliedschaften ohne festgelegten Anteil tragen keinen Prozentwert. Die Farbe des Pfeils kennzeichnet die Beziehungsart. Beim Überfahren mit der Maus erscheinen die Beziehungsarten und die Richtung als Hinweis. Eine Linie oder Quote öffnet die zugehörigen Beziehungsdetails. Treuhandpfeile führen vom Treugeber zum Treuhänder.

Ein Tipp gilt für das, was beim Aufsetzen dort stand, auch wenn sich die Seite währenddessen verschiebt. Eine Linie ohne Zahl ist bei ausreichendem Platz auf ihrer ganzen Länge zu treffen, die Linien der Auswahl haben Vorrang. Bei Platzmangel gilt die [gemeinsame Platzregel](#platz-und-erreichbarkeit). Eine blasse Linie der Umgebung öffnet sich nur, wo sie allein liegt, damit ein Tipp daneben nichts öffnet.

Das Kreuz neben „Profil“ hebt nur die Auswahl auf, gleich wie viele Schritte davor liegen. Die Institution bleibt an derselben Stelle im Kartenausschnitt. Wo ihr Name Platz hat, bleibt er sichtbar. Bei nachgewiesenem Platzmangel bleibt ihr Stern sichtbar. Durch normales Heranzoomen werden Name und Symbol vollständig sichtbar, und ein Tipp wählt die richtige Institution. Die Zoomtiefe wird bei der Galaxie-Abnahme als Messwert protokolliert. [Aufheben der Auswahl](#herauszoomen) · [Galaxie-Abnahme](#himmel)

„Gesamtansicht“ und das Zeichen des Atlas im Kopf führen zum ganzen Netz. „Zurück“ geht einen Schritt, auch wenn zwischendurch Herauszoomen die Auswahl gelöst hat.

### Am Rechner

Das Netz samt Bedienung passt ohne Rollen in das Fenster eines Laptops (1264 × 585 px bei Full HD und 150 Prozent Skalierung).

- Der Kopf ist eine Zeile: Zeichen des Atlas, Suche, Hilfe. Bis 940 px Breite stehen die Schalter dort ohne Beschriftung.
- Darunter steht eine einzige weitere Zeile. Mit Auswahl enthält sie Zurück als Pfeil, Name, Art und Zahl der Verbindungen, die Ansicht, Profil und Kreuz, sonst Stichtag und Datenstand.
- Unten links öffnet der Filter eine schmale Spalte mit Zeichen, Farben und Anzahl je Institutionenart. Datenstand und Zoom stehen rechts unter dem Netz.
- Auf großen Bildschirmen wachsen Symbole und Schrift der Karte mit, ab 1500 × 800 px Kartenfläche und höchstens auf das Doppelte.

### Auf dem Handy

Bis 760 px Breite soll das Netz samt Bedienung auf einen Bildschirm passen, auch mit den Leisten des Browsers (393 × 663 px beim iPhone).

- Der Kopf ist eine Zeile: Zeichen des Atlas, Suche, Hilfe. Darunter steht eine einzige weitere Zeile. Mit Auswahl enthält sie Zurück, Name, die Ansicht, Profil und Kreuz, sonst Stichtag und Datenstand.
- Die Schalter im Kopf und in der Auswahlzeile zeigen Symbole. Ihr Name bleibt für Vorleseprogramme erhalten, die Hilfe erklärt sie.
- Das Zeichen für die Ansicht wechselt mit ihr. Bei „Einfluss“ und „Vermögen“ ist es farbig gefüllt, unter dem Namen der Institution steht dann die Ansicht und unter dem Netz der Hinweis.
- Zoomknöpfe gibt es nicht, dafür zwei Finger. „Gesamtansicht“ erscheint nur, wenn das Netz ohne Auswahl verschoben oder vergrößert ist.
- Der Filter öffnet ein flaches Feld am unteren Rand. Die Hilfe erklärt die Farben und einzelnen Zeichen.
- Der Hinweis auf den historischen Datenstand hat eine eigene Zeile unter dem Netz.
- Das Suchfeld hat 16 px Schrift, weil ein iPhone sonst beim Antippen in die Seite zoomt.

## Filter

Eine Wahl hebt alle Institutionen der gewählten Arten hervor. Direkt verbundene Institutionen bleiben zurückhaltend sichtbar, die übrigen verblassen an ihrem Platz. Sie bleiben antippbar und über die Suche erreichbar. Bei einer ausgewählten Institution oder einem geöffneten Weg ruht der Filter. In der Gesamtansicht gilt die Wahl wieder. „Alles aufheben“ ist am Filterknopf und im offenen Feld verfügbar.

## Anordnung

Die Karte ist ein Bild mit einer Kamera: Herangehen, Verschieben und Auswählen führen fließend durch dasselbe Netz. Im Code hat jede Entscheidung ein Modul ([ADR-0012](adr/0012-module-der-karte.md)):

- `src/open-sky.ts` entscheidet, wo jede Institution im Himmel steht, wie groß sie bei jedem Zoom ist und welche Seite für ihren Namen frei bleibt. Rechnet mit `sky.ts` (Lage), `stars.ts` (vom Stern zum Symbol), `closeup.ts` (wie nah man herankommt) und `spread.ts` (Platz zwischen Nachbarn).
- `src/selection.ts` entscheidet, wo Nachbarn, Umgebung und Weg um die Auswahl stehen. Rechnet mit `circle.ts` (Kreis), `around.ts` (Umgebung) und `way-layout.ts` (Weg).
- `src/camera.ts` entscheidet, wohin die Karte blickt, was beim Zoomen unter dem Finger bleibt und wann eine Auswahl verlassen oder wiedergefunden wird.
- `src/texts.ts` entscheidet, ob und wo ein Name oder eine Zahl steht.
- `src/paint.ts` entscheidet, wie das fertige Einzelbild aussieht und was darin ein- oder ausblendet.
- `src/touch.ts` entscheidet, was ein Tipp trifft und welche Schaltflächen über der Karte liegen.
- `src/picture.ts` ist der Ablauf: Es nimmt Eingaben an, führt Bildtakt und Übergänge, setzt aus allem das Einzelbild zusammen und sagt, wer einen Namen haben möchte.

Was das Einzelbild enthält, steht in `src/frame.ts`, was eine Linie sagt, in `src/lines.ts`. Welche Linien und Nachbarn eine Ansicht zeigt, bestimmt `src/surroundings.ts`, wie breit ein Text ist, misst `src/lettering.ts`. Wie groß ein Zeichen ist und wie viel Platz es mit seinem Namen darunter braucht, sagt `src/sizes.ts`, das keine Daten lädt.

### Platz und Erreichbarkeit

Gemeinsame Regel für Auswahl (auch Sternwolken) und Weg, in allen Ansichten und auf beiden Gerätegrößen; die bestehende Rangfolge und Erkundung des Himmels bleiben erhalten ([#159](https://github.com/fabianvoss/Beteiligungsatlas-ffentliche-Fnanzinstitute/issues/159), [#174](https://github.com/fabianvoss/Beteiligungsatlas-ffentliche-Fnanzinstitute/issues/174)).

- **Vollständig:** Jede zur Ansicht gehörende Institution bleibt als eigenes Zeichen oder bei Platzmangel als eigener Stern erkennbar. Jede Beziehung bleibt als eigenständige gerade Linie sichtbar, aus der Ferne gegebenenfalls nur angedeutet. Keine Bündel, keine verschwundenen Identitäten. Der ganze Weg bleibt beim Öffnen im Bild.
- **Vorrang:** Auswahl und tatsächliches Ziel eines Wegs zuerst, dann die für die Ansicht wichtigen Institutionen und Anteile. Wesentliche Anteile, insbesondere ab 5 %, haben Vorrang, keine Platzgarantie. Im Himmel entscheidet weiter die Zahl der Verbindungen, in den Wolken behalten kleine Arten zuerst Zeichen und Namen. Bestehende Kreisaufteilung, Rangfolge und Kartenstil bleiben erhalten.
- **Platz nutzen:** Vollständige Symbole, Namen und belegte Werte stehen bereits da, wo sie ohne Überschneidungen Platz haben. Nur konkreter Platzmangel rechtfertigt Sterne oder vorübergehend fehlende Namen, Zahlen und Linientreffer. Der Name der Auswahl bleibt in der Kopfzeile vollständig; auf der Karte dürfen Auswahl und Ziel bei nachgewiesenem Platzmangel erst aus der Nähe vollständig benannt sein. In gut passenden Netzen und Wegen bleibt die bisherige Darstellung.
- **Nähe:** Mit normalem Heranzoomen und nötigenfalls Schieben lässt sich jede Institution vollständig mit Symbol und echtem Namen sehen und einzeln auswählen; jede Beziehung mit ihrem exakten belegten Wert (bei ungeklärten Anteilen der fachlich richtige Hinweis) ist vollständig sichtbar und zuverlässig als genau diese Beziehung anzuwählen. Einzelne Sterne eines dichten Haufens dürfen sich in der Übersicht nicht zuverlässig treffen lassen; in der Nähe bleiben sie einzeln anwählbar. Eine Linie ist bei ausreichendem Platz schon in der Übersicht zu treffen. Überlagerungen dürfen auf verschiedenen erreichbaren Kamerastellungen aufgelöst werden; nicht alle Namen, Werte und Treffer müssen zugleich an einem einzigen Zoomanker ins Bild passen. Schieben und Zoomen allein ordnen das Netz nicht neu.
- **Abnahme:** In echten Browsern auf Desktop, Mobil und iPhone je Pflichtfall die sichtbaren Identitäten, Linien und Treffer der Vollsymbole bereits beim Öffnen prüfen; einzelne Stern-Treffer dichter Haufen werden beobachtet, sind aber erst in der Nähe zwingend. Bei fehlenden Details den tatsächlichen Platzmangel und den konkreten erreichbaren Zustand mit normaler Kamerabewegung nachweisen: vollständig sichtbare Beschriftung, exakter Wert und gerundeter physischer Treffer auf die richtige Beziehungs-ID. Reine Modellkoordinaten, ein verschwundener Hinweis oder eine behauptete spätere Erreichbarkeit genügen nicht. Fehlende, nicht erreichbare oder nicht gemessene Identitäten bleiben offen. Die Auswahl der Pflichtfälle folgt [#216](https://github.com/fabianvoss/Beteiligungsatlas-ffentliche-Fnanzinstitute/issues/216); der alte Vollkorpus bleibt diagnostisch. Fachliche Daten und die bestehenden Grenzen für Kamera, Form, Rückkehr und Einzelidentitäten bleiben unverändert.

Die Anordnung von Netz und Weg, der Platzgeber, das Einzelbild und der Berührungstreffer behalten ihre Schnittstellen und Aufgaben: Sie liefern nachweisbare Platzentscheidungen und die tatsächlichen sichtbaren Zeichen, Linien, Texte und Treffer. Die Browser-Abnahme misst diese am gerenderten Bild und seiner Kamera, nicht nur an einer berechneten Anordnung.

### Himmel

Die Gesamtansicht ist ein Sternenhimmel mit allen Institutionen. Ihre Lage folgt allen erfassten Verbindungen: Verbundene Institutionen ziehen sich an, wer nur eine Verbindung hat, umkreist seinen Knotenpunkt wie ein Planet. Sanft zieht dazu das Land des belegten Sitzes. Wer keinen belegten Sitz hat, etwa ein Zweckverband, folgt dem Land der Institutionen, mit denen er verbunden ist. Derselbe Bestand ergibt immer dasselbe Bild.

Je mehr Verbindungen, desto heller der Stern. Nebel liegt, wo viele Institutionen beieinanderstehen. Die Linien sind von fern zart und zeigen aus der Nähe Art und Richtung. Namen tragen anfangs nur die größten Knotenpunkte, soweit sie Platz haben.

Beim Herangehen vergrößert sich der Himmel wie ein Foto. Keine Institution rückt gegenüber einer anderen, und was unter dem Finger oder der Maus liegt, bleibt dort, auch wenn man ins Leere zoomt. Nur was fast aufeinander steht oder an den engsten Stellen keinen Platz für seinen Namen hat, rückt etwa um einen Pixel der Gesamtansicht beiseite, einmal und für jede Zoomstufe gleich. Herauszoomen endet immer mit dem ganzen Himmel in der Mitte.

Sterne wachsen dabei stufenlos zu Symbolen, wichtige Knotenpunkte zuerst. Ein Symbol wird nie größer, als der Platz zu wichtigeren Nachbarn erlaubt. Wo es eng ist, bleibt die Institution ein Stern, verschwindet aber nie. Beim Herangehen wird kein Symbol wieder kleiner. Neben Knotenpunkten bleibt Platz für ihren Namen frei, bis dahin warten die Sterne dort mit dem Wachsen. Ein Knotenpunkt wird selbst erst zum Symbol, wo sein Name neben wichtigeren Platz hat. Namen erscheinen nach Wichtigkeit, wo Platz ist, und verdecken einander nicht. Ganz nah hat auch an der dichtesten Stelle jede Institution Symbol und Namen; wie nah das ist, berechnet die Karte aus dem Bestand. Lange Namen stehen dann über oder unter dem Symbol, damit der Bildrand sie nicht abschneidet. Das gilt auch bei 2.000 Institutionen.

Für die Abnahme am tatsächlichen Bestand wird zuerst die vollständige Darstellung der Galaxie geprüft. An vorab festgelegten dichten Stellen sind der vollständig sichtbare Name, das Symbol und der Tipp auf die richtige Institution mit normalen Zoom- und Schiebegesten nachzuweisen. Die Kamera behält dabei ihren nachvollziehbaren Bezug zum Kartenort. Die gemessene Zoomtiefe wird protokolliert. [Entscheidung vom 01.01.2027 in #236](https://github.com/fabianvoss/Beteiligungsatlas-ffentliche-Fnanzinstitute/issues/236)

Anteile stehen ab dem Vierfachen der Gesamtansicht auf höchstens zehn Linien nahe der Bildmitte, wenn mindestens ein Ende der Linie im Bild ist. Beim Erkunden des Himmels und durch Auswählen einer Institution bleiben die einzelnen Beziehungen erreichbar; für die ausgewählten Netze gilt die [gemeinsame Platzregel](#platz-und-erreichbarkeit). Kleine Netze wie der historische Bestand zeigen Symbole, Namen und Anteile von Anfang an.

### Auswahl

Um die Auswahl stehen ihre Nachbarn auf einem geteilten Kreis, Eigentümer oben, Beteiligungen unten. Beide Hälften haben für jede Art der Institution einen Abschnitt, darin geht es nach Anteil und Name. Die Reihenfolge hängt nur von diesen Angaben ab. Neue Daten an anderer Stelle ändern sie also nicht. Bei vielen Nachbarn hat der Kreis mehrere Reihen. Das gilt in „Unmittelbar“, „Einfluss“ und „Vermögen“ gleich.

Wenn Zeichen und Beschriftungen in der gemessenen Kreisöffnung nicht genügend Platz haben, können gleichartige Nachbarn als Sternwolke erscheinen. Die Aufschrift nennt ihre Anzahl und Art, solange keine Namen oder Beziehungshinweise den Platz brauchen. Jeder Stern ist einzeln auswählbar. Seine Linie bleibt gerade und wird aus der Nähe deutlicher. Beim Heranzoomen erscheinen zuerst das Zeichen und dann der Name. Nahe Beziehungen lassen sich am sichtbaren Strich oder an ihrer Beschriftung gezielt öffnen. Beim Herauszoomen geht die Auswahl in die Gesamtansicht über, in der ihre Nachbarn weiter leuchten.

Der Anteil steht unter dem Namen des Nachbarn, sonst auf der Linie. Reicht der Platz nicht, gelten für Namen, Sterne und Linien die [gemeinsame Platzregel](#platz-und-erreichbarkeit) und die bisherige Rangfolge der Anteile. Ein Hinweis unter dem Netz sagt das und nennt das Profil. Jede Linie ist auch ohne sichtbare Zahl bei ausreichendem Platz direkt, sonst aus der Nähe zuverlässig erreichbar und nennt Vorleseprogrammen ihren Wert.

Namen stehen neben, über oder unter ihrem Symbol, wo Platz ist. Kein Name ragt aus dem Bild, keine Linie läuft durch einen Namen oder eine Zahl. Die Browser-Abnahme nach [#216](https://github.com/fabianvoss/Beteiligungsatlas-ffentliche-Fnanzinstitute/issues/216) prüft das am tatsächlichen Bestand; der vollständige Korpus bleibt diagnostisch ausführbar.

### Umgebung

Alle übrigen Institutionen stehen von Anfang an blass um die Auswahl, jede genau einmal und nie auf Namen oder Zahlen. Was durch Verschieben oder Herangehen in die Mitte kommt, wird deutlich und zeigt Symbol, Namen und Anteile. Das Netz passt sich dabei fließend an, ordnet sich aber nie um eine andere Institution. Das geschieht nur mit einer neuen Auswahl durch Tipp oder Suche.

### Herauszoomen

Beim Herauszoomen gleiten alle Institutionen an ihren Platz im immer gleichen Himmel. Für den Fokus und den [Weg](#weg) gilt dieselbe Regel:

- **Licht.** Im Himmel leuchten die Institutionen und Linien der Auswahl nur noch etwas heller. Kurz vor der ganzen Ansicht ist sie aufgehoben.
- **Anderswo heran.** Stehen die Institutionen schon an ihrem Platz im Himmel, löst Herangehen an anderer Stelle die Auswahl, auch wenn nicht ganz herausgezoomt war. Was unter dem Finger oder der Maus liegt, bleibt dort, und die Karte zeigt dort das normale Netz.
- **An der Auswahl heran.** Wer an der ausgewählten Institution herangeht, hat die Auswahl wieder, beim Weg den ganzen Weg. An den übrigen Institutionen des Wegs gilt das nicht, soweit sie im Himmel deutlich getrennt davon stehen.
- **Kleine Bewegungen.** Ein wenig heraus und wieder heran löst nichts, solange das Netz noch nicht in den Himmel übergegangen ist. Schieben löst nie etwas.

„Zurück“ führt auch danach wieder zur Auswahl. Mausrad und Knöpfe zoomen gleitend, zwei Finger unmittelbar.

„Auswahl aufheben“ behält die Stelle im Kartenausschnitt und den relativen Zoom. Wo der vollständige Name Platz hat, bleibt er sichtbar. Bei nachgewiesenem Platzmangel reicht zunächst der sichtbar gemalte Stern derselben Institution an dieser Stelle. Normales Heranzoomen zeigt ihr vollständiges Symbol und ihren lesbaren Namen. Ein Tipp auf die Institution wählt sie dann wieder einzeln aus. Die Browser-Abnahme prüft den erhaltenen Ausschnitt, den Platzmangel und den exakten Treffer beim tatsächlichen Tipp. [Entscheidung vom 01.01.2027 in #236](https://github.com/fabianvoss/Beteiligungsatlas-ffentliche-Fnanzinstitute/issues/236)

Die Karte hat keinen Gruppierungsmodus. Land Niedersachsen und HanBG bleiben einzeln auffindbar und auswählbar.

## Einfluss und Vermögen

Mit einer Institution im Fokus steht in der Zeile über der Karte ein Knopf, der der Reihe nach zwischen „Unmittelbar“, „Einfluss“ und „Vermögen“ durchschaltet. Er steht nur, wo sich eine der beiden berechneten Ansichten in Institutionen oder Werten von der unmittelbaren unterscheidet; entfallende Mitgliedschaften allein zählen nicht. Auch eine alleinige Trägerschaft allein zählt nicht: Sie steht unmittelbar als „Trägerschaft“ und in den Ansichten mit 100 %. Er nennt die Ansicht am Rechner als Beschriftung, für Vorleseprogramme immer als „Ansicht: …“, am Handy unter dem Namen der Institution. Die Regeln und ihre Gründe stehen in [ADR-0009](adr/0009-einfluss-und-vermoegen.md).

Der Hinweis zur berechneten Ansicht nennt ausgeblendete Institutionen („Ohne BayernLB Holding AG.“) und erklärt die Quoten. Er steht neben dem Ansichtsknopf oder in schmalen Fenstern unter dem Netz. Bei vorhandenen Sonderquoten öffnet „Besondere Quoten“ das Blatt mit diesem Hinweis und den gesonderten Quoten samt Nachweisen. Ab drei Namen heißt es „Ohne … und 2 weitere.“, bei zwei langen Namen „Ohne … und eine weitere.“

- **Einfluss.** Mehr als 50 % an einer Gesellschaft: Deren Anteile zählen voll. Das Land Niedersachsen steht so mit 58,11 % an der NORD/LB, die Brandkasse Hannover mit 90 % an der Öffentlichen Leben Oldenburg. Das gilt auch für Anteile an Regionalverbänden: Der Landkreis Osnabrück steht mit den 2,44 % seiner beiden Kreissparkassen am SVN.
- **Vermögen.** Die Anteile werden durchgerechnet, bei der Öffentlichen Leben Oldenburg 72 % für die Brandkasse Hannover.
- **Wechselseitige Beteiligungen.** „Vermögen“ rechnet einen Kreis zu Ende: Was eine Institution über andere an sich selbst hält, verteilt sich im Verhältnis der Anteile auf die übrigen Eigentümer. Die Helaba hält so 7,77 % an sich selbst, das Land Hessen steht deshalb mit 32,61 % statt 30,07 % an ihr. Ein Eigentümer im Kreis, dort der SGVHT, steht ohne den Teil, der zur Institution zurückführt. Alle Eigentümer ergeben so zusammen 100 %, wenn kein Anteil fehlt. „Mindestens“ steht am Kreis nur, wo ein Anteil nicht belegt oder nicht eindeutig zuzurechnen ist. Ein Kreis ohne bekannten Eigentümer außerhalb bleibt „offen“. Die Regeln stehen in [ADR-0011](adr/0011-wechselseitige-beteiligungen.md).
- **Eigentümer und Beteiligungen.** Beide stehen gemeinsam um die Auswahl. Im aktuellen Datenstand wird der belegte Teil einer Verbandsbeteiligung in „Vermögen“ über den Verband weitergerechnet. Der Rest für unbekannte Halter bleibt beim Verband. „Unmittelbar“ zeigt die erfassten Mitgliedschaften. „Besondere Quoten“ zeigt gesonderte rechtliche oder gemeldete Gesamtquoten und ihre Nachweise. [ADR-0013](adr/0013-regionalverbaende-durchrechnen.md)
- **Träger ohne Anteil** bleiben mit „offen“ stehen. Mitgliedschaften ohne Anteil und Komplementärstellungen ohne Anteil erscheinen nicht. Unselbstständige Einheiten wie die Berliner Sparkasse stehen ohne „offen“, weil an ihnen keine Anteile bestehen können.
- **Treuhand.** Der Anteil steht beim Treugeber, auch wenn dieser ein Sammelknoten ist wie der Sparkassenstützungsfonds. Hat ein Treuhänder mehrere einzeln erfasste Treugeber, bleibt der Anteil bei ihm. An der Zahl steht kein Vermerk, die Linie behält Farbe und Strichart der Treuhand. Weg, Rechenweg und der zugängliche Name der Linie nennen den Treuhänder.
- **Linien.** Deutlich sind nur die Linien zur gewählten Institution. Durchgezogen ist ein unmittelbarer Anteil, gestrichelt einer, der ganz oder teilweise über Zwischenstufen läuft, gepunktet eine zum Stichtag nicht belegte Beteiligung. Die Hilfe erklärt die Linienarten.
- **Zahlen.** Zusätze sind „mindestens“ und „inkl. zugerechneter“. Ohne belegten Teil steht dort „offen“.
- **Vollständiger Bestand.** Die berechneten Ansichten verwenden alle für die Beteiligungsrechnung maßgeblichen Beziehungen des Bestands. Die Art einer Beziehung bleibt an ihrer Farbe und im Nachweis erkennbar.

Die gewählte Ansicht bleibt bei Fokuswechsel und „Zurück“ erhalten. Nur wenn „Zurück“ zu einem Weg führt, steht wieder die Ansicht, aus der er stammt. Die Gesamtansicht bleibt unberührt. Beim Zurückschalten und Verlassen stehen alle Institutionen wieder an ihrem vorigen Platz.

### Weg

In „Einfluss“ und „Vermögen“ öffnet ein Tipp auf Linie, Wert oder Institution den Weg in der Karte. Sie fährt so weit heraus, dass der ganze Weg zu sehen ist. Seine Institutionen gleiten in die Reihenfolge der Schritte und leuchten, das übrige Netz bleibt blass dahinter und macht dem Weg Platz.

- **Reihenfolge.** Jeder Schritt führt am Handy nach unten und am Rechner nach rechts, auch in verzweigten Wegen. Linien laufen kurz und kreuzen sich nur, wo es nicht anders geht.
- **Schritte.** Jede Linie ist ein einzelner Schritt mit seinem eigenen Anteil, durchgezogen wie in der unmittelbaren Ansicht. Eine Treuhand hat keine Zahl, ein nicht belegter Schritt heißt „offen“. Ein Tipp auf Linie oder Zahl öffnet die Beziehung.
- **Platz.** Lange und verzweigte Wege nehmen mehr Raum in der Karte ein, die Schrift bleibt gleich groß. Bei Extremwegen hat der ganze sichtbare Weg Vorrang. Zwischenstationen können als einzeln anwählbare Sterne erscheinen; Auswahl und Ziel haben Vorrang. Namen, Symbole, Anteile und Treffer folgen der [gemeinsamen Platzregel](#platz-und-erreichbarkeit). Ein Hinweis macht fehlende Namen oder Zahlen kenntlich; Herangehen und nötigenfalls Schieben zeigen sie vollständig. Schieben ordnet nichts neu und wählt nichts.
- **Ergebnis.** Unten auf der Karte steht, was der Weg für dieses Paar ergibt, daneben „Rechenweg“ oder „Beziehung“. Führt der Weg über einen Kreis, sagt ein Satz darüber, welchen Anteil eine Institution an sich selbst hält. Der Weg hält sich beim Öffnen darüber. Liegt später etwas darunter, öffnet ein Tipp dort nichts, Schieben und Zoomen gehen weiter.
- **Weitergehen.** Ein Tipp auf eine Institution des Wegs wählt sie aus und zeigt ihr Netz. „Zurück“ führt wieder zum Weg, an dieselbe Stelle und in dieselbe Ansicht, ein weiteres „Zurück“ ins unveränderte Netz davor.
- **Verlassen.** Der Weg löst sich beim [Herauszoomen](#herauszoomen) wie der Fokus. Zurück kommt er, wo man an der ausgewählten Institution herangeht, auch nach „Gesamtansicht“, und mit „Zurück“. Eine andere Ansicht schließt den Weg.

Die Browser-Abnahme nach [#216](https://github.com/fabianvoss/Beteiligungsatlas-ffentliche-Fnanzinstitute/issues/216) prüft, dass der Weg beim Öffnen vollständig über dem Ergebnis steht, nichts sich überdeckt, kein Schritt durch einen fremden Namen oder Anteil läuft, jede Institution sichtbar und einzeln zu treffen ist und jede Linie sichtbar bleibt. Bei Platzmangel werden fehlende Details und Linientreffer je Identität in tatsächlich erreichbaren Nahstellungen nachgewiesen. Code: `src/way-layout.ts` (Reihenfolge), `src/selection.ts` (der Weg im Netz), `src/lines.ts` und `src/paint.ts` (Linien, Zahlen und Zeichnung), `src/way.tsx` (Ergebnis und Rechenweg).

„Rechenweg“ öffnet ein eigenes Blatt, bei „Einfluss“ mit der 50-%-Regel und dem Grund, warum etwas zählt oder nicht, bei „Vermögen“ mit der Berechnung. Weicht bei „Vermögen“ der Rechenweg von der Zahl im Netz ab, weil ein Teil dort bei einem anderen Endpunkt steht, sagt der Weg das. Bei einem Eigentümer im Kreis nennt der Rechenweg zuerst die Zahl im Netz und warum sie unter seiner Quote liegt. Mit der Aktivierung von ADR-0013 unterscheidet der Rechenweg zudem den im Netz ausgewiesenen unbekannten Halterrest von der vollen rechtlichen Beteiligung des Verbandes. Bei Einfluss nennt er belegte gesetzliche Stimmrechte, ausdrücklich qualifizierte Gruppenquoten und enthaltene bzw. möglicherweise überlappende Einzelquoten getrennt. Festgelegte Brüche stehen mit ihrem gerundeten Prozentwert („7/18 (38,89 %)“).

Eine Linie ohne Anteil öffnet die Beziehung. Ein Tipp auf die Institution dahinter zeigt auch bei „offen“ den Weg, von dort führt „Beziehung“ weiter. Mit der Tastatur führt der Weg vom Knopf „Rechenweg“ zu den Institutionen und dann zu den Zahlen. Erst danach kommt, was blass dahinter steht. Escape schließt erst das Blatt, dann den Weg.

## Datenstand und Abdeckung

„Datenstand und Abdeckung“ zeigt Recherchestand, erfassten Bestand, die datierten Soll-Ist-Abgleiche und Abgrenzungen für die Länder, Landesbank-Konzerne und Regionalverbandsfunktionen und die Abdeckung je Land. Der Berliner Sonderfall zählt als Regionalverbandsfunktion.

Jedes der 16 Länder lässt sich einzeln aufklappen. Zugeklappt stehen dort die Zahlen der Abdeckungsstände und gegebenenfalls „Landesbankzuständigkeit offen“. Aufgeklappt folgen der Zugang zum Profil des Landes, die zugeordneten Institutionen mit Rolle, Abdeckungsstatus und Fundstellen der Zuordnung und der Abdeckungsstatus nach Untersuchungsgruppe und Beziehungsart mit Prüfbereich, Erläuterung und Nachweisen. Eine länderübergreifende Landesbank oder ein Regionalverband verwendet in allen Ländern dieselbe Kennung. Die regionalen Zuordnungen bilden keine eigenen Kanten im Netz. Historische Referenzfälle bleiben in ihrem damaligen Rechercheumfang verfügbar. Code: `src/coverage.tsx`.

## Im Profil

Das Profil öffnet sich auf dem Desktop seitlich neben der sichtbaren Karte und auf dem Smartphone bildschirmfüllend. Alle Institutionen verwenden denselben Aufbau. Aus den erfassten Angaben ergeben sich die relevanten Abschnitte für Stammdaten, Träger, Kapitalstruktur, eigene Beteiligungen und weitere Beziehungen.

Die Kapitalstruktur zeigt die Einzelanteile am Kapital der ausgewählten Institution. Zusammengefasste Kapitalanteile stehen ergänzend mit Rechenweg und Nachweisen dabei. So erscheint „Niedersachsen gesamt“ bei der Kapitalstruktur der NORD/LB. Im Profil der HanBG gehört ihr Anteil an der NORD/LB unter „Eigene Beteiligungen“.

Legt ein Verband feste Anteile seiner Mitglieder fest, steht an der Stelle der Kapitalstruktur der Abschnitt „Anteile am Zweckverband“, bei anderen Verbänden „Anteile am Verband“. Er zeigt Ringdiagramm und Tabelle ohne Beträge. Fehlt ein Anteil, bleibt nur die Tabelle mit „offen“. Ein Hinweis erklärt, wofür der Anteil gilt und dass Stimmen davon abweichen können.

## Berechnete Beteiligung

Die Berechnung öffnet sich über den Rechenweg in „Vermögen“ oder aus der Liste „Mittelbare Beteiligungen“ im Profil. Ausgangs- und Zielinstitution stehen damit fest, frei wählen lassen sie sich nicht. Das Ergebnis trennt den unmittelbaren, den mittelbaren und den gesamten Anteil. Der Rechenweg nennt jeden Pfad mit Beträgen oder veröffentlichten Quoten, Bezugsgröße und Nachweisen. Bei jedem Schritt steht, ob er eine Kapitalquote, ein Anteil am Zweckverband oder eine alleinige Trägerschaft ist. Exakte Beträge gehen ungerundet ein, gerundet wird erst das Ergebnis.

- **Verbandsanteil und alleinige Trägerschaft.** Beide sind genau, auch wenn ein Verband Brüche wie 7/18 festlegt. Profil und Rechenweg nennen dann den Bruch und den gerundeten Prozentwert, die Linie nur Prozent. Eine Trägerschaft zählt nur mit 100 %, wenn die Belege einen einzigen Träger nennen und am Ziel keine Kapitalbeteiligung erfasst ist. Mehrere Träger ohne Quoten ergeben keinen Prozentwert. Ist an einem Ziel Kapital erfasst, zählt allein das Kapital. Das steht dann auch bei der Trägerschaft und im Ergebnis. Fehlt ein Verbandsanteil, bleibt das Ergebnis offen und nennt die Lücke.
- **Veröffentlichte Zusammenfassung.** Sie steht neben der berechneten Summe und wird nicht addiert. Sind Einzelanteile ihrer Mitglieder offen, tritt sie in der Gesamtsumme an deren Stelle. Voraussetzung ist, dass alle Mitglieder der Ausgangsinstitution in gleicher Höhe zuzurechnen sind. Ein Gruppenwert, der die Ausgangsinstitution enthält und sich nicht aufteilen lässt, erscheint mit diesem Hinweis. Widerspricht er den belegten Einzelanteilen, ersetzt er sie nicht. Das Ergebnis und das Profil nennen den Widerspruch.
- **Offene Gesamtsumme.** Eine offene Quote, eine nicht belegte Beteiligung, ein Quellenkonflikt zur Beteiligung oder zur Bezugsgröße, eine ungeklärte Überschneidung oder eine wechselseitige Beteiligung, die sich wegen eines solchen Anteils nicht zu Ende rechnen lässt, lässt die Gesamtsumme offen. Das Ergebnis nennt den Grund, der belegte Teil steht als Mindestwert im Vordergrund. Der betroffene Schritt ist im Rechenweg farbig als „Offene Stelle“ hervorgehoben. „Im Rechenweg zeigen“ springt dorthin. Sind mehrere Beteiligungen nicht belegt, führt jeder Name zu seinem Schritt. Unabhängige Pfade behalten ihre Beträge und Nachweise.
- **Wechselseitige Beteiligung.** Der Pfad steht einmal, geteilt durch das, was ohne den Eigenanteil übrig bleibt: „30,07 % ÷ (100 % − 7,77 %) ≈ 32,61 %“. Ein Satz nennt den Eigenanteil. Der unmittelbare Anteil bleibt die Quote, das Übrige zählt als mittelbar. Gesucht ist hier, was der Beteiligte an anderen hält. Steht er selbst im Kreis, gibt es darin deshalb keinen Weg zurück zu ihm, und es bleibt bei seinen Quoten.
- **Zugerechnete Anteile.** Eine veröffentlichte Quote kann Anteile anderer enthalten, die dem Beteiligten nur zugerechnet sind, etwa SVBW an der LBBW. Das Ergebnis heißt dann „Gesamt, einschließlich zugerechneter Anteile“, der unmittelbare Anteil ist „nicht gesondert veröffentlicht“. Listen und daraus berechnete Ergebnisse tragen denselben Hinweis. Für Institutionen, die am Halter der Quote beteiligt sind, bleibt die Gesamtsumme offen.
- **Quoten von ungeklärtem Umfang.** Bei manchen Quoten ist nicht belegt, ob sie mittelbare Anteile schon enthalten. Gibt es keinen weiteren Pfad, gilt die Quote. Andernfalls bleibt die Gesamtsumme offen. Als Mindestwert zählt entweder die Quote oder das, was die Pfade daneben belegen, je nachdem, was höher ist.
- **Belegte unmittelbare und mittelbare Anteile.** Die L-Bank hält unmittelbar 10,00 % an der BWK. Mit dem belegten Weg über Landesbeteiligungen BW und LBBW sind es in „Vermögen“ gerundet 10,75 %. [Belege zur Beteiligungsrechnung](wiki/beteiligungsrechnung.md)
- **Gerundete Quoten.** Liegt für eine Beteiligung nur eine veröffentlichte Prozentzahl vor, ist das Ergebnis nur so genau wie diese Angabe. In einer Formel steht „≈“ statt „=“, sobald gerundet wird. Beträgt die Unschärfe mehr als 0,05 Prozentpunkte, nennt das Ergebnis die Spanne. Hält ein Beteiligter allein das gesamte, vollständig erfasste Kapital, steht dort genau „100 %“. Eine Summe über 100 % aus gerundeten Quoten wird erklärt.
- **Institutionelle Verbindungen.** Wege, die etwa über eine Mitgliedschaft ohne festgelegten Anteil oder über Treuhand führen, stehen in einem eigenen Abschnitt. Aus ihnen folgt kein Kapitalanteil.
- **Grenzen.** Sind die Beteiligten auf dem Weg zum Ziel noch nicht vollständig erfasst, heißt das Ergebnis „Gesamt, soweit erfasst“. Die betroffenen Institutionen lassen sich darunter aufklappen. Über sie können weitere mittelbare Anteile bestehen. Eine alleinige Trägerschaft gilt nicht als Lücke. Ob daneben jemand Kapital hält und das nicht erfasst ist, steht in einem eigenen aufklappbaren Satz.
- **Einordnungen und Treuhand.** Die Einordnung einer Beteiligung steht am jeweiligen Schritt, ein vollständiges Ergebnis verweist darauf. Handelt ein Beteiligter nach einer erfassten Treuhandbeziehung für einen anderen, weist die Berechnung auf die ungeklärte wirtschaftliche Zuordnung hin. Ist die gewählte Institution unabhängig davon am Ziel beteiligt, steht der Hinweis nur bei den institutionellen Verbindungen. Im Profil und in der Liste wird der Anteil dem Treugeber nicht angerechnet, nur die Ansichten „Einfluss“ und „Vermögen“ zählen ihn dort. Rechnet man den Anteil des Treugebers an demselben Ziel, steht er dort unter „Über Treuhänder“ und führt zur Rechnung des Treuhänders. Das setzt eine eigene Kapitalkette des Treugebers zum Ziel voraus.

## Zwischen Profilen und Karte wechseln

Verlinkte Institutionsnamen öffnen das jeweilige Profil. „Zurück“ im Detailfenster führt zum vorherigen Inhalt. So lässt sich von der HanBG über die NORD/LB zum Land Niedersachsen und wieder zurück navigieren, während der Kartenausschnitt erhalten bleibt.

Schließen kehrt zum unveränderten Kartenausschnitt mit dem bisherigen Fokus zurück. „Auf Karte zeigen“ fokussiert ausdrücklich die gerade betrachtete Institution im Netz. „Zurück“ auf der Karte stellt den vorherigen Fokus samt Ausschnitt wieder her.

## Nachweise und Datenlücken

Nachweise lassen sich direkt bei der jeweiligen Angabe, Beziehung oder Berechnung aufklappen. Fundstellen und Belegauszüge bleiben offline lesbar. Ein zusammengefasster Kapitalanteil weist die veröffentlichte Quote und die Berechnung aus den Einzelbeträgen getrennt aus.

Der Datenstand öffnet eine Übersicht über Recherchefortschritt und Abdeckung. Der fachliche Stichtag bleibt vom Stand der Recherche unterscheidbar. Nicht zutreffende Abschnitte entfallen. Für noch nicht recherchierte Bereiche genügt ein kurzer Hinweis. Konkrete offene Fragen stehen bei der betroffenen Institution oder Beziehung, etwa die ungeklärten Weisungsrechte bei FIDES Gamma und FIDES Delta. Fehlende Angaben lassen keinen Schluss auf eine Quote von null oder das Fehlen einer Beziehung zu.

## Beträge, Quoten und mehrere Rollen

Bei vollständiger, belegter und widerspruchsfreier Kapitalstruktur zeigt das Profil Ringdiagramm und Tabelle. Mit centgenauen, gegen die belegte Bezugsgröße abgestimmten Kapitalbeträgen richten sich die Segmente nach diesen Beträgen. Sind sämtliche Kapitalquoten belegt und unter Berücksichtigung der quellenseitigen Rundung abgestimmt, kann die Kapitalstruktur auch bei offenen Beträgen als Ring erscheinen. Die Beschriftung weist die gerundeten Quoten und ihre veröffentlichte bzw. berechnete Summe aus. Bei einer Teilerhebung, fehlenden Quoten oder einem Quellenkonflikt zeigt die Tabelle die belegten Angaben und kennzeichnet offene Werte.

Eine Linie kann sowohl eine Trägerschaft als auch eine Kapitalbeteiligung in derselben Richtung darstellen. Die Details unterscheiden beide Rollen und ihre Rechtsgrundlagen. Eine Trägerschaft allein begründet keine Kapitalquote, auch die alleinige nicht, die in der Rechnung mit 100 % zählt.

## Abnahme

Die neun Institutionen des ersten Datenstands bleiben mit ihren Belegen erhalten. Ein zusätzlicher Testbestand mit zwei Banken, einem gemeinsamen Kapitalgeber, einer mehrstufigen Beteiligung und einer isolierten Institution prüft die Unabhängigkeit vom Referenzfall. Synthetische Daten bleiben außerhalb der Veröffentlichung. Die lokale Einzeldatei und die Veröffentlichung auf GitHub Pages durchlaufen dieselben Bedienabläufe auf Desktop- und Handybreite.
