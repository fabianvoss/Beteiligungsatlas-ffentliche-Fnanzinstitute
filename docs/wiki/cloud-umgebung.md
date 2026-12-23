# Cloud-Umgebung

- **2026-12-23**: In der Umgebung „Default“ waren die Quellen der Institute gesperrt (geprüft: nordlb.de, dsgv.de, kfw.de, gesetze-im-internet.de), auch für WebFetch. Tickets, die neue Primärquellen brauchen, ließen sich dort nicht bearbeiten. Die Umgebung „Recherche“ hatte unbeschränkten Netzzugang, erfordert aber eine neue Sitzung.
- **2026-12-23**: In Cloud-Sitzungen funktionierte nur `gh api` (REST). `gh issue` und `gh pr`, wie in [`docs/agents/issue-tracker.md`](../agents/issue-tracker.md) beschrieben, wurden abgewiesen.
- **2026-12-23**: Typprüfung, 55 Fachtests, Build und Browser-Tests (54 bestanden, 2 übersprungen, rund 45 Sekunden) waren auf `b519c6e` grün.
- **2026-12-23**: Der vorinstallierte Browser passte nicht zur Playwright-Version des Projekts (1.66.1). Seither liest `playwright.config.ts` den Pfad aus `CHROMIUM_PATH`: `CHROMIUM_PATH=/opt/pw-browsers/chromium pnpm exec playwright test --trace off`.

Folgen für die Planung: [Ausbaureihenfolge](ausbaureihenfolge.md).
