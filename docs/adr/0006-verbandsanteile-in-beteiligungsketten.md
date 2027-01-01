# Verbandsanteile und alleinige Trägerschaften in Beteiligungsketten

Der Atlas soll zeigen, wer Kontrolle und Bezugsrechte hat, auch wo kein Kapital gehalten wird. Von der Kommune bis zur Sparkasse führt der Weg oft über einen Zweckverband, dessen Verbandsordnung jedem Mitglied einen festen Anteil zuweist. Die Berechnung mittelbarer Beteiligungen rechnet deshalb neben Kapitalquoten auch Verbandsanteile und alleinige Trägerschaften durch, wie bisher durch Multiplikation ([#64](https://github.com/fabianvoss/Beteiligungsatlas-ffentliche-Fnanzinstitute/issues/64)).

Je Ziel gilt genau eine Grundlage, damit nichts doppelt zählt: erfasste Kapitalbeteiligungen, sonst Verbandsanteile, sonst die alleinige Trägerschaft mit 100 %. Der Verbandsanteil ist ein eigenes Feld und keine Kapitalquote. Die alleinige Trägerschaft wird je Beziehung ausdrücklich vermerkt. Sie aus der Zahl der erfassten Träger abzuleiten, hätte Lücken im Bestand als 100 % ausgegeben.

Eine Zurechnung nach Beherrschung, bei der eine Mehrheit voll zählt, haben wir verworfen. Sie setzt Stimm- und Organrechte voraus, die nicht erfasst sind. _Überholt durch [ADR-0009](0009-einfluss-und-vermoegen.md): Die Ansicht „Einfluss“ rechnet so, als Rechenregel und nicht als Beleg._

## Folgen

Ein Schlüssel der Verbandssatzung gilt als Verbandsanteil, wenn er auch den Überschuss oder das Vermögen bei Auflösung verteilt, denn dann regelt er Bezugsrechte; ist nur die Haftung belegt, bleibt er im Vermerk (#87).

Ein fehlender Verbandsanteil neben anderen lässt das Ergebnis offen. Mitgliedschaften in Verbänden, für die kein Anteil erfasst ist, bleiben außerhalb der Kette. Erhalten Regionalverbände Anteile, rechnet die Kette dort bis zu deren Kapitalbeteiligungen weiter. Im Netz endet sie von unten gesehen beim Regionalverband ([ADR-0007](0007-zwischenstufen-ausblenden.md)). _Ab der Umsetzung von [ADR-0013](0013-regionalverbaende-durchrechnen.md) überholt: Die Ansichten rechnen über Regionalverbände hinweg._

Die Anteile der Sparkassen am Stammkapital des SVN ([#65](https://github.com/fabianvoss/Beteiligungsatlas-ffentliche-Fnanzinstitute/issues/65)) sind normale Kapitalquoten (`quote` mit `quotePrecision`), keine Verbandsanteile. Solange nur ein Teil erfasst ist, steht der SVN auf `structure: "teilweise"`. Der historische Stand führt ihn weiter mit „entfällt“ (Ausnahme in `src/model.ts`).

Drucken Quellen die Anteile auf zwei Nachkommastellen gerundet, ergeben sie oft nicht genau 100 %. Solche Anteile werden je Beziehung als gerundet vermerkt und rechnen wie veröffentlichte Quoten mit der halben letzten Stelle nach beiden Seiten. 100 % müssen in diesem Spielraum liegen; kein Wert wird angepasst (#48, Sparkassenzweckverband Oldenburg).

## Getrennte Kapitalklassen

Beim Sparkassenverband Bayern regeln Stammkapital I und II getrennte Rechte. Belegte Klassenbeträge und Mitgliederanteile werden je Klasse mit ihrer publizierten Genauigkeit geführt. Am Verband selbst und für die Mehrheitsprüfung in „Einfluss“ werden die Klassenanteile nach den belegten Nennbeträgen gewichtet. In „Vermögen“ und im Rechenweg zu Beteiligungszielen gilt die belegte Klassenaufteilung des jeweiligen Wegs. Der für unbekannte Halter verbleibende Rest wird je Klasse berechnet. Die Quellenangaben zum späteren Münchner Stand bleiben Kontext. [#161](https://github.com/fabianvoss/Beteiligungsgalaxy-oeffentliche-Finanzinstitute/issues/161)

Für die VKB und den ausdrücklich belegten DekaBank-Weg über den DSGV gilt Klasse I. Fehlt für den weiteren Weg eine belegte Klassenzuordnung, bleibt seine wirtschaftliche Weiterrechnung offen. Der unmittelbare Rechtswert des Verbands bleibt nachweisbar. Der SVB hält 19,83 % an der BayernLB Holding. Wie sich diese Anteile nach dem Aktientransfer auf die Klassen verteilen, geht aus den widersprüchlichen Abschlussangaben nicht hervor. Die in der SVB-Tabelle genannten 2,92 % und 22,08 % werden nicht als Stichtagsaufteilung verwendet. [SVB-Abschluss, Fußnote 8](https://www.lobbyregister.bundestag.de/media/dc/1e/868821/Jahresabschluss-2025-SVB.pdf#page=68) · [SVB-Abschluss, Anlage 5](https://www.lobbyregister.bundestag.de/media/dc/1e/868821/Jahresabschluss-2025-SVB.pdf#page=91) · [BayernLB-Abschluss, rechtliche Konzernstruktur](https://bayernlb.de/internet/media/de/ir/downloads_1/geschaeftsberichte/2025_21/bayernlb-konzernabschluss-2025.pdf#page=17)
