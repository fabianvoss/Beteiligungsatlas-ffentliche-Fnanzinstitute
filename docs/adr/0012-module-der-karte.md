# Die Karte aus wenigen tiefen Modulen

`src/picture.ts` war auf fast 2.800 Zeilen gewachsen. In einer Klasse teilten sich 13 Aufgaben rund 45 veränderliche Felder, und sechs Stellen entschieden mit verschiedenen Hindernissen, ob und wo ein Name Platz hat. Mit jedem größeren Bestand fehlten deshalb Namen, obwohl ein Platz für sie reserviert war ([#159](https://github.com/fabianvoss/Beteiligungsatlas-ffentliche-Fnanzinstitute/issues/159), [Befund](../research/kartencode.md)). Der Projektinhaber hat den Umbau am 29.12.2026 freigegeben.

`Picture` behält seine Schnittstelle nach außen und wird zum Ablauf: Eingaben annehmen, Bildtakt, Übergang. Die Arbeit übernehmen sechs Module:

- **Offener Himmel:** Lage, Größe und zugesagte Seite des Namens für jeden Zoom. Eine reine Abfrage.
- **Netz um die Auswahl:** ordnet Nachbarn, Umgebung und Weg an.
- **Texte:** vergibt als einzige Stelle Plätze für Namen und Zahlen. Wo Texte zuletzt standen, ist Ein- und Ausgabe, kein geteilter Zustand.
- **Kamera:** Ausschnitt, Halten unter dem Finger, Flug, Verlassen und Wiederfinden einer Auswahl.
- **Malen:** bringt ein fertiges Einzelbild auf die Ebenen und blendet über.
- **Berühren:** sagt zu einem Einzelbild, was ein Tipp bedeutet und welche Schaltflächen darüber liegen.

Planung des Himmels und Zeichnen fragen denselben Platzgeber. Was die Planung zusagt, ist beim Zeichnen verbindlich.

Verworfen ist ein Fahrplan, der alle Namen für jede Zoomstufe im Voraus festlegt. Er kennt den Bildrand nicht, verschiebt viele Namen gegenüber heute und passt nicht für die Auswahl. Der gewählte Weg lässt ihn später zu.

Verworfen sind auch eigene Module für Rechteckhilfen, Bildtakt oder Gedächtnis: Sie wären flach.
