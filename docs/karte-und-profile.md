# Karte und Institutionenprofile

Diese Festlegungen beschreiben die Bereinigung des ersten NORD/LB-Durchlaufs. Die fachliche Grundlage steht in [ADR-0005](adr/0005-institutionen-und-kapitalstruktur.md).

## Auf der Karte

Der Atlas öffnet das gesamte erfasste Beziehungsnetz ohne Vorauswahl. Auf der Karte bleiben Titel, Suche, Navigation, Zoom, Hilfe und ein dezenter Zugang zum Datenstand. Die bisherige Fußzeile und die globale Quellenliste entfallen. Die Hilfe erklärt die Bedienung unabhängig vom aktuellen Datenbestand.

Ein Klick, ein Tipp oder ein Suchtreffer fokussiert die Institution. Unbeschriftete Lichtpunkte und verblasste Piktogramme zeigen beim Überfahren mit der Maus ihre Kurzbezeichnung. Bei einzeln dargestellten Institutionen zeigt auch der Tastaturfokus den Namen. Die Kurzvorschau zeigt Kurzbezeichnung, gegebenenfalls den abweichenden vollständigen Namen, die Art der Institution und die Zahl ihrer Verbindungen. „Profil“ führt zum vollständigen Institutionenprofil. Belegte Kapitalquoten und festgelegte Anteile an einem Verband stehen an den jeweiligen Verbindungen. Mitgliedschaften ohne festgelegten Anteil tragen keinen Prozentwert. Die Farbe des Pfeils kennzeichnet die Beziehungsart. Beim Überfahren mit der Maus erscheinen die Beziehungsarten und die Richtung als Hinweis. Eine Linie oder Quote öffnet die zugehörigen Beziehungsdetails. Treuhandpfeile führen vom Treugeber zum Treuhänder.

Das Kreuz neben „Profil“ hebt nur die Auswahl auf, gleich wie viele Schritte davor liegen. Das Netz bleibt an der Stelle: Die Institution steht weiter in der Mitte, nun inmitten des ganzen Netzes und so nah, dass Symbole und die meisten Namen Platz haben. Alle Institutionen zeigen „Gesamtansicht“ und das Zeichen des Atlas im Kopf, dieses auch aus der Länderübersicht. „Zurück“ geht dagegen nur einen Schritt.

### Am Rechner

Das Netz samt Bedienung passt ohne Rollen in das Fenster eines Laptops (1264 × 585 px bei Full HD und 150 Prozent Skalierung).

- Der Kopf ist eine Zeile: Zeichen des Atlas, Suche, Wechsel zwischen Netz und Länderübersicht, Filter, Hilfe. Bis 1050 px Breite stehen die Schalter dort ohne Beschriftung.
- Darunter steht eine einzige weitere Zeile. Mit Auswahl enthält sie Zurück als Pfeil, Name, Art und Zahl der Verbindungen, mittelbare Beteiligungen, Profil und Kreuz, sonst Stichtag und Datenstand.
- Unter dem Netz stehen Legende und Zoom in einer Leiste. Mit Auswahl nennt die Legende nur die Arten, die im Bild vorkommen.

### Auf dem Handy

Bis 760 px Breite soll das Netz samt Bedienung auf einen Bildschirm passen, auch mit den Leisten des Browsers (393 × 663 px beim iPhone).

- Der Kopf ist eine Zeile: Zeichen des Atlas, Suche, Wechsel zwischen Netz und Länderübersicht, Filter, Hilfe. Darunter steht eine einzige weitere Zeile. Mit Auswahl enthält sie Zurück, Name, mittelbare Beteiligungen, Profil und Kreuz, sonst Stichtag und Datenstand.
- Alle Schalter sind Symbole ohne Beschriftung. Ihr Name bleibt für Vorleseprogramme erhalten, die Hilfe erklärt sie.
- Das Zeichen für mittelbare Beteiligungen ist ein Pfeil, der an der Zwischenstufe vorbeiführt. Ist es aktiv, steht unter dem Namen „Mit mittelbaren Beteiligungen“ und unter dem Netz, wer ausgeblendet ist.
- Zoomknöpfe gibt es nicht, dafür zwei Finger. „Gesamtansicht“ erscheint nur, wenn das Netz ohne Auswahl verschoben oder vergrößert ist.
- Die Legende steht in der Hilfe unter „Farben und Zeichen“.
- Das Suchfeld hat 16 px Schrift, weil ein iPhone sonst beim Antippen in die Seite zoomt.

## Anordnung

Das Netz ordnet sich allein nach den erfassten und eingeblendeten Verbindungen: Verbundene Institutionen ziehen sich an, alle anderen stoßen sich ab. So entstehen Knäuel mit Abstand dazwischen. Weder eine Institution noch eine Institutionsart wird bevorzugt, und derselbe Bestand ergibt immer dieselbe Anordnung. Institutionen ohne erfasste Beziehung stehen gesammelt unter dem Netz mit der Überschrift „Noch ohne erfasste Beziehungen“. Sie verändern den Maßstab der Gesamtansicht nicht.

Aus der Ferne erscheinen Institutionen als Lichtpunkte. Ab drei Verbindungen leuchten sie größer und tragen, soweit Platz ist, ihren Namen. Aus der Nähe sind alle Symbole gleich groß. Symbole und Namen aller Institutionen erscheinen erst, wenn sie auch zwischen die engsten Nachbarn passen, in kleinen Netzen also schon in der Gesamtansicht. Ohne Auswahl entfallen Namen und Prozentwerte, die etwas überdecken würden. Vorrang haben die zuletzt gewählte Institution, dann die mit den meisten Verbindungen, zuletzt die Prozentwerte. Vergrößern schafft Platz für weitere.

Im Fokus stehen die direkten Nachbarn auf einem Ring um die Auswahl, bei sehr vielen anders (siehe unten). Bei drei oder mehr Nachbarn rücken alle anderen Institutionen aus diesem Ring hinaus, sonst nur jene, die ein Symbol oder einen Namen verdecken würden.

### Viele Nachbarn

Ein Ring mit Namen und Prozentzahlen wird bei vielen Nachbarn unlesbar. Ab 9 Nachbarn bis 880 px Kartenbreite und ab 15 darüber gilt das Netz als dicht, mit mittelbaren Beteiligungen schon ab 7 und 11. Dort hat jeder Nachbar eine Zahl, und Linien zwischen Nachbarn gibt es nicht.

- **Spalten.** Die Nachbarn stehen links und rechts der Auswahl, Träger und Kapitalgeber oben, darunter die übrigen, jeweils nach Art und Name. Jedes Symbol weist zur Mitte, Name und Prozentzahl stehen außen daneben. Die Prozentzahl gehört damit zur Institution und nicht auf die Linie. Am Rechner sind es bis zu drei Spalten je Seite, am Handy eine. Die Linien verlaufen waagerecht zum Nachbarn, ohne eine andere Karte zu kreuzen.
- **Ringe.** Passen die Namen auch in Spalten nicht, stehen die Symbole allein auf mehreren Ringen. Namen und Zahlen erscheinen, wo Platz ist, beim Vergrößern also mehr. Ein Hinweis unter dem Netz nennt das und das Profil.
- In dichten Netzen gibt es nur Linien zur Auswahl. Alle anderen Institutionen und die Linien der Nachbarn untereinander sind ausgeblendet.

Ein fokussiertes Netz zeigt zunächst nur die Nachbarn und die Linien zwischen ihnen. Erst beim Verkleinern erscheinen die übrigen Institutionen blass im Hintergrund. In dichten Netzen bleiben sie ausgeblendet, bis so weit verkleinert ist, dass das ganze Netz als Lichtpunkte erscheint. Ein Hintergrundsymbol weicht, wenn es auf einem Nachbarn, Namen oder Wert läge. Zahlen und die Antippstellen von Linien ohne Zahl rücken auf ihrer Linie, wenn sie sonst verdeckt wären.

Namen stehen neben, über oder unter ihrem Symbol. Läge dort eine Prozentzahl, ein anderes Symbol, ein anderer Name oder der Bildrand, weicht der Name auf einen freien Platz aus. Prozentzahlen haben dabei Vorrang.

Die Karte hat keinen Gruppierungsmodus. Land Niedersachsen und HanBG bleiben einzeln auffindbar und auswählbar.

## Mittelbare Beteiligungen anzeigen

Mit einer Institution im Fokus steht über der Karte der Button „Mittelbare Beteiligungen anzeigen“, sobald es dort eine mittelbare Beteiligung gibt. Meist wird dabei eine Zwischenstufe ausgeblendet, etwa die BayernLB Holding AG zwischen Freistaat Bayern und BayernLB. Bei der Stadt Stuttgart kommen dagegen nur die Beteiligungen ihrer Banken hinzu. Sind alle Anteile unmittelbar, fehlt der Button, weil sich am Bild nichts Mittelbares zeigen ließe. Er heißt in beiden Zuständen gleich und ist aktiv farbig gefüllt. Am Handy ist er ein Zeichen neben dem Namen. Links daneben, in Fenstern bis 1050 px Breite unter dem Netz, steht dann, wer ausgeblendet ist: „Ohne BayernLB Holding AG.“ Ist niemand ausgeblendet, fehlt der Hinweis. Ab drei Namen heißt es „Ohne … und 2 weitere.“, bei zwei langen Namen „Ohne … und eine weitere.“ Der Text des Buttons steht nur in `src/model.ts`. Begründet ist die Ansicht in [ADR-0007](adr/0007-zwischenstufen-ausblenden.md).

- **Eigentümer.** Es bleiben die Endpunkte der Kette mit ihrem durchgerechneten Anteil. Unmittelbare und mittelbare Anteile zählen zusammen, das Land Niedersachsen hält so 58,11 % an der NORD/LB. Endpunkt ist, wer selbst keinen erfassten Halter mit Anteil hat, jeder Verband außer den Sparkassenzweckverbänden und jede Institution, deren Halter nur teilweise erfasst oder wechselseitig beteiligt sind. Die Halter hinter einem Endpunkt erscheinen dort nicht zusätzlich. Sind alle Anteile bekannt, ergeben sie deshalb zusammen 100 %. Sind alle Halter bekannt, aber nicht ihre Anteile, stehen sie mit „offen“ da. Ist ein Regionalverband gewählt, bleiben seine unmittelbaren Halter stehen: beim SVN die Sparkassen, nicht deren Kommunen.
- **Beteiligungen.** Führt der Weg nach unten über einen Regionalverband, stehen hinter ihm nur die Institutionen, an denen er selbst beteiligt ist. Alle weiteren nennen Profil und Berechnung. Ein Anteil im Netz zählt immer alle Pfade.
- **Beteiligungen.** Ausgeblendet werden nur Gesellschaften und Sparkassenzweckverbände, die eine erfasste weitere Beteiligung vermitteln. Banken, Versicherer und Regionalverbände bleiben stehen, ebenso Gesellschaften ohne weitere Beteiligung. Jede trägt ihren durchgerechneten Anteil, die Anteile sind nicht zum Addieren gedacht.
- **Träger ohne Anteil.** Wer Träger der gewählten Institution ist, ohne dass ein Anteil festgelegt ist, bleibt ohne Prozentzahl stehen, etwa die Landschaften bei der Landschaftlichen Brandkasse Hannover. Dasselbe gilt für Institutionen, deren Träger sie selbst ist. Die Linie öffnet die Beziehung, weil es nichts zu rechnen gibt.
- **Teil hinter einem anderen Endpunkt.** Hält ein Eigentümer auch über einen anderen Endpunkt, steht bei ihm „mindestens“ und nur der übrige Anteil. Ein Beispiel ist das Land Baden-Württemberg an der Austria Beteiligung neben den Landesbeteiligungen BW. Der Rechenweg enthält alle Pfade und nennt bei dem Teil, zu wessen Anteil er im Netz gehört.
- **Linien.** Es gibt nur Linien zur gewählten Institution. Durchgezogen ist ein unmittelbarer Anteil, gestrichelt einer, der ganz oder teilweise über Zwischenstufen läuft, gepunktet eine zum Stichtag nicht belegte Beteiligung. Die Legende erklärt das, am Handy die Hilfe. Die Linie trägt die Farbe der Mitgliedschaft oder Trägerschaft, sobald ihre Kette nicht nur auf Kapital beruht. Übrige Institutionen sind zunächst ausgeblendet. Beim Verkleinern erscheinen sie wie oben unter „Viele Nachbarn“ beschrieben: blass außerhalb des Rings, in dichten Netzen erst als Lichtpunkte.
- **Zahlen.** Als Anteil zählen Kapitalquoten, Verbandsanteile und alleinige Trägerschaften ([ADR-0006](adr/0006-verbandsanteile-in-beteiligungsketten.md)). Zusätze sind „mindestens“ und „inkl. zugerechneter“. Ohne belegten Teil steht dort „offen“. Linie und Zahl öffnen den Rechenweg für dieses Paar mit allen ausgeblendeten Stufen.
- **Treuhand.** Ein Treuhänder wie FIDES Beta ist selbst Endpunkt. Für wen er handelt, zeigen seine Linie im Netz, sein Profil und die Berechnung.
- **Filter.** Ausgeblendete Beziehungsarten zählen nicht mit. Würden sie das Ergebnis ändern, steht neben dem Button zusätzlich „Ohne Mitgliedschaften gerechnet.“ Bleibt dadurch nichts Mittelbares übrig, fehlt der Button. Mitgliedschaften ohne erfassten Anteil erscheinen in dieser Ansicht nicht, beim SVN also nur die Sparkassen mit belegter Beteiligung am Stammkapital.

Die gewählte Einstellung bleibt bei Fokuswechsel und „Zurück“ erhalten.

Die Gesamtansicht bleibt davon unberührt. Beim Zurückschalten und Verlassen stehen alle Institutionen wieder an ihrem vorigen Platz.

## Länderübersicht

„Länderübersicht“ öffnet die hierarchische Ansicht mit allen 16 Ländern. Ein Ländername oder ein Institutionskürzel fokussiert die Institution. Der Pfeil am Eintrag öffnet das zugehörige Profil. Eine länderübergreifende Landesbank oder ein Regionalverband verwendet in allen Ländergruppen dieselbe Kennung. Fundstellen erläutern die regionale Zuordnung. Belegte Beziehungen der Auswahl stehen oberhalb der Gruppen und berücksichtigen die gewählten Beziehungsfilter.

„Netz“ stellt das Beziehungsnetz mit demselben Fokus, Kartenausschnitt und Filter wieder her. Historische Referenzfälle bleiben in ihrem damaligen Rechercheumfang verfügbar.

Unter jedem Land lässt sich der Abdeckungsstatus nach Untersuchungsgruppe und Beziehungsart öffnen. „Datenstand“ zeigt zusätzlich die datierten Soll-Ist-Abgleiche und Abgrenzungen für die Länder, Landesbank-Konzerne und Regionalverbandsfunktionen. Der Berliner Sonderfall zählt als Regionalverbandsfunktion und ist über dieselbe BSK-Identität erschlossen.

## Im Profil

Das Profil öffnet sich auf dem Desktop seitlich neben der sichtbaren Karte und auf dem Smartphone bildschirmfüllend. Alle Institutionen verwenden denselben Aufbau. Aus den erfassten Angaben ergeben sich die relevanten Abschnitte für Stammdaten, Träger, Kapitalstruktur, eigene Beteiligungen und weitere Beziehungen.

Die Kapitalstruktur zeigt die Einzelanteile am Kapital der ausgewählten Institution. Zusammengefasste Kapitalanteile stehen ergänzend mit Rechenweg und Nachweisen dabei. So erscheint „Niedersachsen gesamt“ bei der Kapitalstruktur der NORD/LB. Im Profil der HanBG gehört ihr Anteil an der NORD/LB unter „Eigene Beteiligungen“.

Legt ein Verband feste Anteile seiner Mitglieder fest, steht an der Stelle der Kapitalstruktur der Abschnitt „Anteile am Zweckverband“, bei anderen Verbänden „Anteile am Verband“. Er zeigt Ringdiagramm und Tabelle ohne Beträge. Fehlt ein Anteil, bleibt nur die Tabelle mit „offen“. Ein Hinweis erklärt, wofür der Anteil gilt und dass Stimmen davon abweichen können.

## Berechnete Beteiligung

Die Berechnung öffnet sich über eine Zahl oder Linie bei angezeigten mittelbaren Beteiligungen oder aus der Liste „Mittelbare Beteiligungen“ im Profil. Ausgangs- und Zielinstitution stehen damit fest, frei wählen lassen sie sich nicht. Das Ergebnis trennt den unmittelbaren, den mittelbaren und den gesamten Anteil. Der Rechenweg nennt jeden Pfad mit Beträgen oder veröffentlichten Quoten, Bezugsgröße und Nachweisen. Bei jedem Schritt steht, ob er eine Kapitalquote, ein Anteil am Zweckverband oder eine alleinige Trägerschaft ist. Exakte Beträge gehen ungerundet ein, gerundet wird erst das Ergebnis.

- **Verbandsanteil und alleinige Trägerschaft.** Beide sind genau, auch wenn ein Verband Brüche wie 7/18 festlegt. Profil und Rechenweg nennen dann den Bruch und den gerundeten Prozentwert, die Linie nur Prozent. Eine Trägerschaft zählt nur mit 100 %, wenn die Belege einen einzigen Träger nennen und am Ziel keine Kapitalbeteiligung erfasst ist. Mehrere Träger ohne Quoten ergeben keinen Prozentwert. Ist an einem Ziel Kapital erfasst, zählt allein das Kapital. Das steht dann auch bei der Trägerschaft und im Ergebnis. Fehlt ein Verbandsanteil, bleibt das Ergebnis offen und nennt die Lücke.
- **Veröffentlichte Zusammenfassung.** Sie steht neben der berechneten Summe und wird nicht addiert. Sind Einzelanteile ihrer Mitglieder offen, tritt sie in der Gesamtsumme an deren Stelle. Voraussetzung ist, dass alle Mitglieder der Ausgangsinstitution in gleicher Höhe zuzurechnen sind. Ein Gruppenwert, der die Ausgangsinstitution enthält und sich nicht aufteilen lässt, erscheint mit diesem Hinweis. Widerspricht er den belegten Einzelanteilen, ersetzt er sie nicht. Das Ergebnis und das Profil nennen den Widerspruch.
- **Offene Gesamtsumme.** Eine offene Quote, eine nicht belegte Beteiligung, ein Quellenkonflikt zur Beteiligung oder zur Bezugsgröße, eine ungeklärte Überschneidung oder eine wechselseitige Beteiligung lässt die Gesamtsumme offen. Das Ergebnis nennt den Grund, der belegte Teil steht als Mindestwert im Vordergrund. Der betroffene Schritt ist im Rechenweg farbig als „Offene Stelle“ hervorgehoben. „Im Rechenweg zeigen“ springt dorthin. Sind mehrere Beteiligungen nicht belegt, führt jeder Name zu seinem Schritt. Unabhängige Pfade behalten ihre Beträge und Nachweise.
- **Zugerechnete Anteile.** Eine veröffentlichte Quote kann Anteile anderer enthalten, die dem Beteiligten nur zugerechnet sind, etwa SVBW an der LBBW. Das Ergebnis heißt dann „Gesamt, einschließlich zugerechneter Anteile“, der unmittelbare Anteil ist „nicht gesondert veröffentlicht“. Listen und daraus berechnete Ergebnisse tragen denselben Hinweis. Für Institutionen, die am Halter der Quote beteiligt sind, bleibt die Gesamtsumme offen.
- **Quoten von ungeklärtem Umfang.** Bei manchen Quoten ist nicht belegt, ob sie mittelbare Anteile schon enthalten, etwa bei L-Bank und LBBW an der BWK. Gibt es keinen weiteren Pfad, gilt die Quote. Andernfalls bleibt die Gesamtsumme offen. Als Mindestwert zählt entweder die Quote oder das, was die Pfade daneben belegen, je nachdem, was höher ist. L-Bank an der BWK ergibt so mindestens 10,00 %.
- **Gerundete Quoten.** Liegt für eine Beteiligung nur eine veröffentlichte Prozentzahl vor, ist das Ergebnis nur so genau wie diese Angabe. In einer Formel steht „≈“ statt „=“, sobald gerundet wird. Beträgt die Unschärfe mehr als 0,05 Prozentpunkte, nennt das Ergebnis die Spanne. Hält ein Beteiligter allein das gesamte, vollständig erfasste Kapital, steht dort genau „100 %“. Eine Summe über 100 % aus gerundeten Quoten wird erklärt.
- **Institutionelle Verbindungen.** Wege, die etwa über eine Mitgliedschaft ohne festgelegten Anteil oder über Treuhand führen, stehen in einem eigenen Abschnitt. Aus ihnen folgt kein Kapitalanteil.
- **Grenzen.** Sind die Beteiligten auf dem Weg zum Ziel noch nicht vollständig erfasst, heißt das Ergebnis „Gesamt, soweit erfasst“. Die betroffenen Institutionen lassen sich darunter aufklappen. Über sie können weitere mittelbare Anteile bestehen. Eine alleinige Trägerschaft gilt nicht als Lücke. Ob daneben jemand Kapital hält und das nicht erfasst ist, steht in einem eigenen aufklappbaren Satz.
- **Einordnungen und Treuhand.** Die Einordnung einer Beteiligung steht am jeweiligen Schritt, ein vollständiges Ergebnis verweist darauf. Handelt ein Beteiligter nach einer erfassten Treuhandbeziehung für einen anderen, weist die Berechnung auf die ungeklärte wirtschaftliche Zuordnung hin. Ist die gewählte Institution unabhängig davon am Ziel beteiligt, steht der Hinweis nur bei den institutionellen Verbindungen. Der Anteil wird dem Treugeber nicht angerechnet. Rechnet man den Anteil des Treugebers an demselben Ziel, steht er dort unter „Über Treuhänder“ und führt zur Rechnung des Treuhänders. Das setzt eine eigene Kapitalkette des Treugebers zum Ziel voraus.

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
