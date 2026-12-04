## Agent skills

### Issue tracker

GitHub Issues (`gh`). See `ai_docs/issue-tracker.md`.

### Triage labels

Default canonical roles (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`). See `ai_docs/triage-labels.md`.

### Domain docs

Single-context (`GLOSSARY.md` + `ai_docs/adr/`). See `ai_docs/domain.md`.

### Ticket workflow (Phase 3)

Commit before `code-review`, then review against `phase-3/mvp`. PRs target `phase-3/mvp`, never `main`. See `ai_docs/phases/phase_3_implementation.md`.

## Code map

A feature runs through four layers under `src/`. Open the layer you need rather than reading every file:

- `domain/`: pure rules and models (validation, ranking, building and editing records), each beside its test.
- `repositories/`: the storage contract in `planStorage.ts` with its contract suite, the Dexie implementation, and `memory/` for tests.
- `application/`: providers in `context/` holding state and actions, exposed through hooks in `hooks/`.
- `components/`: views in `views/`, feature components such as `tasks/`, shadcn primitives in `ui/`.

A new provider is composed in `src/main.tsx` and wraps `AppLayout` in `components/layout/AppLayout.test.tsx`; its Dexie table is typed in `repositories/dexie/db.ts`.
