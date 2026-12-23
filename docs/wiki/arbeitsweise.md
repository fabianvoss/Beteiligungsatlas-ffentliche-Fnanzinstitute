# Arbeitsweise und Befugnisse

- **2026-12-23**: Der Projektinhaber überträgt der Claude-Sitzung mit dem Skill `ea` die Leitung des Projekts.
- **2026-12-23**: Der Projektinhaber entscheidet: Pull Requests dürfen ohne Rückfrage direkt gemergt werden, auch künftig. Ein Merge auf `main` veröffentlicht den Atlas auf GitHub Pages.
- **2026-12-23**: Bis dahin lief die CI nur nach einem Push auf `main` (Stand `b519c6e`). Weil ohne menschliche Prüfung gemergt wird, prüft der Workflow seither auch Pull Requests. Regel der Leitung: gemergt wird erst bei grüner CI.
- **2026-12-23**: Das Wiki liegt in `docs/wiki/`, gewählt von der Leitung. Das Repository ist öffentlich, deshalb keine persönlichen Daten.
- **2026-12-23**: Der Projektinhaber erlaubt, die Vorgaben im Repository anzupassen.
- **2026-12-23**: Der Projektinhaber erlaubt, direkt auf `main` zu pushen. Die Leitung nutzt das für Dokumentation. Daten und Code laufen weiter über Pull Requests, damit die CI vor der Veröffentlichung prüft.
- **2026-12-23**: Abnahme durch den Projektinhaber: Er beurteilt nur das Ergebnis im Browser über GitHub Pages, keinen Code und keine Screenshots. Nach jeder überschaubaren Etappe bekommt er einen Link mit einem Hinweis, was neu ist.
- **2026-12-23**: Die Leitung orientiert sich an den Skills von Matt Pocock. Eine eigene Prüfung für Rechercheergebnisse enthielten sie nicht (Stand `6634aff`): `research` verlangt Primärquellen und Belege, `code-review` prüft Code. Deshalb überträgt das Projekt das Muster von `code-review`: Ein zweiter Agent ohne Kenntnis der Recherche gleicht jede Angabe mit dem Original ab.
- **2026-12-23**: Der Projektinhaber möchte je Aufgabe das günstigste Modell, das sie zuverlässig erledigt. Die Spec nennt dafür die Stufen klein, mittel und groß. Bei wesentlichen Fehlern in der Prüfung wird eine Stufe höher wiederholt.
- **2026-12-23**: Der Projektinhaber erlaubt uneingeschränkte Recherche. Recherche-Tickets laufen in eigenen Sitzungen der Umgebung „Recherche“, siehe [Cloud-Umgebung](cloud-umgebung.md).
- **2026-12-23**: Der Projektinhaber erlaubt, die Modellstufe einer ganzen Aufgabenart anzuheben, wenn kleinere Modelle dort häufig schlechte Ergebnisse liefern.
- **2026-12-23**: Erfahrung aus der ersten Etappe: Die mittlere Modellstufe genügte für Recherche und Belegprüfung. Die Belegprüfung fand 5 Fehler in 91 Angaben, darunter eine übersehene Satzungsänderung. Der Review der Beteiligungsrechnung (große Stufe) fand zwei irreführende Anzeigen und einen Absturz. Beide Prüfungen bleiben Pflicht.
- **2026-12-23**: Paket 1 der Sparkassen (#58): sechs Sparkassen in rund 30 Minuten recherchiert, Prüfung in rund 15 Minuten. 59 von 64 Angaben bestätigt, kein falscher Name, Träger oder Auszug. Die fünf Abweichungen betrafen Aussagen darüber, was nicht gefunden oder nicht geprüft wurde. Solche Negativaussagen brauchen dieselbe Sorgfalt wie Belege.
- **2026-12-23**: Paket 2 der Sparkassen (#61): Alle Namen, Sitze, Träger und Auszüge bestätigt, wieder waren nur Negativaussagen falsch. Eine Satzung galt als „nicht gefunden“, stand aber im Amtsblatt; ein Bekanntmachungsdatum stand auf der letzten Seite derselben PDF; eine „nicht abrufbare“ Ausgabe öffnete sich im Browser. Die Belegprüfung sucht deshalb jede als fehlend vermerkte Quelle selbst noch einmal.
- **2026-12-23**: Große Recherche-Sitzungen füllen ihren Kontext nach etwa zwei Paketen. Ab Paket 3 bekommt jedes Paket eine frische Sitzung, die auf dem vorherigen Branch aufsetzt.
- **2026-12-23**: Der Projektinhaber empfindet laufende Zwischenmeldungen als unübersichtlich. Er möchte nur Nachrichten zu fertigen Ergebnissen (mit Link), zu Fragen oder Entscheidungen an ihn und zu ernsthaften Blockaden. Kein Bericht über CI, Merges, Teilschritte oder andere Sitzungen.

Siehe auch [Skills](skills.md) und [Ausbaureihenfolge](ausbaureihenfolge.md).
