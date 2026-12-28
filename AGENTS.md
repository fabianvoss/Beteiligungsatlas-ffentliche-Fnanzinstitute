## Agent skills

### Issue tracker

Issues and specs are tracked in GitHub Issues. For creating, fetching, and updating tickets, see `docs/agents/issue-tracker.md`.

### Triage labels

Use the five default triage roles. See `docs/agents/triage-labels.md` before triaging issues.

### Domain docs

Single-context: root `GLOSSARY.md` and `docs/adr/`. See `docs/agents/domain.md` before exploring the domain or making architectural decisions.

### Research

Before briefing or doing research or a Belegprüfung on `data/`, read `docs/agents/recherche.md`.

### Prototypes

A prototype shows one aspect and is thrown away. Build it as one self-contained HTML page on a throwaway branch, with only the data and behaviour the question needs. Never merge it into `main`, `build.ts` or GitHub Pages, and run no CI for it. The project lead hands it to the user as a private artifact.

### Wiki

Dated project history (rules, decisions, recurring problems) lives in `docs/wiki/`. Read `docs/wiki/index.md` before planning work or making a decision, and record durable findings there. The repo is public: record the rule or decision itself, never remarks about a person, and no personal data.
