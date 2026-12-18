# Testing

## 1. Test Strategy

The Smart Task Manager was developed using **Test-Driven Development (TDD)** during Phase 3. The documented ticket workflow defined the expected behaviour and test interfaces before implementation, with developer approval of those interfaces.

The development process followed the Red–Green–Refactor cycle:

1. **Red:** Write a test for the expected behaviour and run it to verify that it fails before the required functionality exists.
2. **Green:** Implement the functionality until the test passes.
3. **Refactor:** Review and improve the implementation while keeping the tests passing.
4. **Verify:** Run the full set of project checks, review the changes against the ticket and coding standards, and submit the pull request for human review.

This test-first approach established rules for valid input, priority order and schedule allocation early in development. It reduced the risk of invalid inputs, overlapping allocations and inconsistent data becoming accepted behaviour. Additional regression tests were introduced when reviews uncovered defects.

Tests exercise public interfaces and observable results, such as returned values, rendered task lists and stored records. Domain tests use a fixed point in time, and application tests use an injected clock so that date-dependent behaviour can be reproduced.

The workflow and review process are documented in [AI Usage](ai-usage.md), [Coding Standards](../CODING_STANDARDS.md) and [PR #34](https://github.com/JohnnyJoster3223/Paise_ProjektWS26/pull/34).

## 2. Test Scope

### Unit tests

Unit tests exercise the pure business logic in the Domain Core directly. They cover normal behaviour, invalid inputs and boundary cases.

| Area | Test location | What is tested | Test cases |
| --- | --- | --- | ---: |
| Task management | `src/domain/tasks/*.test.ts` | Task creation, editing, completion, reopening and input validation | 47 |
| Availability | `src/domain/availability/*.test.ts` | Creation and validation of availability windows, including invalid times | 14 |
| Prioritization | `src/domain/priority/calculatePriority.test.ts` | Urgency, importance, default values, tie-breaking and ranking | 29 |
| Scheduling | `src/domain/scheduling/*.test.ts` | Candidate selection, merging windows, allocation, overflow, reservation, next task and schedule consistency | 78 |
| Calendar dates | `src/domain/time/*.test.ts` | Local dates, week boundaries, year changes and daylight saving time | 16 |
| **Total** | **18 files** | | **184** |

The scheduling tests check rules such as placing tasks within availability windows, avoiding overlaps, keeping tasks in contiguous blocks and excluding completed tasks from new schedules.

### Integration tests

Integration tests exercise the interaction between the application layers, storage adapters and React components.

| Area | Test location | What is tested | Test cases |
| --- | --- | --- | ---: |
| Application | `src/application/plan/*.test.ts` | Initial loading, task and window operations, daily and weekly generation, concurrent changes and failed writes | 36 |
| React hook | `src/application/hooks/useDailyScheduleView.test.tsx` | Date changes, confirmed updates and stable results | 3 |
| User interface | `src/components/**/*.test.tsx` | Navigation, task editing and deletion, completion, error messages and the weekly calendar | 24 |
| Persistence | `src/repositories/**/*.test.ts` | Storage operations, record ordering, transactions, rollback and error handling | 45 |
| **Total** | **12 files** | | **108** |

Application tests generally use `InMemoryPlanStorage`. Its failure switches allow tests to verify that a failed read blocks subsequent writes and that a failed write preserves the last valid state (NFR-04).

Both storage adapters run the shared suite in `src/repositories/planStorageContract.ts` (21 cases per adapter). The in-memory adapter has three additional tests. The application test `planOnDexie.test.ts` also exercises concurrent deletion and schedule generation through Dexie using simulated IndexedDB.

### Structural tests

The two cases in `src/domain/siblingTests.test.ts` check that each Domain Core implementation file has a corresponding test file beside it. Plain model declarations are excluded. This check was introduced in [PR #38](https://github.com/JohnnyJoster3223/Paise_ProjektWS26/pull/38).

### Browser and acceptance testing

The automated suite was supplemented by browser walkthroughs of the MVP's Definition of Done and non-functional requirements.

[PR #56](https://github.com/JohnnyJoster3223/Paise_ProjektWS26/pull/56) records Claude's first acceptance pass on a fresh clone in Chromium on 4 December 2026.

| Acceptance area | Documented result |
| --- | --- |
| Task management and ranking | Passed: create, edit, confirm or cancel deletion, and update priority order |
| Daily planning | Passed: generate schedules inside valid windows and display tasks that do not fit |
| Usability (NFR-01) | Passed: next task and planned start time visible without opening task details |
| Accessibility (NFR-02) | Passed: scheduled, unscheduled and completed states distinguishable through labels and icons |
| Data persistence (NFR-03) | Passed: tasks, completion states, windows and schedules retained after page reload |
| Data integrity (NFR-04) | Passed: forced IndexedDB write failures displayed errors and preserved the previously saved data |

The same PR contains a checked-off human acceptance checklist, including persistence across browser restart. The fields for the person conducting the walkthrough, date and browser are blank, so those details cannot be verified from the recorded checklist.

The weekly scheduling extension ([PR #57](https://github.com/JohnnyJoster3223/Paise_ProjektWS26/pull/57)) added automated tests for week boundaries, scheduling across weeks and calendar rendering. [Implementation](implementation.md#4-testing-approach) also records Chromium checks at viewport widths of 390 and 1280 pixels.

## 3. Test Tools and Execution

| Tool | Purpose |
| --- | --- |
| Vitest | Runs the automated TypeScript and React test suite and provides assertions and parameterized tests. |
| React Testing Library | Renders components and hooks and checks user-visible behaviour through simulated interactions. |
| jsdom | Provides the DOM environment for Vitest without launching a browser. |
| fake-indexeddb | Simulates IndexedDB so Dexie transactions and storage behaviour can be tested locally and in CI. |
| TypeScript, ESLint and Prettier | Check types, coding and architecture rules, and source formatting. |
| GitHub Actions | Runs the project checks automatically on pushes and pull requests targeting `main` or `phase-3/mvp`. |

After installing dependencies using `npm ci`, the tests can be run with:

```bash
npm test              # Run all automated tests once
npm run test:watch    # Run tests in watch mode during development
npm run check         # Run typecheck, lint, formatting, tests and build
```

The CI workflow runs the same five checks in sequence after dependency installation. See [package.json](../package.json), [Vitest configuration](../vite.config.ts) and [CI workflow](../.github/workflows/ci.yml).

## 4. Review Findings and Regression Tests

Claude Code supported implementation and review throughout Phase 3. Several pull requests document how test-first development and review worked together.

| Pull request | Finding and resulting verification |
| --- | --- |
| [#31](https://github.com/JohnnyJoster3223/Paise_ProjektWS26/pull/31) – Task capture | Review found that a failed initial load still allowed task creation, potentially displaying an incomplete list. A failing test was added before the fix that blocks writes until loading succeeds. |
| [#34](https://github.com/JohnnyJoster3223/Paise_ProjektWS26/pull/34) – Task completion | Completing an already completed task caused an unnecessary write. A test now verifies that repeating the same operation leaves the state unchanged. |
| [#42](https://github.com/JohnnyJoster3223/Paise_ProjektWS26/pull/42), [#53](https://github.com/JohnnyJoster3223/Paise_ProjektWS26/pull/53) – Schedule consistency | Concurrent deletions could overwrite each other's changes. The first fix introduced a regression test for simultaneous deletions. A later review found a similar race between deletion and generation. The Plan module moved generation into the storage transaction and added a Dexie integration test for that race. |
| [#50](https://github.com/JohnnyJoster3223/Paise_ProjektWS26/pull/50) – Storage contract | The two adapters returned records with identical sort keys in different orders. A shared test exposed the discrepancy and verified consistent ordering after the fix. |
| [#52](https://github.com/JohnnyJoster3223/Paise_ProjektWS26/pull/52) – Plan operations | Editing a task deleted by a concurrent operation returned a failure without setting the application error. Review identified the defect and a regression test verifies error reporting and preservation of stored data. |

These cases show how tests established the expected behaviour before implementation and how additional review helped identify interactions requiring further tests. The broader development history is recorded in [AI Usage](ai-usage.md).

## 5. Test Results and Quality Metrics

The GitHub Actions run on the `main` commit [`3e37de6`](https://github.com/JohnnyJoster3223/Paise_ProjektWS26/commit/3e37de6f687d1f2152d007f81610576389ebbebf) on 7 December 2026 reported the following results.

| Metric | Result |
| --- | ---: |
| Test files passed | 31 / 31 |
| Unit test cases passed | 184 / 184 |
| Integration test cases passed | 108 / 108 |
| Structural test cases passed | 2 / 2 |
| Total automated tests passed | **294 / 294** |
| Failed tests | 0 |
| Skipped tests reported | 0 |
| Test pass rate | **100%** |
| Vitest run duration | 2.71 s |
| Typecheck, lint, format check and production build | All passed |

The counts include parameterized test cases and each execution of the shared storage contract. The CI log also contains Dexie connection-closing messages during test database deletion. The persistence suites completed successfully.

Source: [GitHub Actions run #47830559503](https://github.com/JohnnyJoster3223/Paise_ProjektWS26/actions/runs/47830559503).

### Code coverage

A separate coverage run using Vitest and the V8 coverage provider (both version 5.1.2) was performed on 18 December 2026. All 294 tests passed again.

The measurement includes all 59 TypeScript and React source files under `src/`, including files that are not directly exercised by tests. Test files and the two test helpers (`planTestKit.ts` and `planStorageContract.ts`) are excluded.

| Coverage metric | Covered / Total | Coverage |
| --- | ---: | ---: |
| Statements | 745 / 783 | 95.14% |
| Branches | 431 / 464 | 92.88% |
| Functions | 294 / 308 | 95.45% |
| Lines | 651 / 681 | **95.59%** |

The results show that most of the application code is exercised by the automated tests. Remaining gaps include the availability form (`WindowForm.tsx`, 35% line coverage), parts of the planning view (`PlanView.tsx`, 79.48% line coverage), the `usePlan.ts` hook (80% line coverage), and the application startup and system clock.

The initial coverage run used Node.js 24.24.0 in an isolated local copy. Its source files and test configuration were verified against the reported `main` commit. A second run with Node.js 26.13.1 (the version used in the original CI run) reproduced all 294 passing tests and identical coverage results for each source file. The V8 coverage provider was installed temporarily for these measurements.

To reproduce the measurement after installing the project dependencies, temporarily install the matching V8 coverage provider and run:

```bash
npm install --no-save @vitest/coverage-v8@5.1.2
npm test -- --coverage --coverage.provider=v8 \
  --coverage.include='src/**/*.{ts,tsx}' \
  --coverage.exclude='src/**/*.test.{ts,tsx}' \
  --coverage.exclude='src/application/plan/planTestKit.ts' \
  --coverage.exclude='src/repositories/planStorageContract.ts'
```

### Measurement boundaries

The pass rate measures the results of the existing automated test suite. Code coverage measures how much of the source code is exercised during its execution. Neither metric guarantees that every possible behaviour has been tested. Coverage is currently a separate local measurement, with no configured CI coverage report or minimum coverage threshold. The sibling-test check verifies the presence of test files.

The browser walkthroughs provide acceptance evidence for the tested scenarios. The repository has no separate automated browser end-to-end suite, cross-browser test matrix, or documented performance benchmark. The Vitest duration is the duration of this CI test run.
