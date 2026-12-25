# Cloud-Umgebung

- **2026-12-23**: In der Umgebung „Default“ waren die Quellen der Institute gesperrt (geprüft: nordlb.de, dsgv.de, kfw.de, gesetze-im-internet.de), auch für WebFetch. Tickets, die neue Primärquellen brauchen, ließen sich dort nicht bearbeiten. Die Umgebung „Recherche“ hatte unbeschränkten Netzzugang, erfordert aber eine neue Sitzung.
- **2026-12-23**: In Cloud-Sitzungen funktionierte nur `gh api` (REST). `gh issue` und `gh pr`, wie in [`docs/agents/issue-tracker.md`](../agents/issue-tracker.md) beschrieben, wurden abgewiesen. Am selben Tag um die REST-Varianten ergänzt.
- **2026-12-23**: Typprüfung, 55 Fachtests, Build und Browser-Tests (54 bestanden, 2 übersprungen, rund 45 Sekunden) waren auf `b519c6e` grün.
- **2026-12-23**: Der vorinstallierte Browser passte nicht zur Playwright-Version des Projekts (1.66.1). Seither liest `playwright.config.ts` den Pfad aus `CHROMIUM_PATH`: `CHROMIUM_PATH=/opt/pw-browsers/chromium pnpm exec playwright test --trace off`.
- **2026-12-23**: `tests/regions.spec.ts:4` (Mobil) schlug auf `109a227` in einem von zwei Gesamtläufen fehl und bestand danach einzeln zwölfmal hintereinander. Die Ursache ist offen. In einem gedrosselten Nachbau öffnete der Klick auf die Kante „Land Hessen → Helaba“ in 4 von rund 390 Läufen den Dialog nicht (in den 2 näher erfassten Fällen hatte die Schaltfläche den Fokus). Ob das der ursprüngliche Fehler ist, ist nicht belegt. Mit angehängter Ereignisaufzeichnung trat es in rund 2.000 ähnlichen Läufen nicht auf. Weiterverfolgt in #54. Bei einem Fehlschlag legt die CI `test-results/` als Artefakt ab. Lokal überschreibt der nächste Lauf diesen Ordner, also vorher `error-context.md` sichern.
- **2026-12-23**: In der Sitzung zu #29 war der Netzzugang offen. Die Websites der Sparkassen Scheeßel und Harburg-Buxtehude brachen Abrufe dennoch ab. Siehe [Recherchenotiz](../research/sparkassen-niedersachsen-referenzfall.md).
- **2026-12-23**: `tesseract` war in der Cloud-Sitzung zu #30 Paket 4 nicht vorinstalliert, `apt-get install tesseract-ocr tesseract-ocr-deu` funktionierte. Manche Amtsblätter sind reine Bildscans (Stadt Osnabrück).
- **2026-12-23**: Klicks auf Suchtreffer blieben auf dem iPhone wirkungslos. WebKit (Safari und alle Browser auf dem iPhone) gibt angeklickten Schaltflächen keinen Fokus, das Suchfeld schloss die Liste deshalb vor dem Klick. Die Browser-Tests liefen nur mit Chromium und zeigten das nicht. Folgerung: Schließen beim Verlassen nie allein an `onBlur` ohne `relatedTarget` hängen; `tests/search.spec.ts` ahmt das Verhalten nach.
- **2026-12-24**: Die CI prüft zusätzlich mit WebKit und den Maßen eines iPhones (Projekt „iPhone“, Job `iphone`, zwei Teilläufe mit je einem Worker). In der Cloud-Sitzung war WebKit nicht vorinstalliert, diese Tests liefen nur in der CI eines Entwurfs-PRs. Wo WebKit installiert ist: `pnpm build && WEBKIT=1 pnpm exec playwright test --project=iPhone --trace off`. (Teils überholt, siehe den Eintrag zum Setup-Skript unten: WebKit lässt sich nachladen.) Fehlersuche ohne WebKit: Chromium mit `devices["iPhone 15"]` (ohne `defaultBrowserType`) zeigt alles, was nur an den Maßen liegt.
- **2026-12-24**: Was mit WebKit anders ist:
  - Tests unterscheiden nach Eigenschaften (`hasTouch`, Fensterbreite), nicht nach Projektnamen. Das iPhone-Fenster ist nur 659 px hoch, Teile des Netzes liegen darunter.
  - Kein Mausrad, und Playwright kann nur einzeln tippen. Ziehen und Aufziehen ahmt `tests/atlas.spec.ts` mit Zeigerereignissen nach.
  - Wird die Fenstergröße erst nach dem Laden vergrößert, rechnet „im Bild“ (`toBeInViewport`) weiter mit der alten Höhe.
  - Eine Testseite ohne `viewport`-Meta wird 980 px breit ausgelegt; `tests/render.ts` setzt es.
  - Ohne Grafikkarte zeichnet WebKit um ein Vielfaches langsamer als Chromium. Eine Aufzeichnung (`--trace`) bremst zusätzlich und verfälscht Zeitmessungen.
- **2026-12-24**: Der wandernde Lichtpunkt ließ WebKit in jedem Bild alle Symbole neu zeichnen (in der CI 240 ms je Bild, hinter dem geöffneten Profil 390 ms). Seither liegen die Linien auf einer eigenen Ebene (29 ms), und der Punkt ruht, solange das Profil den ganzen Bildschirm deckt. Folgerung: Dauerhaft laufende Animationen auf eine eigene Ebene legen.
- **2026-12-24** (gefunden in #80): WebKit animiert den CSS-Übergang auf `d` nicht. Beim Umschalten auf mittelbare Beteiligungen springen die Linien ans Ziel, während die Symbole gleiten; kein Test deckt das ab. Offen in [#81](https://github.com/fabianvoss/Beteiligungsatlas-ffentliche-Fnanzinstitute/issues/81).
- **2026-12-24**: Belegabgleich (`pnpm belege`) über den ganzen Bestand: 2.686 Belege aus 353 Quellen. Mehrere Server brachen Abrufe aus der Cloud-Sitzung ab (unter anderem gesetze-im-internet.de, dokumente.landtag.rlp.de, helaba.com) oder antworteten mit 403 oder 404. Solche Quellen bleiben „nicht lesbar“; das Ergebnis hängt deshalb vom Ort und Zeitpunkt des Laufs ab. Node nutzt den Proxy der Sitzung nur mit `--use-env-proxy`, das pnpm-Skript setzt es.
- **2026-12-24**: Die zum Lockfile passenden Browser (Chromium 1260, WebKit 2413) ließen sich in einer Sitzung mit unbeschränktem Netz nachladen, obwohl das Image `PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1` setzt. Die ganze Testfolge einschließlich iPhone lief damit ohne `CHROMIUM_PATH` grün. Geladen wird von `cdn.playwright.dev`; ob die Umgebung „Default“ das zulässt, ist nicht geprüft. Erprobtes Setup-Skript, ausgeführt im Ordner über dem Repository (in einer neuen Umgebung noch nicht gelaufen):

  ```sh
  if [ -d Beteiligungsatlas-ffentliche-Fnanzinstitute ]; then
    (cd Beteiligungsatlas-ffentliche-Fnanzinstitute &&
      pnpm install --frozen-lockfile &&
      pnpm exec playwright install --with-deps chromium webkit)
  fi
  ```

  Ohne dieses Skript gilt weiter `CHROMIUM_PATH`, oder man führt den letzten Befehl einmal in der Sitzung aus.

- **2026-12-24**: Die Browser-Jobs der CI laufen seither auf `ubuntu-24.04` wie die Sitzungen (vorher `ubuntu-latest`, damals 26.04). Damit sollen Browser-Builds, FreeType und Systemschriften übereinstimmen. Beides nur zusammen anheben. In den geprüften Ansichten (Start, NORD/LB, Land Niedersachsen, SVN, mit Chromium) stammte jedes Zeichen aus der mitgelieferten IBM Plex Sans; zusätzliche Schriften waren dafür nicht nötig.
- **2026-12-24**: WebKit-Tests nebeneinander liefen lokal in das Zeitlimit (dichte Netze). Das Projekt „iPhone“ läuft deshalb wie in der CI mit einem Worker. Die ganze Folge dauerte so knapp 8 Minuten.
- **2026-12-24**: Sechs gleichzeitige Sitzungen haben das 5-Stunden-Limit nach etwa einer Stunde ausgeschöpft; vier Aufträge standen von 14:30 bis 18:10 UTC still, der geplante Blick um 15:30 UTC lief ebenfalls ins Limit. Folgerung: höchstens drei Recherchen zugleich, und den geplanten Blick kurz nach das Zurücksetzen legen (`rate_limit_info` in `get_session` nennt Limit und Zeitpunkt, `list_events` mit `rate_limit_event` die Auslastung).

Folgen für die Planung: [Ausbaureihenfolge](ausbaureihenfolge.md).

- **2026-12-24**: Unter einer unveränderten Adresse kann eine neue Fassung liegen: Der Beteiligungsbericht des Regionalverbands Saarbrücken war inzwischen der Jahrgang 2023, die DSGV-Verbandsübersicht hatte den Satz zum SVB umformuliert. Beim Berichtigen eines Auszugs deshalb auch Titel, Fassung und Stichtag der Quelle prüfen. gesetze-im-internet.de war nicht abrufbar; der Wortlaut der Präambel wurde an der [Textausgabe der bpb](https://www.bpb.de/system/files/dokument_pdf/bpb_Grundgesetz_DE_2025.pdf) geprüft.

- **2026-12-25** ([#122](https://github.com/fabianvoss/Beteiligungsatlas-ffentliche-Fnanzinstitute/issues/122)): Zweimal (#118, #121) lief ein iPhone-Job in das Zeitlimit von 25 Minuten, weil der Ubuntu-Spiegel die Systempakete für WebKit zu langsam lieferte. Kein Test war gelaufen, ein einmaliger Neustart half.
- **2026-12-25** (#119): Wird eine Sitzung in der App von Hand angehalten, nimmt sie ein weitergegebenes „Weiter“ der Leitung nicht an. Der Projektinhaber muss dort selbst schreiben.
