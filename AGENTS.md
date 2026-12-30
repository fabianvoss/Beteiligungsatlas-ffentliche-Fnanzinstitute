## Agent skills

### Start here

Issue #1 is the roadmap: what is missing for version 1 and in which order. The rules for leading and doing the work are at the top of `docs/wiki/arbeitsweise.md`, scope and inclusion criteria in `docs/umfang.md`.

### Issue tracker

Issues and specs are tracked in GitHub Issues. For creating, fetching, and updating tickets, see `docs/agents/issue-tracker.md`.

### Triage labels

Use the five default triage roles. See `docs/agents/triage-labels.md` before triaging issues.

### Domain docs

Single-context: root `GLOSSARY.md` and `docs/adr/`. See `docs/agents/domain.md` before exploring the domain or making architectural decisions.

### Research

Before briefing or doing research or a Belegprüfung on `data/`, read `docs/agents/recherche.md`.

### Code design

New features and larger changes start from a spec that names the modules and their interfaces; the order of steps is in `docs/wiki/arbeitsweise.md`. Any change that adds behaviour to `src/` follows the `codebase-design` skill: load it before deciding where the new code goes. New behaviour with its own reason to change gets its own module with a small interface, not another section in an existing file. If it must go into a file of more than 1,000 lines, say why in the PR body. `code-review` checks this as a repo standard. Splitting existing files is a separate task, never part of a bug fix.

### Waiting and local checks

A subagent waits at most 270 seconds per tool call (`timeout 270 …`, then ask again). After five minutes without a call its whole history is processed anew, which costs far more than another look. Locally run the domain tests and the browser specs the change touches. For release acceptance follow [#216](https://github.com/fabianvoss/Beteiligungsatlas-ffentliche-Fnanzinstitute/issues/216): the full `all-nets.spec.ts` corpus is opt-in diagnostics; the full map comparison (`--all`) belongs to CI. Research packages follow `docs/agents/recherche.md`.

### Prototypes

A prototype shows one aspect and is thrown away. Build it as one self-contained HTML page on a throwaway branch, with only the data and behaviour the question needs. Never merge it into `main`, `build.ts` or GitHub Pages, and run no CI for it. The project lead hands it to the user as a private artifact.

### Wiki

Dated project history (rules, decisions, recurring problems) lives in `docs/wiki/`. Read `docs/wiki/index.md` before planning work or making a decision, and record durable findings there. The repo is public: record the rule or decision itself, never remarks about a person, and no personal data.
