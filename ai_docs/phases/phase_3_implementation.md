# Phase 3: Implementation

**Goal:** implement the MVP from [mvp.md](../../docs/mvp.md) on the architecture from Phase 2, using AI in a controlled, reviewable way.

This is a condensed English summary of the professor's brief. Generic advice (small steps, understand the code, keep it modular) is omitted; only the requirements that shape *what we produce* are listed.

## Deliverables

- Source code in the Git repository, with traceable commits.
- `README.md`: install, configure, and start instructions. The app must start reproducibly from these alone.
- `docs/implementation.md`: overview of the implementation and key technical decisions, **including documented deviations from the planned architecture**.
- `docs/ai-usage.md`: selected AI-assisted development steps (see below).
- A runnable MVP demonstrating the core MVP features.

## Non-obvious requirements

- **Scope:** at least all *Must* requirements of the MVP. We target the full MVP scope (Must + Should in `mvp.md` §3.1), Musts first.
- **No new features while core MVP features are still broken.**
- **No configuration or credentials hard-coded in source.**
- **No unnecessary or unvetted dependencies.** Every runtime dependency must remove more complexity than it adds.
- **No known critical security problems**; AI code must be checked for missing validation and error handling.
- **AI usage evidence** (`docs/ai-usage.md`):
  - at least **three different** AI use cases, e.g. generating a feature/API, analysing and fixing a bug, refactoring;
  - selected prompts and their results;
  - at least **one example where AI-generated code had to be corrected or improved**;
  - the difference between the AI proposal and the final implementation must be traceable.
- **Tests:** systematic testing is formally due in Phase 4; we write domain and application tests now (test-first) anyway.

## Grading focus

1. Functionality: are the core MVP requirements met?
2. Code quality: structured, understandable, maintainable?
3. AI competence: was AI used sensibly and under control?
4. Problem solving: can the team analyse errors and improve AI output?
5. Traceability: are implementation and key steps documented?

The team must be able to explain central parts of the implementation.

## Workflow

One developer implements with AI; teammates review.

1. `/grill-with-docs`: decisions captured in [GLOSSARY.md](../../GLOSSARY.md) and [docs/implementation.md](../../docs/implementation.md).
2. `/to-spec`: one spec issue for the whole MVP.
3. `/to-tickets`: thin vertical slices as sub-issues of the spec, with blocking edges.
4. Per ticket, sequentially:
   - branch `mvp/<NN>-<slug>` off the integration branch `phase-3/mvp`;
   - `/implement #<issue>` (test-first via `tdd`, self-review via `code-review`);
   - PR into `phase-3/mvp` with an **AI notes** section: tool, key prompt, what the AI proposed, what was changed and why;
   - human review, then merge.
5. Final PR `phase-3/mvp` → `main`.

`/implement-spec` is deliberately not used: autonomous parallel implementation conflicts with per-ticket human review.

## Documentation timing

- `README.md` start instructions: written in the first (scaffold) ticket and kept true on every PR.
- `docs/implementation.md`: seeded with the grilling decisions; each ticket appends decisions it introduces.
- `docs/ai-usage.md`: compiled in a final docs ticket from the PRs' AI notes, plus a team reflection.

## Where decisions live

- `docs/adr/`: Phase 2 hand-in copy, **frozen**. Do not edit or consult; `ai_docs/adr/` holds the same decisions.
- `docs/architecture.md`: Phase 2 hand-in, **frozen**. Do not edit; it is the baseline that deviations are measured against.
- `ai_docs/adr/`: live ADRs for agents, amended with each Phase 3 deviation. New ADRs go here.
- `docs/implementation.md`: deviations from the Phase 2 architecture and Phase 3 technical decisions. Where it disagrees with an ADR, `docs/implementation.md` wins. A new deviation goes into both: rationale here, amended content in the ADR.
