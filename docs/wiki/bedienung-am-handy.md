# Bedienung am Handy

Den aktuellen Stand beschreibt [Karte und Profile](../karte-und-profile.md#auf-dem-handy).

- **2026-12-24**: Entscheidung des Projektinhabers: Am Handy zählt Übersicht vor Vollständigkeit der Bedienelemente. Symbole dürfen ohne Beschriftung stehen, und was die Finger schon können (Zoomen), braucht keinen Knopf.
- **2026-12-24**: Anlass: Auf einem iPhone mit Browserleisten (393 × 663 px) belegten Kopf, Titel und Schalter rund 280 px, das Netz begann erst danach, Legende und Zoom lagen unter dem Rand. Nach dem ersten Umbau (#82) begann das Netz mit Auswahl bei 192 px, nach dem zweiten bei 118 px.
- **2026-12-24**: Entscheidung der Leitung: Eine Auswahl lässt sich mit einem Tipp aufheben (Kreuz neben dem Profil, Zeichen des Atlas). Ein Tipp auf die leere Karte hebt sie bewusst nicht auf, weil er am Handy leicht versehentlich passiert.
- **2026-12-24**: Entscheidung des Projektinhabers: Das Kreuz löst nur den Fokus und zoomt nicht heraus. Zuvor (#82) führte es in die Gesamtansicht zurück. Dafür bleiben der Knopf „Gesamtansicht“ und das Zeichen des Atlas.
- **2026-12-24**: Entscheidung des Projektinhabers: Auch „Mittelbare Beteiligungen anzeigen“ wird am Handy ein Zeichen, damit eine Zeile entfällt. Zuvor (#82) war der Text dort geblieben, weil er eigens nach Verständlichkeit gewählt worden war. Was das Zeichen bewirkt, steht nach dem Antippen unter dem Namen. Ein symmetrischer Bogen über drei Punkte wurde verworfen, er sah aus wie ein Kopfhörer. Der Button selbst soll nach #94 entfallen, siehe [Beteiligungsrechnung](beteiligungsrechnung.md).
- **2026-12-24** (`5872057`): Tests bedienen das Handy wie ein Nutzer: `tests/controls.ts` zoomt dort mit zwei Fingern und geht über Kreuz und „Gesamtansicht“ zurück zu allen Institutionen.
- **2026-12-24** (#94): Die Ansichten „Einfluss“ und „Vermögen“ teilen sich ein rundes Zeichen in der Namenszeile. Welche an ist, steht unter dem Namen, der Hinweis in einer Zeile unter dem Netz.
- **2026-12-24** (#94): Der Platz unter dem Netz bleibt 26 px, auch für zwei Hinweiszeilen. Mit 40 px wurden bei 393 × 659 dichte Netze in allen Ansichten zu Ringen. Die CI hat es im iPhone-Lauf gefunden; die lokalen Handyfenster sind höher, deshalb prüft ein Test diese Größe.
