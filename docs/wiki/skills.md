# Skills

- **2026-12-23**: Abgleich mit `mattpocock/skills@6634aff`: Die 28 vorhandenen Skills (Stand `b519c6e`) waren identisch mit dem Upstream.
- **2026-12-23**: `software-factory` (Beta) aufgenommen. Der Skill liefert Begriffe und Fragen für den Entwurf einer Software Factory. Er richtet selbst keine Automatisierung ein.
- **2026-12-23**: Bewusst ausgelassen:
  - `git-guardrails-claude-code`: blockiert `git push` und widerspricht damit der [Merge-Befugnis](arbeitsweise.md).
  - `claude-handoff`, `loop-me`: überschneiden sich mit `handoff`, `ea` und `grilling`.
  - `setup-ts-deep-modules`: verlangt eine Paketstruktur unter `src/packages/`, für die der Code zu klein war.
  - `perfect-docs`, `writing-*`, `migrate-to-shoehorn`, `scaffold-exercises`: kein Bezug zum Projekt.

- **2027-01-01**: Die 29 Repo-Skills sind auch für Codex verfügbar. Ein symbolischer Link `.agents/skills` zeigt auf `.claude/skills`; die Inhalte werden nur einmal gepflegt. Für `software-factory` wurde die fehlende Codex-Aufrufregel ergänzt (nur ausdrücklich, wie bei Claude). Der lokale Skill-Scanner von Codex erkannte alle 29 ohne Modellaufruf.

Herkunft und Aktualisierung: [`.claude/skills/README.md`](../../.claude/skills/README.md).
