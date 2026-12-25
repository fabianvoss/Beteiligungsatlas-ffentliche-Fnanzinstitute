# Einfluss und Vermögen als zwei Ansichten

„Mittelbare Beteiligungen“ mischte zwei Fragen: Wer kann über die Anteile verfügen, und wem ist welcher Teil wirtschaftlich zuzurechnen? Treuhand und Mitgliedschaft passten in die eine Rechnung nicht hinein. Zwei Ansichten neben der unmittelbaren beantworten sie getrennt, ein Knopf schaltet der Reihe nach durch ([#94](https://github.com/fabianvoss/Beteiligungsatlas-ffentliche-Fnanzinstitute/issues/94)). Damit ersetzt dieser Entscheid in [ADR-0006](0006-verbandsanteile-in-beteiligungsketten.md) die Absage an eine Zurechnung nach Beherrschung und in [ADR-0007](0007-zwischenstufen-ausblenden.md) den Button „Mittelbare Beteiligungen anzeigen“.

## Einfluss

Wer mehr als 50 % an einer Gesellschaft hat, dem zählen deren Anteile voll, zusammen mit den eigenen. Genau 50 % sind keine Mehrheit. Ohne Mehrheit bleibt die Gesellschaft selbst stehen. Das ist eine Rechenregel und kein Beleg für Stimm- oder Organrechte, die der Bestand nicht erhebt. Die drei Stufen „bestimmt“, „kann blockieren“ und „redet mit“ sind verworfen, weil sie genau solche Belege gebraucht hätten.

Festgelegte Anteile an Sparkassenzweckverbänden zählen wie Kapitalquoten, der Rechenweg nennt sie als Anteil am Verband und sagt, dass die Stimmen davon abweichen können. Ist eine Stimmverteilung belegt, nach der die Anteilsmehrheit keine Stimmenmehrheit hat, soll der Verband stehen bleiben. Im Bestand gibt es keinen solchen Fall, deshalb ist dafür nichts gebaut; kommt einer hinzu, braucht er eine Angabe im Datenbestand.

Jeder unmittelbare Anteil an einer Institution zählt genau einmal, auch bei gegenseitiger Beteiligung: Er gehört dem, der mehr als 50 % am Halter hat und an dem selbst niemand mehr als 50 % hat, im Kreis bleibt er beim Halter. Sind alle Anteile bekannt, ergeben sie deshalb zusammen 100 %. Die Regeln zu Regionalverbänden aus ADR-0007 gelten weiter.

An einem Regionalverband zählen die unmittelbaren Anteile der Sparkassen wie jeder andere, und auch hier gilt die 50-%-Regel: Der Landkreis Osnabrück hat jeweils 100 % an den Kreissparkassen Bersenbrück und Melle und zeigt deshalb deren je 1,22 % am SVN voll, zusammen 2,44 %. Die Sparkasse Osnabrück zählt nicht mit, denn am Zweckverband hat der Landkreis genau 50 %; „Vermögen“ zeigt mit deren halbem Anteil 5,72 %. Vom Verband aus gesehen bleiben die unmittelbaren Halter stehen, sonst stünden um den SVN Dutzende Kommunen. Der Wert kann sich deshalb nach der gewählten Institution unterscheiden. Hinter dem Verband wird bei „Einfluss“ nicht weitergerechnet.

Niemand ist an sich selbst beteiligt: Hält eine Tochter Anteile an ihrer Mutter, bleiben sie bei der Tochter. In anderen Ringen aus mehreren Mehrheiten gibt es kein oberes Ende, dort bleibt jeder Anteil beim unmittelbaren Halter. Im Bestand kommt ein solcher Ring nicht vor.

## Vermögen

Die bisherige Rechnung durch Multiplikation mit den Endpunkten aus ADR-0007, neu mit einem Unterschied: Was ein Treuhänder hält, zählt beim Treugeber. Die Ansicht nennt, dass die Zahl ein rechnerischer Anteil ist und kein Anspruch auf Auszahlung.

„mindestens“ steht auch dort, wo rechnerisch nichts mehr dazukommen kann, etwa beim Land Baden-Württemberg an der Austria Beteiligung: Sein weiterer Weg führt über Landesbeteiligungen BW, deren Anteil als eigener Endpunkt im Netz steht. „mindestens“ heißt dort nur, dass das Land auch auf diesem Weg beteiligt ist, nicht dass ein Anteil fehlt.

## Treuhand

Bei „Einfluss“ zählt der Anteil beim Treugeber, auch wenn dieser als Sammelknoten für mehrere steht, von denen nach den Belegen keiner allein die Mehrheit hat (`collective`). Der Rechenweg sagt das dort. Hat ein Treuhänder mehrere einzeln erfasste Treugeber, bleibt der Anteil in beiden Ansichten beim Treuhänder, weil sich nicht aufteilen lässt, wem er zählt. Im Bestand gibt es den Fall nicht.

Auf der Karte steht bei der Zahl kein Vermerk zur Treuhand, Farbe und Strichart der Linie zeigen sie. Den Treuhänder nennen der zugängliche Name der Linie, der Weg und der Rechenweg.

Bis zum 2026-12-24 blieb der Anteil bei einem Sammelknoten nach „Einfluss“ beim Treuhänder, und an der Zahl stand „über …“. Der Projektinhaber hat beides geändert ([#115](https://github.com/fabianvoss/Beteiligungsatlas-ffentliche-Fnanzinstitute/issues/115)).

Bei „Vermögen“ zählt die Treuhand am oberen Ende der Kette. Steht ein Treuhänder hinter einem anderen Endpunkt, wird sein Teil nicht durchgerechnet: Beim Treugeber heißt es dann „mindestens“, und der Weg nennt den Endpunkt. Nicht unterstützt sind Halter über einem Treuhänder oder über einem Treugeber und eine Treuhand hinter einer Treuhand. Ein Test prüft, dass der Bestand keinen solchen Fall hat.

## Weg

Ein Tipp auf Linie, Wert oder Institution am Ende zeigt statt des Netzes den Weg als Ausschnitt der Karte ([#116](https://github.com/fabianvoss/Beteiligungsatlas-ffentliche-Fnanzinstitute/issues/116)): nur die Institutionen auf dem Weg, mit denselben Symbolen, Farben, Namen, Pfeilen und Zahlen. Jede Linie ist ein einzelner Schritt mit seinem Anteil. Zuvor stand hier eine Liste von oben nach unten (#94); sie sah anders aus als die Karte und zeigte Verzweigungen nicht als Verzweigungen. Die Anordnung rechnet `src/way-layout.ts` je nach Weg und Fläche: am Handy von oben nach unten, am Rechner von links nach rechts, sonst andersherum oder versetzt in mehreren Reihen. Verworfen wurde, das Netz der Karte samt seiner Anordnung wiederzuverwenden: Es stellt Nachbarn um eine Institution, ein Weg hat eine Richtung. Ein Test prüft über alle Wege im Bestand bei beiden Bildschirmgrößen, dass sich nichts überdeckt und keine Linie durch einen Namen läuft; verschieben und vergrößern lässt sich ein Weg nur, wenn er nicht ins Bild passt. Das Netz bleibt darunter bestehen, damit der Pfeil zurück zum selben Ausschnitt führt. Der Rechenweg öffnet sich als eigenes Blatt. Die Kette endet bei der letzten Institution mit belegtem Anteil; auf Träger dahinter weist nichts eigens hin. Steht ein Teil des Anteils im Netz bei einem anderen Endpunkt, sagt der Weg das selbst, denn der Rechenweg enthält bei „Vermögen“ alle Ketten und ergibt dann mehr als die Zahl im Netz.

## Folgen

Beide Ansichten rechnen in `src/views.ts` auf den Regeln aus `src/shares.ts`. Fehlt in der Kette ein belegter Anteil, heißt es „mindestens“; ist gar keiner belegt, „offen“. Träger ohne Anteil bleiben mit „offen“ stehen. An einer unselbstständigen Einheit steht kein „offen“, weil an ihr keine Anteile bestehen können; die Linie öffnet dort die Beziehung. Reine Mitgliedschaften und Komplementärstellungen ohne Anteil erscheinen nicht. Der Knopf steht nur, wo sich eine der beiden Ansichten in Institutionen oder Werten von der unmittelbaren unterscheidet; das gilt auch, wo nur eine Treuhand beim Treugeber erscheint. Dass eine alleinige Trägerschaft unmittelbar als „Trägerschaft“ und in den Ansichten mit 100 % steht, ist kein Unterschied: Ändert sich sonst nichts, fehlt der Knopf.
