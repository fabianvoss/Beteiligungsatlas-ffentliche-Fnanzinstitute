# Dichte Netze

Den aktuellen Stand beschreibt [Karte und Profile](../karte-und-profile.md#anordnung). _Spalten, Ringe und `src/dense.ts` sind seit #102 abgelöst, die Einträge dazu überholt._ Die Erfahrungen zum Messen gelten weiter.

## 2026-12-24: Spalten statt vollem Ring (#74)

Stand `09adbf6`, Code in `src/dense.ts`.

- Am Handy war ein Ring ab etwa 16 Nachbarn unlesbar, auch mit versetzten Zahlen ist dort kein Platz für Namen und Werte nebeneinander. Deshalb stehen die Nachbarn in Spalten und die Zahl unter dem Namen.
- Reichen die Spalten nicht, etwa beim SVN am Handy, stehen nur die Symbole geordnet auf Ringen. Die Ansicht weist auf Vergrößern und Profil hin.
- Netze mit wenigen Nachbarn behalten den Ring.

## 2026-12-24: Spalten schon bei weniger Nachbarn (#48, #65)

Stand `8e9bb36`; die Grenzen stehen in `src/dense.ts`.

- Seit diesem Tag beginnen Spalten am Handy ab 9 statt 10 Nachbarn. Mit mittelbaren Beteiligungen beginnen sie am Handy ab 7 und am Rechner ab 11. Auf dem Ring waren bei 9 Nachbarn Namen abgeschnitten, beim SVBW (7) passten die Zahlen nur knapp: lokal grün, in der CI rot.
- Für die unmittelbare Ansicht wurde die Grenze 7 verworfen: In Spalten fehlen die Linien zwischen Nachbarn, beim Land Niedersachsen etwa HanBG → NORD/LB.
- Eine aufwendigere Platzsuche für volle Ringe wurde verworfen. Wo der Platz nur knapp reicht, entscheidet die Schriftbreite des Geräts.

## Erfahrungen

Alle vom 2026-12-24.

- Neue Institutionen ändern die Zahl der Nachbarn. Tests dürfen keine feste Zahl für dichte Netze voraussetzen.
- Lesbarkeit mit den gerenderten Rechtecken über **alle** Institutionen messen, in beiden Zuständen des Buttons: Name, Zahl, Symbol, Bildrand, Legende und die Mitte jeder Antippstelle. Einzelbeispiele übersehen kleine Netze mit langen Namen. `tests/dense-network.spec.ts` prüft eine Auswahl.
- Vom Netz ragt bei niedrigen Fenstern der untere Teil unter den Rand, weil die Karte eine Mindesthöhe hat. Das gilt für Ringe und Spalten.
- Jede Datenerweiterung verschiebt das Gesamtlayout und damit die Reihenfolge auf den Ringen, auch bei nicht betroffenen Institutionen (#48: Land Niedersachsen). Sitzt eine Zahl zwischen zwei Namen fest, braucht es eine zweite Runde Namen und Zahlen. Browsertests, die auf eine Linie tippen, brauchen Abstand zu Buttons.
- Knappe Fälle findet eine Messung mit etwas breiterer Schrift (`letter-spacing: 0.25px`).

## 24.12.2026: Neue Daten verschieben Positionen (#51)

Stand `4665675`. Neue Institutionen ändern das Gesamtlayout und damit die Lage der Nachbarn in fokussierten Netzen. Zwei Regeln kamen dazu: In dichten Netzen rechnet die Namensplatzierung für das fokussierte Symbol mit dessen eigener Größe, und Namen lassen die Mitte kurzer Linien zwischen zwei Nachbarn frei, damit sie anwählbar bleiben. Die Zählwerte in `tests/holdings.spec.ts` wachsen mit jeder belegten Beteiligung.

## 24.12.2026: Hohe Karten in vollen Spalten (#88)

Stand `e44de38`, `src/dense.ts`. Mit 21 Nachbarn fiel das Netz der NORD/LB am Rechner auf Ringe zurück, weil eine zweizeilige Karte höher als der Zeilenabstand war. Spalten werden jetzt nur verworfen, wenn sich übereinanderstehende Karten derselben Spalte berühren oder eine Karte aus dem Bild ragt.

## 24.12.2026: Längere Linien zwischen Nachbarn (#89)

Stand `8e5d402`, `src/network.tsx`. Nach neuen Daten lag im Netz der HanBG am Handy die Linie Land Niedersachsen → NORD/LB waagerecht zwischen zwei Namen. Lokal blieb ein schmaler Rest zum Antippen, mit den Schriften der CI keiner. Die Regel aus #51 gilt deshalb bis 320 statt 160 Pixel Linienlänge. Die CI nutzt einen neueren Chromium-Stand und andere Schriften als die Sitzungsumgebung; knappe Stellen fallen dort zuerst auf. (Überholt: [Cloud-Umgebung](cloud-umgebung.md), Einträge zum Setup-Skript und zu `ubuntu-24.04`.)

Zurückgestellt sind eine Darstellung dichter Nachbarschaften, die Teil des Netzes bleibt ([#86](https://github.com/fabianvoss/Beteiligungsatlas-ffentliche-Fnanzinstitute/issues/86)), und der Übergang beim Verkleinern ([#102](https://github.com/fabianvoss/Beteiligungsatlas-ffentliche-Fnanzinstitute/issues/102), siehe [Bedienung am Rechner](bedienung-am-rechner.md)).

- **2026-12-24** (#94): „Vermögen“ der NORD/LB stand bei 393 × 659 lokal in Spalten und im CI-Chromium in Ringen: Die zwei Vermerkzeilen „über …“ (_entfallen mit #115_) ließen nur 10 px Höhenreserve, und die CI braucht mehr als lokal. Karten in einer Spalte dürfen seither ohne Abstand stehen und die Vermerkzeile ist am Handy niedriger, das gibt jeder Ansicht 12 px. Die Höhengrenze lokal mit mindestens 20 px Reserve prüfen. Das gilt auch für die unmittelbare Ansicht: Netze wie das des SGVSH stehen am Handy seither in Spalten statt auf Ringen. Das ist angenommen, weil so mehr Namen lesbar sind. Die Grenze sichert `tests/dense.test.ts`: Karten dürfen sich berühren, bei einem Pixel weniger Höhe gibt es keine Spalten.
- **2026-12-25**: Entscheidung des Projektinhabers: Die Spalten sollen einem Netz weichen, in das man für mehr Informationen hineinzoomt. Drei Formen werden als Entwurf verglichen (Umlaufbahnen, geteilter Kreis, Bündel), siehe [#119](https://github.com/fabianvoss/Beteiligungsatlas-ffentliche-Fnanzinstitute/issues/119). In Kauf genommen ist, dass am Handy anfangs nicht jeder Name und jede Prozentzahl zu sehen ist.
- **2026-12-25**: Urteil des Projektinhabers nach dem ersten Entwurf ([#119](https://github.com/fabianvoss/Beteiligungsatlas-ffentliche-Fnanzinstitute/issues/119), `2a0c0e3`): Der geteilte Kreis (B) ist am besten, Umlaufbahnen und Bündel entfallen. Herauszoomen soll den Fokus lösen und nur ein leichtes Highlight lassen. Um die Auswahl soll das wirkliche Netz liegen, durch Verschieben und Zoomen erkundbar; Lichtpunkte, die kein Teil des Netzes sind, reichen nicht. Die Gesamtansicht soll wie eine Galaxie aussehen, nicht wie eine Scheibe.
- **2026-12-25** (#119): Vorgabe des Projektinhabers zur Gesamtansicht: Eine Spirale wäre zu gewollt. Die Form soll sich aus den Verbindungen oder einer anderen Eigenschaft der Institutionen ergeben, von weitem wie eine Galaxie wirken und aus der Nähe nicht gedrängt sein.
- **2026-12-25** ([#119](https://github.com/fabianvoss/Beteiligungsatlas-ffentliche-Fnanzinstitute/issues/119), `dd4c772`): Urteil des Projektinhabers zum zweiten Entwurf: Die Lage im Himmel folgt den Verbindungen und dem Land des Sitzes. Ein Umschalter ist nicht nötig. Den Linien zu folgen soll noch besser werden, der Rest des Entwurfs ist angenommen.
- **2026-12-25**: Die eigene Ansicht nach Bundesland ([#16](https://github.com/fabianvoss/Beteiligungsatlas-ffentliche-Fnanzinstitute/issues/16)) entfällt, weil der Sitz Teil der Hauptkarte wird. Länderübersicht und Umschalter werden mit der Umsetzung ([#102](https://github.com/fabianvoss/Beteiligungsatlas-ffentliche-Fnanzinstitute/issues/102)) entfernt (_geändert: erst mit [#123](https://github.com/fabianvoss/Beteiligungsatlas-ffentliche-Fnanzinstitute/issues/123)_), der Abdeckungsstatus je Land bleibt unter „Datenstand und Abdeckung“.
- **2026-12-25** (#102): Die Umsetzung der neuen Karte in der Hauptanwendung übernimmt auf Anregung des Projektinhabers das große Modell, abweichend von der Regel aus [Arbeitsweise](arbeitsweise.md). Gründe: Sie ersetzt Anordnung, Zoom und Zeichnung zugleich und berührt viele Tests. Entwürfe baut weiter das mittlere Modell.
- **2026-12-25** (#119, `aa35a8d`): Der dritte Entwurf ordnete das Netz beim Schieben um die Institution in der Bildmitte neu. Der Projektinhaber lehnte das ab: Es springt ständig, auch bei kleinen Bewegungen. Das Netz soll sich beim Schieben und Zoomen weiter fließend anpassen wie im zweiten Entwurf, aber nur eine neue Auswahl darf es um eine andere Institution ordnen. Für die Umsetzung gilt der zweite Entwurf (`dd4c772`) mit dem Himmel aus Verbindungen und Sitz.
- **2026-12-25** (#102, #119): Der Projektinhaber gab die Umsetzung der neuen Karte im Atlas auf Grundlage des zweiten Entwurfs frei.
- **2026-12-27** (#102): Die neue Karte ist umgesetzt. Himmel, Auswahl und Umgebung sind ein Bild mit einer Kamera auf zwei Canvas-Ebenen. Darüber liegen unsichtbare Schaltflächen für Tastatur und Vorleseprogramme, die nur in Ruhe aktualisiert werden. Tipps gehen über das Bild, nicht über diese Schaltflächen. Damit gelöst: #86, #114, #81 und #54.
- **2026-12-27** (#102): Regel zu Sitzen: Das Land einer Institution kommt nur aus belegten Orten (`data/sitze-2025-12-31.json`). Ein neuer Ort in `seats` braucht dort einen Eintrag, sonst schlägt die Bestandsprüfung fehl. Die CI prüft den PR zusammen mit `main`, neue Daten dort können also einen offenen PR rot machen. Fehlende Sitze ergänzt [#124](https://github.com/fabianvoss/Beteiligungsatlas-ffentliche-Fnanzinstitute/issues/124).
- **2026-12-27** (#102): Lesbarkeit prüft `tests/all-nets.spec.ts` über alle Institutionen und Ansichten. Knappe Stellen findet vor der CI eine Messung in Chromium mit den Maßen des iPhone-Projekts (393 × 659, dreifache Pixeldichte) und mit um 0,3 bis 1,2 % gestreckter oder gestauchter Schriftbreite. So fielen lokal dieselben Fehler auf wie in WebKit.
- **2026-12-27** (#102): Der Browser rundet Trefferflächen auf ganze Pixel. Felder, die sich nicht verdecken sollen, brauchen 2 px Abstand.
- **2026-12-27** ([#128](https://github.com/fabianvoss/Beteiligungsatlas-ffentliche-Fnanzinstitute/issues/128)): Entscheidung des Projektinhabers: Der Weg einer Beteiligung steht in der Karte statt in einem eigenen Bild. Öffnen fährt heraus, bis der ganze Weg zu sehen ist, er ordnet sich in Reihenfolge und leuchtet. Weitergehen führt ins Netz einer Institution des Wegs, „Zurück“ wieder zum Weg. Ganz herausgezoomt löst er sich im Himmel auf (_geändert mit #133_).
- **2026-12-28** (#128): Umgesetzt. Die Regeln stehen in [Karte und Profile](../karte-und-profile.md), die Gründe in [ADR-0009](../adr/0009-einfluss-und-vermoegen.md).
- **2026-12-28** (#128): Regel zur Anordnung: Symbole und Schrift behalten beim Zoomen ihre Größe. Ein langer Weg ist deshalb in dem Maßstab zu bewerten, in dem man ihn ganz sieht, nicht bei Maßstab 1. Sonst stehen parallele Stränge von weitem ineinander und kurze Linien verschwinden zwischen zwei Symbolen.
- **2026-12-28** (#128): Regel zur Prüfung: Die Fläche für die Prüfung aller Wege ist im Browser zu messen, mit zweizeiligem Namen über der Karte und dem Ergebnis darauf (393 × 538 px, davon bis 137 px verdeckt). Mit geschätzten Maßen war die Prüfung grün, obwohl im Browser Schritte fehlten.
- **2026-12-28** (#128): Regel zur Prüfung: Auch von nah ist jeder Name und jeder Anteil einzeln zu prüfen, nicht nur, ob der Hinweis auf Fehlendes verschwindet. Der Hinweis verschwand an einem festen Maßstab, und am Handy fehlten bei gut 20 Wegen trotzdem Anteile, wo zwei Linien dicht auf dieselbe Institution zulaufen.
- **2026-12-28** (#128): Regel zum Zoomen im Himmel: Solange eine Auswahl nur noch als Licht zu sehen ist, bleibt beim Herangehen unter dem Finger, worauf man zielt. Zog die Karte schon zur gewählten Institution, rutschte bei einem Weg die angezielte Institution weg, und er öffnete sich nicht wieder (_überholt mit #133: Nur noch die ausgewählte Institution öffnet den Weg wieder. Unter dem Finger bleibt weiter, worauf man zielt._).
- **2026-12-28** ([#133](https://github.com/fabianvoss/Beteiligungsatlas-ffentliche-Fnanzinstitute/issues/133)): Regel zum Lösen: Fokus und Weg folgen beim Herauszoomen einer gemeinsamen Regel, ohne Sonderfall für den Weg. Es zählt, ob die Institutionen schon an ihrem Platz im Himmel stehen, nicht ob ganz herausgezoomt war. Sie steht in [Karte und Profile](../karte-und-profile.md#herauszoomen).
- **2026-12-28** (#133): Regel zur Entscheidung: Ob Herangehen die Auswahl löst oder öffnet, entscheidet sich einmal zu Beginn, zusammen mit der Stelle. Neu entscheidet es sich nur, wenn man wieder herauszoomt oder im Himmel an eine andere Stelle geht. Eine zweite Entscheidung mitten im Falten fiel je nach Bildtakt anders aus, weil Nachbarn dann kurz näher am Finger liegen als die Auswahl.
- **2026-12-28** (#133): Regel zur Bewegung: Unter dem Finger bleibt nur dann etwas stehen, wenn die Karte sich an eine einzige Institution hält. Ein Mittel aus mehreren wanderte beim Falten um bis zu 63 px. Ein Rasterschritt am Mausrad verteilt sich auf mehrere Bilder, sonst springt das Netz beim Falten um 300 bis 400 px.
- **2026-12-28** (#133): Diese Institution wird bei jedem Wechsel zwischen heraus und heran neu bestimmt. Sonst folgt die Karte beim Herangehen noch der vom Herauszoomen, und was unter dem Finger liegt, wanderte bis zu 700 px weit.
- **2026-12-28** (#133): Regel zur Prüfung: Solche Fehler zeigen sich nur mit Bewegung. Tests mit abgeschalteter Bewegung waren grün, während sich der Weg am Rechner je nach Lauf löste. Bildfolgen und mindestens ein Test laufen deshalb mit Bewegung.
- **2026-12-28** (#123): Länderübersicht und Umschalter sind entfernt. Die Angaben je Land stehen unter „Datenstand und Abdeckung“, siehe [Karte und Profile](../karte-und-profile.md#datenstand-und-abdeckung). Mit der Ansicht entfallen sind die Liste der gefilterten Beziehungen einer Auswahl (Netz und Profil zeigen sie), die Hervorhebung der Auswahl je Land und der direkte Fokus auf die Karte aus der Liste (jetzt über das Profil und „Auf Karte zeigen“).
- **2026-12-28** ([#143](https://github.com/fabianvoss/Beteiligungsatlas-ffentliche-Fnanzinstitute/issues/143)): Beim Hineinzoomen ohne Auswahl springen Gesellschaften auseinander und aus dem Bild. Ursache (Stand `24c53cf`): Symbole und Schrift behalten ihre Größe, und `makeRoom` schafft beim Herangehen zusätzlich Platz, an vollen Stellen am meisten. Der Zug zum Sitz ist nicht die Ursache.
- **2026-12-28** (#143): Entscheidungen des Projektinhabers: Ziel ist, das Netz zu erkunden und Linien nachzugehen, ohne dass Gesellschaften verschwinden. Eine Konstellation ist ein Knotenpunkt mit allem, was hauptsächlich an ihm hängt. Der Sitz bestimmt nur noch, wo sie als Ganzes liegt. Ins Leere zu zoomen bleibt erlaubt, Auswahl und Weg bleiben, wie sie sind. Ob die Form beim Zoomen fest bleibt, entscheidet ein Entwurf mit zwei Fassungen.
