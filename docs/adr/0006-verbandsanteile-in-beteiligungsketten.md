# Verbandsanteile und alleinige Trägerschaften in Beteiligungsketten

Der Atlas soll zeigen, wer Kontrolle und Bezugsrechte hat, auch wo kein Kapital gehalten wird. Von der Kommune bis zur Sparkasse führt der Weg oft über einen Zweckverband, dessen Verbandsordnung jedem Mitglied einen festen Anteil zuweist. Die Berechnung mittelbarer Beteiligungen rechnet deshalb neben Kapitalquoten auch Verbandsanteile und alleinige Trägerschaften durch, wie bisher durch Multiplikation ([#64](https://github.com/fabianvoss/Beteiligungsatlas-ffentliche-Fnanzinstitute/issues/64)).

Je Ziel gilt genau eine Grundlage, damit nichts doppelt zählt: erfasste Kapitalbeteiligungen, sonst Verbandsanteile, sonst die alleinige Trägerschaft mit 100 %. Der Verbandsanteil ist ein eigenes Feld und keine Kapitalquote. Die alleinige Trägerschaft wird je Beziehung ausdrücklich vermerkt. Sie aus der Zahl der erfassten Träger abzuleiten, hätte Lücken im Bestand als 100 % ausgegeben.

Eine Zurechnung nach Beherrschung, bei der eine Mehrheit voll zählt, haben wir verworfen. Sie setzt Stimm- und Organrechte voraus, die nicht erfasst sind.

## Folgen

Ein fehlender Verbandsanteil neben anderen lässt das Ergebnis offen. Mitgliedschaften in Verbänden, für die kein Anteil erfasst ist, bleiben außerhalb der Kette. Erhalten Regionalverbände Anteile, rechnet die Kette dort bis zu deren Kapitalbeteiligungen weiter. Im Netz endet sie von unten gesehen beim Regionalverband ([ADR-0007](0007-zwischenstufen-ausblenden.md)).

Die Anteile der Sparkassen am Stammkapital des SVN ([#65](https://github.com/fabianvoss/Beteiligungsatlas-ffentliche-Fnanzinstitute/issues/65)) sind normale Kapitalquoten (`quote` mit `quotePrecision`), keine Verbandsanteile. Solange nur einzelne erfasst sind, braucht der SVN `structure: "teilweise"`. Der historische Stand, in dem die Struktur des SVN auf „entfällt“ steht, braucht dafür eine Ausnahme.
