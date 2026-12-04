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
- `application/`: the Plan module in `plan/`, which holds every record and runs every write as one `PlanStorage` transaction. `context/PlanProvider.tsx` puts it in context, and views read it through `usePlan` and `useDailyScheduleView` in `hooks/`.
- `components/`: views in `views/`, feature components such as `tasks/`, shadcn primitives in `ui/`.

A new operation goes in an operation file under `application/plan/` and reaches views through `usePlan`. Code outside `plan/` imports it only from `plan/index.ts`, which lint enforces. A new record type also needs a store in `repositories/planStorage.ts`, both adapters, and its Dexie table in `repositories/dexie/db.ts`.
