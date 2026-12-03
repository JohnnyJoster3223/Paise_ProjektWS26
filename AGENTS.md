## Agent skills

### Issue tracker

GitHub Issues (`gh`). See `ai_docs/issue-tracker.md`.

### Triage labels

Default canonical roles (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`). See `ai_docs/triage-labels.md`.

### Domain docs

Single-context (`GLOSSARY.md` + `ai_docs/adr/`). See `ai_docs/domain.md`.

### Ticket workflow (Phase 3)

Branch `mvp/<NN>-<slug>` off `phase-3/mvp`. Commit before `code-review`, then review against `phase-3/mvp`. PRs target `phase-3/mvp`, never `main`. See `ai_docs/phases/phase_3_implementation.md`.
