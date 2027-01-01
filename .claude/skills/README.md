# Skills von Matt Pocock

Unveränderte Kopie der 27 Skills des Plugins `mattpocock-skills` 1.3.2 aus
https://github.com/mattpocock/skills (Commit `6634aff3416b6cd9cc6ac825ab68349096ff35eb`).
Lizenz: MIT, siehe `LICENSE-mattpocock-skills`.

Zusätzlich `ea` und `software-factory` aus `skills/in-progress/` desselben Commits, ebenfalls
mit unverändertem `SKILL.md`. Beide Skills sind upstream noch Beta und nicht Teil des Plugins; sie können sich dort
ändern oder verschwinden.

Claude liest diesen Ordner direkt. Codex entdeckt dieselben Skills im Checkout über den
symbolischen Link `.agents/skills` auf diesen Ordner (Aufruf z. B. `$ea` statt `/ea`).
Für `software-factory` ist die Codex-Metadatei `agents/openai.yaml` lokal ergänzt:
Wie bei Claude ist nur der ausdrückliche Aufruf vorgesehen.

Die Repo-Konfiguration der Skills liegt in `docs/agents/`. Aktualisiert wird von Hand:
Skill-Ordner durch die neue Version ersetzen und den Stand hier anpassen. Den Link beibehalten;
bei einer Aktualisierung auch die Aufrufregeln in `agents/openai.yaml` prüfen.
