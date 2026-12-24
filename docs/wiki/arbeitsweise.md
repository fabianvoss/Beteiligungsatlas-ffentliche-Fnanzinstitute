# Arbeitsweise und Befugnisse

## Regeln

Alle vom 2026-12-23.

- Leitung: eine Claude-Sitzung mit dem Skill `ea`. Entscheidungen zu Umfang und Darstellung trifft der Projektinhaber.
- Pull Requests werden ohne Rückfrage gemergt, sobald die CI grün ist. Ein Merge auf `main` veröffentlicht den Atlas auf GitHub Pages.
- Dokumentation darf direkt auf `main`. Daten und Code laufen über Pull Requests, damit die CI vor der Veröffentlichung prüft.
- Vorgaben im Repository dürfen angepasst werden.
- Abnahme im Browser über GitHub Pages. Nach jeder Etappe geht ein Link mit einem Hinweis auf das Neue an den Projektinhaber.
- Gemeldet werden fertige Ergebnisse, offene Entscheidungen und ernsthafte Blockaden, keine Zwischenstände.
- Je Aufgabe das günstigste Modell, das sie zuverlässig erledigt (Stufen klein, mittel, groß in der Spec). Bei wesentlichen Fehlern eine Stufe höher wiederholen; häufen sie sich, die Stufe der ganzen Aufgabenart anheben.
- Recherche ist ohne Einschränkung erlaubt und läuft in Sitzungen der Umgebung „Recherche“, siehe [Cloud-Umgebung](cloud-umgebung.md).
- Jede Recherche prüft ein zweiter Agent ohne Kenntnis der Erfassung am Original. Das überträgt das Muster von `code-review` (`mattpocock/skills@6634aff`) auf Daten.
- Das Wiki ist öffentlich: nur Regeln und Entscheidungen, keine Angaben zu Personen.

## Erfahrungen

- **2026-12-23**: Die mittlere Modellstufe genügte für Recherche und Belegprüfung. Der Review der Beteiligungsrechnung (große Stufe) fand zwei irreführende Anzeigen und einen Absturz. Beide Prüfungen bleiben Pflicht.
- **2026-12-23**: In den Paketen 1 bis 4 der Sparkassen (#58, #61, #62, #67) waren Namen, Sitze, Träger und Auszüge fast ausnahmslos richtig. Falsch waren Negativaussagen („nicht gefunden“, „nicht abrufbar“, Zahl der durchsuchten Ausgaben) und einzelne Seitenangaben. Die Belegprüfung sucht deshalb jede als fehlend vermerkte Quelle selbst noch einmal.
- **2026-12-23**: Große Recherche-Sitzungen füllen ihren Kontext nach etwa zwei Paketen. Seit Paket 3 bekommt jedes Paket eine frische Sitzung, die auf dem vorherigen Branch aufsetzt.
- **2026-12-23**: Ein Nutzungslimit unterbrach alle Sitzungen für rund drei Stunden. Ein geplanter Termin kurz nach dem Zurücksetzen stößt sie wieder an; Recherchen pushen Zwischenstände früh.

- **2026-12-24**: Rückblick auf #48 (PR #79). Zwei Muster traten nicht zum ersten Mal auf:
  - „Nicht gefunden“ und „nicht abrufbar“ sind die unsichersten Aussagen einer Recherche. Die unabhängige Prüfung fand alle acht Oldenburger Anteile in einem Bericht, den die Notiz als nicht abrufbar führte. Prüfaufträge nennen deshalb die offenen Punkte ausdrücklich und lassen selbst danach suchen, auch in anderen Jahrgängen.
  - Drei Läufe der CI waren rot, weil Beschriftungen lokal nur um Bruchteile eines Pixels passten. Knappe Fälle vor dem Push mit breiterer Schrift messen, siehe [Dichte Netze](dichte-netze.md).
- **2026-12-24**: Entscheidung des Projektinhabers: Die Leitung delegiert jede Umsetzung, auch kleine Änderungen an der Oberfläche. Selbst übernimmt sie nur Absprachen, Aufträge, Durchsicht, Merge und Wiki. Überholt ist die frühere Praxis, kleine Änderungen im direkten Wechsel selbst zu bauen.
- **2026-12-24**: Eine Belegprüfung stand nach einem Nutzungslimit rund drei Stunden still, ohne dass es auffiel, denn eine unterbrochene Sitzung meldet sich nicht. Zu jedem Auftrag gehört seitdem ein geplanter Blick auf den Stand der Sitzung.
- **2026-12-24**: Retro und Lint gehören fest zum Ablauf: eine Retro nach etwa jeder fünften Sitzung, zuerst dort, wo etwas schiefging, und ein Lint des Wikis nach jedem Länderpaket. Bis dahin gab es bei über 30 Sitzungen eine einzige Retro und keinen Lint. Einen täglichen Kontrolltermin hat der Projektinhaber abgelehnt; geplante Blicke gibt es nur auf laufende Aufträge.
- **2026-12-24**: Sichtbares entfällt nur nach Rückfrage beim Projektinhaber, wenn er es nicht selbst genannt hat (Anlass: blasse Umgebung in der Detailansicht, #100).
- **2026-12-24**: Retro über #87, #89, #30 (Paket 5) und die Belegprüfung zu #96. Beauftragt sind ein maschineller Abgleich der Auszüge mit der genannten PDF-Seite, eine gemeinsame Auftragsseite für Recherchen, gleiche Browserstände lokal und in der CI sowie Zeitgrenzen für CI-Jobs. Befunde einer Belegprüfung arbeitet künftig eine frische Sitzung ein, weil die erfassende dann schon einen vollen Kontext hat. In einem Branch arbeitet nur eine Sitzung zugleich. Die Ordnung der Nachbarn im Netz, Ursache wiederkehrender roter Lagetests, geht in die Fragerunde zu [#102](https://github.com/fabianvoss/Beteiligungsatlas-ffentliche-Fnanzinstitute/issues/102). Verworfen wurden Wiederholungen und größere Toleranzen in Tests sowie der Belegabgleich in der CI, weil er von fremden Servern abhängt.
- **2026-12-24**: Belegprüfung zu #104 (Brandenburg und Berlin): Alle 199 Auszüge hielten dem maschinellen Abgleich stand, trotzdem fehlten sechs belegte Quoten. Eine Tabelle war ein Bild, eine andere stand in einem Bericht, der schon als Quelle erfasst war. Der Abgleich ersetzt die unabhängige Prüfung also nicht. Die Regel dazu steht seither in `docs/agents/recherche.md`.
- **2026-12-24**: Absprache zur Modellwahl: Die Leitung bleibt auf der großen Stufe, weil der Projektinhaber nur das Ergebnis im Browser abnimmt und ein übersehener Fehler dort nicht auffällt. Recherche und Umsetzung laufen auf der mittleren Stufe. Code, der Beteiligungen rechnet, prüft vor der Veröffentlichung immer die große Stufe; findet sie bei #94 grobe Rechenfehler, geht auch die Umsetzung solcher Aufgaben an sie. (Die Regel „immer“ ist ersetzt, siehe den letzten Eintrag zur Prüfung auf der großen Stufe.) Der größte Teil der Kosten der Leitung (grob geschätzt 80 %) entsteht durch das Wiederlesen des langen Gesprächs, deshalb wird der Verlauf früher zusammengefasst und Dauerhaftes sofort hier festgehalten.
- **2026-12-24**: Alle Sitzungen des Repos fassen ihren Verlauf auf Wunsch des Projektinhabers früher zusammen: `autoCompactWindow` in `.claude/settings.json` steht auf 250.000 Token. In der leitenden Sitzung löste derselbe Wert bei rund 212.000 aus, weil Reserven abgehen; vorher lag die Schwelle bei 367.000. (Wert ersetzt, siehe unten)
- **2026-12-24**: Ob die mittlere Stufe je fertiger Aufgabe wirklich günstiger ist, wurde bis dahin nicht gemessen. Je Token kostete sie nach Listenpreis die Hälfte der großen Stufe. Vorgesehen ist ein Vergleich: Ein Land erfasst die große Stufe, verglichen werden die Kosten aus Erfassung, Belegprüfung und Nacharbeit je Institution sowie die Zahl der Befunde.
- **2026-12-24**: Auf Nachfrage des Projektinhabers festgelegt: Jede Codeänderung läuft über die Skills von Matt Pocock, also Umsetzung nach `tdd` und danach `code-review` in einer eigenen Sitzung, auch bei kleinen Änderungen an der Oberfläche. Bis dahin nannten nicht alle Codeaufträge die Skills, und kleinere Änderungen gingen ohne eigene Codeprüfung online. (Ablauf ersetzt durch den nächsten Eintrag)
- **2026-12-24**: Auf Vorschlag des Projektinhabers läuft jede Codeänderung über den Skill `implement`. Er enthält beides: Umsetzung nach `tdd`, danach `code-review` durch eigene Unteragenten und die Behebung der Funde in derselben Sitzung. Eine zusätzliche Prüfung in einer eigenen Sitzung auf der großen Modellstufe bekommt nur Code, der Beteiligungen berechnet (ersetzt durch den nächsten Eintrag). Der Skill lässt sich nicht vom Modell selbst aufrufen (`disable-model-invocation`), der Auftrag verweist deshalb auf `.claude/skills/implement/SKILL.md` und nennt das Ticket und `origin/main` als Vergleichspunkt für die Prüfung.
- **2026-12-24**: Klarstellung des Projektinhabers zur Prüfung auf der großen Stufe: Die eigene Prüfsitzung mit Nachrechnen aller Institutionen ist einmalig für #94 vorgesehen, um die Arbeit der mittleren Stufe zu beurteilen. Eine Dauerregel ist sie nicht. Danach genügt `implement` mit dem enthaltenen `code-review`, auch für Code, der Beteiligungen berechnet. Findet die Prüfung bei #94 grobe Rechenfehler, setzt die große Stufe solche Aufgaben selbst um.
- **2026-12-24**: `autoCompactWindow` in `.claude/settings.json` auf Wunsch des Projektinhabers von 250.000 auf 300.000 Token angehoben. Der Wert im Repo hat Vorrang vor dem, den `/autocompact` in einer Sitzung setzt.

Siehe auch [Skills](skills.md) und [Ausbaureihenfolge](ausbaureihenfolge.md).
