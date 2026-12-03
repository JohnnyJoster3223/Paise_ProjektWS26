# Coding Standards

Judgement rules for review. Mechanical rules (tier import boundaries, reading the system time, formatting, types) are enforced by ESLint, Prettier, and TypeScript in CI. Leave those to the tooling.

Architecture: `ai_docs/adr/`. Phase 3 deviations: `docs/implementation.md` §2. Vocabulary: `GLOSSARY.md`.

## Domain and naming

- **Glossary terms.** Names of types, functions, variables, tests, and UI labels use `GLOSSARY.md` terms (`ScheduleCandidate`, `isReserved`, `availabilityWindow`), never the synonyms it lists under _Avoid_.
- **Business rules live in the Domain Core.** Ranking, reservation, clipping, consistency rules, and input validation are pure Domain Core functions. Hooks orchestrate; components render; repositories store. A rule computed inside a hook, a component, or a repository is a finding even when lint passes.
- **Time is a parameter.** Domain functions take `now`; providers use their injected clock. Code that derives "today" or a deadline instant from anything other than these is a finding.

## State and persistence

- **Pessimistic updates.** Application state changes only after the repository call resolves. On rejection, state stays as it was and the error is exposed to the UI (NFR-04).
- **Failed loads block writes.** Until a provider's start-up read succeeds, it refuses writes, and the UI makes no claim about the data (no "No tasks yet"). A list built on a failed read misrepresents what is saved (NFR-04).
- **Atomic multi-record writes.** A change that touches a task or window and the daily schedules it affects goes through one repository operation in one transaction (ADR-0002, Decision 7), never several sequential saves.
- **Validated input only.** Nothing reaches a repository without passing the Domain Core's validation. User-facing error messages say what to fix.

## Tests

- **Behaviour through public interfaces.** Tests call a module's exported functions or a provider's hook and assert on observable results: returned values, exposed state, records read back. A test that reaches into internals, asserts call order, or mocks a Domain Core function is a finding.
- **Deterministic time.** Tests pass a fixed `now` or a fixed clock. Fake timers and real-clock reads are findings.
- **Schedule invariants.** Every test that produces a daily schedule asserts the invariants: no overlaps, every allocation inside a window, no split tasks, no completed tasks placed.

## Dependencies and documentation

- **Justified dependencies.** A new runtime dependency is justified in its PR by the complexity it removes. Dev dependencies need a one-line reason.
- **Deviations recorded twice.** A change that departs from the architecture adds an entry to `docs/implementation.md` §2 (baseline, change, why) and amends the affected ADR in `ai_docs/adr/`.
- **README stays runnable.** A change to setup, scripts, configuration, or required tooling updates the README in the same PR.
