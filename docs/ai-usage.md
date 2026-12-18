# AI Usage

---

## Project Description: Turning Bullet Points into README Content

- **Date:** October 14, 2026
- **AI tool:** ChatGPT 6: Medium
- **Purpose:** Turn the initial Smart Task Manager app notes into a project/product description of approximately 300 words or fewer.

### User Prompt (English Translation)

> I have the following task. I want to create the following app. I’ve jotted down these keywords:
>
> Smart Task Manager App  
> Task management with automatic prioritization  
> What does it do?  
> Anti-procrastination app  
> Creating custom tasks  
> Automated prioritization based on algorithms  
> Task weighting and automatic scheduling throughout the day
>
> Target Audience:  
> Combating procrastination, daily planning, time management, self-help
>
> Write me a particularly well-crafted project/product description in which you summarize the following points in a beautifully phrased summary of approximately 300 words or fewer. Focus solely on this summary; I’m not interested in any other information or questions at this time. Concentrate strictly on this first task and work with precision. Don’t get carried away!

### AI Contribution

The assistant turned the supplied app notes into a project/product description covering custom tasks, automated prioritization, daily scheduling, procrastination, and the intended audience. The description was subsequently formatted in Markdown and translated into English for the README.

## GitHub Feature Test: Branch Creation and AI Usage Documentation

- **Date:** October 14, 2026
- **AI tool:** ChatGPT (Codex), using the GitHub plugin
- **Purpose:** Test the assistant's GitHub capabilities by creating a separate branch and documenting this specific interaction in English.

### User Prompt (English Translation)

> Create a new branch. I want to test your features. In the new branch, update the AI usage documentation to reflect this exact case. Please work in English on GitHub.

### AI Contribution

The assistant inspected the repository and its existing AI usage documentation, created the branch `docs/ai-usage-github-feature-test` from `main`, and added this entry to `docs/ai-usage.md`. The documentation and commit message for this test are written in English.

## Requirements: Selected Use Cases

- **Date:** October 14, 2026
- **AI tool:** ChatGPT (Codex), using the GitHub plugin
- **Purpose:** Document the user-selected use cases in the requirements document and record the change in AI Usage.

### User Prompt (English Translation)

> Add 1–3, the new 4, 5, 8, 9, 10, 12, and 15 to the requirements document. Renumber them accordingly and record the commit in AI Usage again.

### AI Contribution

The assistant drafted 15 use cases based on the README, each with a user story, a short description under 50 words, and acceptance criteria. At the user's request, deadline and importance were combined into optional prioritization fields. The assistant transferred the ten selected use cases to `docs/requirements.md`, renumbered them UC-01 through UC-10, and added this entry to `docs/ai-usage.md`.

Both documents are included in the same commit on `docs/ai-usage-github-feature-test` with the message: `docs: add ten selected use cases and record AI contribution`.

## Requirements: Functional and Nonfunctional Specification

- **Date:** November 7, 2026
- **AI tool:** ChatGPT (Codex), using the GitHub plugin
- **Purpose:** Specify the functional and nonfunctional requirements for the Smart Task Manager and document the reviewed changes.

### User Prompt (English Translation)

> Commit these requirements to the ai-usage-github-feature-test branch. Add them to docs/requirements.md above the user stories. Make sure the user stories remain unchanged. Update docs/ai-usage.md with this contribution using the established format. Work precisely, avoid mistakes, and do not invent details.

### AI Contribution

The assistant used the README and the ten existing use cases to draft requirements, distinguishing functional requirements from proposed nonfunctional criteria and keeping unresolved decisions explicit. Based on the user's review, the assistant grouped the functional requirements under Task Management, Daily Planning, and Daily Review, aligned their IDs with those groups, and refined the requirements for deletion, priority calculation, task completion, and daily progress. The assistant inserted the reviewed requirements above the existing user stories without changing them.

Both documents are included in the same commit on `docs/ai-usage-github-feature-test` with the message: `docs: add reviewed requirements and record AI contribution`.

## Requirements: Prioritization and Daily Review

- **Date:** November 7, 2026
- **AI tool:** ChatGPT (Codex), using the GitHub plugin
- **Purpose:** Apply the reviewed Must, Should, and Could priorities and distinguish the ranked task list from the daily plan.

### User Prompt (English Translation)

> Now add all of that to `docs/requirements.md`. Remove the Open Decisions paragraph and add a heading for each of the two sections. Document this request in `docs/ai-usage.md` using the established format, and translate my prompt into English as well.

### AI Contribution

The assistant reviewed all functional and nonfunctional requirements and proposed Must, Should, or Could priorities. The user set FR-TM-05, FR-DP-04, and FR-DP-05 to Should and requested separate requirements for the ranked list of unfinished tasks (Must) and the selected day's plan (Should). The assistant applied the reviewed priorities, included importance and deadlines in the ranking requirement, renumbered the Daily Review requirements, and renamed the quality label for NFR-03 to Data-Persistence. The assistant removed the Open Decisions paragraph and grouped the document under Requirements Specification and User Stories, preserving the user story text.

Both documents are included in the same commit on `docs/ai-usage-github-feature-test` with the message: `docs: prioritize reviewed requirements and record AI contribution`.

## MVP Scope Definition

- **Date:** November 7, 2026
- **AI tool:** Antigravity (Google DeepMind)
- **Purpose:** Interactively elicit, define, and document the MVP scope for the Smart Task Manager based on existing requirements and user stories.

### User Prompt (English Translation)

> I have requirements and user stories for a task management app. Now the next step is to define an mvp scope; can you suggest one? The final scope will go into mvp.md

### AI Contribution

The assistant conducted an interactive interview to systematically resolve the key architectural, functional, and behavioral boundaries for the MVP. Decisions included establishing the Core Planning Loop (FR-TM-01–05, FR-DP-01–05, FR-DR-01, 02, 04), selecting a client-side web application with local persistence, implementing a deterministic priority formula, adopting atomic non-splitting schedule allocation, enabling date-by-date forward planning while keeping multi-day batch scheduling out of scope, and defining explicit non-goals and acceptance criteria. The assistant documented the agreed scope in `docs/mvp.md` and added this entry to `docs/ai-usage.md`.

Both documents are included in the same commit on `docs/ai-usage-github-feature-test` with the message: `docs: define MVP scope and record AI contribution`.

### Reflection

Overall, using AI worked really well. After adjusting the initial AI output a bit (mostly regarding vague terms), the requirements and MVP scope were to our liking. For the MVP, we used the /grill-me skill to have the AI conduct an interview with us and ask questions about the key decisions.

## Phase 2: Software Architecture & Infrastructure Specification

- **Date:** November 20, 2026
- **AI tool:** Antigravity (Google DeepMind)
- **Purpose:** Develop, evaluate, critically review, and document the comprehensive Phase 2 software architecture, hosting evaluation, Architecture Decision Records (ADRs), and C4 diagrams for the Smart Task Manager MVP under the Wayfinder issue-driven orchestration framework.

### User Prompts & Workflow (English Translation)

Key prompts and interactions throughout Phase 2 included:

1. **Wayfinder Map & Frontier Initialization (`/wayfinder`):**
   > Chart the way from the MVP scope in `docs/mvp.md` and Phase 2 requirements in `ai_docs/phases/phase_2_architecture.md` to a complete, defensible architecture specification package. Break the work down into decision tickets on the GitHub issue tracker (`wayfinder:map` #5).
2. **Research Spikes:**
   > Research static SPA hosting options for React/Vite (Cloudflare Pages, GitHub Pages, Vercel) with focus on zero costs, collaboration blockers, and HTML5 routing. Research UI component libraries (shadcn/ui, Tailwind CSS, DaisyUI, React Bootstrap) with focus on accessibility and typing.
3. **Architecture Decisions & Grilling (`/grill-me`):**
   > Interactively grill the architectural trade-offs: Client-Side SPA vs Fullstack C# ASP.NET Core; IndexedDB persistence strategy via Dexie.js vs LocalStorage/SQLite; deterministic 20–100 priority scoring and greedy atomic first-fit scheduling vs knapsack/CSP optimization; and 4-tier Modular Client Monolith component architecture with async Repository Seam.
4. **Critical Questioning of AI Proposals:**
   > Critically question and evaluate AI proposals that suggest unnecessary complexity, such as heavy Redux Toolkit/Saga state boilerplate, external constraint solvers, or distributed backend microservices.
5. **Specification Authoring & Deliverable Validation:**
   > Compile official MADR records in `docs/adr/`, comprehensive architecture specification in `docs/architecture.md`, hosting evaluation in `docs/hosting.md`, and validate all Phase 2 deliverables against the Definition of Done in `ai_docs/phases/phase_2_architecture.md` (leaving the reflection section to the team).

### AI Contribution

The assistant contributed across all stages of Phase 2:

1. **Issue-Driven Wayfinding & Planning:** Created and maintained GitHub issue `Map: Phase 2 Software Architecture` (#5) and decomposed the architectural fog of war into eleven child decision tickets (#6 through #16) with native dependency tracking, preventing premature implementation and focusing each session on resolving a single concrete architectural decision.
2. **Hosting & UI Library Research:** Conducted comprehensive comparative research documented in `docs/research/hosting-options.md` and `docs/research/ui-libraries.md`, identifying Cloudflare Pages' unmetered bandwidth and Git author neutrality as superior for student team collaboration over Vercel's Hobby commit-blocking paywall.
3. **Architecture Variant Comparison & Evaluation:** Formulated an 8-dimension comparative evaluation matrix between Variant A (Pure Client-Side SPA in React/TypeScript) and Variant B (Client-Server Fullstack with C# ASP.NET Core Minimal API). Documented the decision outcome in `docs/adr/0001-architecture-variant-selection.md`, justifying Variant A for the MVP while architecting an asynchronous Repository Seam to preserve post-MVP migration to Variant B.
4. **Persistence Strategy & Schema Design:** Designed normalized IndexedDB schemas using Dexie.js for tasks, availability windows, and daily schedules with client UUID v4 identity and declarative version migrations. Documented in `docs/adr/0002-client-side-persistence-strategy-and-schema.md`.
5. **Domain Algorithmic Core:** Developed the mathematical specifications for the deterministic composite 20–100 priority scoring formula (piecewise urgency + discrete importance + 5-tier deterministic tie-breaker) and the greedy atomic first-fit slot scheduling engine with integer-minute time normalization. Documented in `docs/adr/0003-deterministic-priority-and-greedy-scheduling-engine.md`.
6. **Component Architecture & Clean Module Interfaces:** Established the Four-Tier Modular Client Monolith (`Presentation`, `Application`, `Domain Core`, `Persistence Layer`) with clean TypeScript contracts (Repository Seam, partitioned React Contexts, pure domain functions) and viewer-friendly C4 Level 1 (System Context), C4 Level 2 (Container), and C4 Level 3 (Component) diagrams using text-only Mermaid syntax. Documented in `docs/adr/0004-component-architecture-and-module-interfaces.md` and `docs/architecture.md`.
7. **Critical Evaluation of AI Proposals:** Actively identified, challenged, and rejected three AI-suggested overengineering antipatterns: (a) global Redux Toolkit/Saga boilerplate in favor of native partitioned React Contexts; (b) external CSP/0-1 Knapsack bin-packing solvers in favor of deterministic greedy scheduling (avoiding the "Knapsack Packing Anomaly" where urgent tasks are dropped for tight fits); and (c) premature distributed micro-backends in favor of a static edge SPA with an async Repository Seam.
8. **Compilation of Official Deliverables:** Synthesized all findings into `docs/architecture.md`, `docs/hosting.md`, and official MADR records in `docs/adr/` (ADR-0001 through ADR-0004) accompanied by `docs/adr/README.md`.

### Reflection

Overall, using an AI agent through the wayfinder skill worked really well to navigate our decisions/next planning steps.
The only real downsides were that the AI output was often quite long and formulated in a complex manner, making it hard to cognitively interact with the content. We got the feeling that compared to a "human-only" approach, the process of prompting the AI, then waiting, then reading through the long output only to accept it was quite different.

## Phase 3: Implementation of the MVP

- **Dates:** December 3–4, 2026 (ticket PRs merged)
- **AI tool:** Claude Code (Claude Opus 5.5) in the Claude desktop app, with project skills from `.claude/skills/`
- **Purpose:** implement the MVP on the Phase 2 architecture, one reviewed ticket at a time, and keep every AI contribution traceable to a pull request.

### Workflow

Each step used a project skill. A human approved every decision and every merge.

1. **`/grill-with-docs`:** the AI interviewed the developer about open implementation decisions (deadline as a date, reserved tasks, today starting at "now", two views). The answers went into `GLOSSARY.md` and `docs/implementation.md` §2.
2. **`/to-spec`** turned those decisions into one spec issue for the MVP (#18). **`/to-tickets`** cut it into thin vertical slices with blocking edges (#19–#28).
3. **`/implement #N`** for each ticket, on its own branch off `phase-3/mvp`:
   - The AI first asked the developer to approve the test seams.
   - It then wrote the tests first (`tdd`), red before green.
   - Before handing over, it ran a two-axis self-review (`code-review`). One sub-agent checked the diff against the ticket (spec axis), a second against `CODING_STANDARDS.md` (standards axis).
   - The developer decided which findings to apply, and the PR carried an **AI notes** section.
4. **Human review and merge** into `phase-3/mvp`, then the next ticket.
5. **`/improve-codebase-architecture`** after MVP 10. It led to a second spec (#43) and six refactoring tickets (#44–#49, case study 3).

The table at the end of this section lists every Phase 3 pull request.

### Case study 1: Generating a feature, and the human correcting the AI's interface (MVP 05, #23 → PR #34)

**Prompt:** `/implement #23` ("Complete and un-complete tasks"). Before writing code, the AI asked the developer to approve its test seams. One of them was a provider action:

> (2) Provider: a new `setTaskCompleted(id, isCompleted)` action, tested through the existing useTasks.test.tsx …

**Developer's answer:**

> I generally agree, but for 2) wouldn't it be better to make the signature setTaskCompleted(id) and something like setTaskUncompleted(id)? Or if you would like to go with your original suggestion, please explain your reasoning

**AI contribution:**

- The AI accepted the change and implemented the feature test-first at three seams:
  - a pure Domain Core function `setTaskCompletion`;
  - two provider actions, `completeTask(id)` and `uncompleteTask(id)`;
  - the Tasks view, with a *Completed tasks* section.
- It also recorded the change as deviation §2.11.

**What the review changed:**

- The standards review flagged `uncompleteTask` as glossary drift: the glossary says the user "marks it unfinished". The developer asked:

  > for uncomplete Task, I am not sure if it would be better to update the Glossary instead, what is your suggestion?

  The AI suggested renaming the code, not adding a new verb to the glossary. The action became `markTaskUnfinished`.
- The review also found that the ADR-0004 amendment was missing, and that completing an already completed task wrote it again. Both were fixed, the second with a test.

**AI proposal vs. final implementation:**

| | AI proposal | Final |
| --- | --- | --- |
| Provider API | `setTaskCompleted(id, isCompleted: boolean)` | `completeTask(id)` and `markTaskUnfinished(id)` |
| Naming | `uncompleteTask` (intermediate) | `markTaskUnfinished`, the glossary's verb |
| Repeat completion | wrote the record again | no-op, with a test |
| Docs | none | §2.11 and the ADR-0004 amendment |

The boolean action would have let a stale view flip a task back. Two intent-named actions make each call site say what it wants (§2.11).

### Case study 2: Analysing and fixing a bug, and a fix that was not complete (MVP 10, #28 → PR #42)

**Prompt:** `/implement #28` ("Keep plans consistent when tasks or windows change").

**AI contribution:**

- The first version had pure consistency rules in the Domain Core (`scheduleConsistency.ts`).
- The task and window providers read the stored schedules, computed the changed ones, and passed them to an atomic repository write.

**Bug found by the spec-review sub-agent (quoted from its report):**

> **Lost update between concurrent deletes.** Two quick `deleteTask` calls can both read the same schedules. Each then writes the full record with only its own task removed, so the second write puts the first deleted task back into stored schedules.

**Analysis and fix:**

- The AI agreed with the analysis. The write was atomic, but the read and the computation happened outside the transaction.
- It moved the rule into the transaction: the repositories now take the pure rule as a function, then read, apply and write inside one Dexie transaction.
- It added a regression test in which two deletes run at the same time.
- It also fixed a second finding: a slow schedule read could replace a newer write, so the schedule provider now holds confirmed schedules by date.
- The developer reviewed the fix and asked for the PR (*"yes, please open the pr"*).

**What still had to be corrected:**

- The fixed PR documented in §2.17 that "a delete while a schedule is generated" could no longer overwrite schedules. That claim was wrong.
- Later the same day, the architecture review (case study 3) found that generation still built the schedule from React state and saved it **outside** any transaction: *"the save can put back a task a delete just removed."*
- The AI had fixed the instance the reviewer named, but not the pattern behind it.
- The real fix was the Plan module, in which every write, generation included, runs in one transaction (§2.18). It came with a test on real IndexedDB transactions (`planOnDexie.test.ts`: a delete racing a generation).

### Case study 3: Refactoring, one owner for the plan (Plan module, spec #43 → PRs #50–#55)

**Prompt:** `/improve-codebase-architecture` on the finished MVP.

**AI contribution:**

- The AI reported five candidates. The strongest was a **Plan module**. Keeping a plan consistent went through:
  - three providers;
  - repository callbacks;
  - two adapters that repeated the same work;
  - a merge step that ran while the schedule provider rendered.
- It also found the generation bug described in case study 2.

**Developer prompts while shaping the design:**

> can we explore #1? I am yet unsure how the existing code works, can you first explain it to me?

> yes to all four; concerning Q4, how would transaction(work) then look like? Is work simply some action that needs to be done?

> yes to all four; I would also maybe take care that the "plan" module, even if it is meant to be "deep", does not end up as a single 1000 LOC file...

**Result:**

- The AI wrote the spec (#43) and cut it into six tickets (#44–#49).
- It proposed **expand–migrate–contract** instead of vertical slices. Moving only the Tasks view to the new module would have left two copies of the tasks in memory, drifting apart.
- Following the developer's last prompt, the module is split by concern: `taskOperations`, `windowOperations`, `scheduleOperations`, `unitOfWork`, `planState`. Lint lets outside code import it only through its entry point.
- After #49 the three providers, three repository interfaces and two adapters were gone. One `PlanProvider` and one `PlanStorage` port (with one shared contract suite for both adapters) replace them.
- `npm run check` stayed green after every ticket.

**AI proposal vs. final implementation:**

- The developer's constraint (no single large file) shaped the module layout.
- The AI's own first test for #45 used fake timers to prove the system clock is never read. The standards review rejected it under `CODING_STANDARDS.md` ("Fake timers and real-clock reads are findings"), and it was removed; the lint rule already enforces this.

### Short example: the AI misread its own check (Plan module 3, #46 → PR #52)

**What the AI did:**

- The ticket added a lint rule that lets code outside the Plan module import it only through `@/application/plan`.
- The AI wrote the regex and ran a manual violation check, which showed that `@/application/plan/<file>` still passed lint.
- The AI misread that output as success.

**How it was caught and fixed:**

- The two-axis self-review caught it: the regex was missing the slash after `application`.
- The same review found that an edit racing a delete returned `failed` without setting `error`.
- Both were fixed in a second commit, with a new test for the race.

The lesson for the team: the AI's own verification output still has to be read, by the review or by a human.

### All Phase 3 pull requests

Each PR's description holds its AI notes where it has them (tool, key prompt, what the AI proposed, what was changed and why). PRs #38–#40, #50 and #53–#55 have no AI notes section. Their changes are traceable through the PR description, the commits, and the linked ticket.

| PR | Ticket | What it delivered | AI notes |
| --- | --- | --- | --- |
| [#30](https://github.com/JohnnyJoster3223/Paise_ProjektWS26/pull/30) | #19 | MVP 01: scaffold, tier lint rules, walking skeleton | yes |
| [#31](https://github.com/JohnnyJoster3223/Paise_ProjektWS26/pull/31) | #20 | MVP 02: capture tasks that survive a reload | yes |
| [#32](https://github.com/JohnnyJoster3223/Paise_ProjektWS26/pull/32) | #21 | MVP 03: rank tasks by deadline and importance | yes |
| [#33](https://github.com/JohnnyJoster3223/Paise_ProjektWS26/pull/33) | #22 | MVP 04: edit and delete tasks | yes |
| [#34](https://github.com/JohnnyJoster3223/Paise_ProjektWS26/pull/34) | #23 | MVP 05: complete and un-complete tasks (case study 1) | yes |
| [#36](https://github.com/JohnnyJoster3223/Paise_ProjektWS26/pull/36) | #35 | Docs: record the `useTasks` deviations from ADR-0004 | yes |
| [#37](https://github.com/JohnnyJoster3223/Paise_ProjektWS26/pull/37) | #24 | MVP 06: availability windows for a date | yes |
| [#38](https://github.com/JohnnyJoster3223/Paise_ProjektWS26/pull/38) | — | Retro fixes: sibling-test check, `npm run check` | no |
| [#39](https://github.com/JohnnyJoster3223/Paise_ProjektWS26/pull/39) | #25 | MVP 07: generate and view a daily schedule | no |
| [#40](https://github.com/JohnnyJoster3223/Paise_ProjektWS26/pull/40) | #26 | MVP 08: plan ahead across dates (reserved tasks) | no |
| [#41](https://github.com/JohnnyJoster3223/Paise_ProjektWS26/pull/41) | #27 | MVP 09: plan today, show the next task | yes |
| [#42](https://github.com/JohnnyJoster3223/Paise_ProjektWS26/pull/42) | #28 | MVP 10: keep plans consistent (case study 2) | yes |
| [#50](https://github.com/JohnnyJoster3223/Paise_ProjektWS26/pull/50) | #44 | Plan module 1: `PlanStorage` port and adapters | no |
| [#51](https://github.com/JohnnyJoster3223/Paise_ProjektWS26/pull/51) | #45 | Plan module 2: `viewDailySchedule` | yes |
| [#52](https://github.com/JohnnyJoster3223/Paise_ProjektWS26/pull/52) | #46 | Plan module 3: start-up load and task operations (short example) | yes |
| [#53](https://github.com/JohnnyJoster3223/Paise_ProjektWS26/pull/53) | #47 | Plan module 4: window operations, atomic generation | no |
| [#54](https://github.com/JohnnyJoster3223/Paise_ProjektWS26/pull/54) | #48 | Plan module 5: switch the app to the Plan module | no |
| [#55](https://github.com/JohnnyJoster3223/Paise_ProjektWS26/pull/55) | #49 | Plan module 6: delete the old providers and repositories | no |

## Weekly Planning: Design, Calendar View, and Unit Tests

- **Date:** December 7, 2026
- **AI tool:** ChatGPT (Codex), using the GitHub plugin
- **Purpose:** Review the MVP, extend its single-day plan to a weekly calendar, and verify and document the changes.

### User Prompts (English Translation)

> Review the app closely on the `phase-3/mvp` branch. I want to make changes shortly.

> /grill-me I want to change how tasks are displayed so that a full week of scheduled tasks is shown instead of just one day. If you are unfamiliar with the skill, read it under `agents/skills`.

> Replace the existing view. Show Monday through Sunday, possibly Monday through Monday. The weekly generation button should apply to everything. Create a new branch for the changes.

> Keep the history and gray it out. Keep the existing availability windows and change how they are displayed. Add a way to select a week from the calendar. Show unscheduled tasks as before.

> Fill all future availability windows. Show only the currently selected week. Redistribute everything whenever the schedule is generated.

> Present the schedule in a clearer table, similar to a phone calendar, with weekdays as rows and times as columns.

> Write unit tests for this. Once you are finished, update the AI usage document with the work we did here.

### AI Contribution/Reflection

The assistant reviewed the views, task ranking, schedule generation, and IndexedDB persistence on `phase-3/mvp`. It created `feature/weekly-schedule` and used the design interview to clarify the week boundaries, calendar navigation, daily availability, and read-only history. The user clarified that generated task blocks can move and that replanning covers future availability across weeks. The assistant implemented that rule in a single storage transaction using the existing daily scheduling algorithm. The calendar shows the selected Monday–Sunday week and lists open tasks without an upcoming slot.

The assistant then implemented a calendar table with seven weekday rows and a shared hourly time axis. Task blocks are positioned by their start and end times. Availability appears behind the blocks, and weekday labels stay visible while the timeline scrolls horizontally. Selecting a day or task opens the full day details and its availability settings. The assistant checked the layout and task detail interaction in Chromium at 390 and 1280 pixels.

The assistant added dedicated Vitest and Testing Library tests for weekday order, hourly columns, availability outside the default time range, minute-level placement, and task and day accessibility states. The existing weekly scheduling tests cover redistribution across weeks and the preservation of saved schedules after a failed write.

The implementation and calendar layout were committed as [`7802e78`](https://github.com/JohnnyJoster3223/Paise_ProjektWS26/commit/7802e78cb4917b0e3e5545e59732253e15566174) and [`09d6016`](https://github.com/JohnnyJoster3223/Paise_ProjektWS26/commit/09d601635460cd597e549c7c577f40e704618135). The unit tests and this entry are on the same feature branch.
In contrast to phase 2, the main difference was the model used -- mostly Claude Opus 5.5 on medium reasoning (high for the initial planning) as opposed to Gemini Flash 3.8 for phase 2. The output was noticably more concise and easier to understand, plus Claude used its tooling more efficiently, which meant that output was produced faster. We did try to switch to the cheaper Sonnet 5.5 model for some implementation sessions, but this turned out to produce more minor bugs than it saved time.

## Testing Documentation and Code Coverage

- **Date:** December 18, 2026
- **AI tool:** ChatGPT (Codex), using the GitHub plugin and local test execution
- **Purpose:** Document the project's test strategy, test scope, tools, results and quality metrics, and verify the documentation against `main`.

### User Prompts (English Translation)

> Find all tests. Provide their paths and a breakdown of our unit tests and integration tests on the `main` branch.

> Please write a Markdown file, `docs/testing.md`, covering the test strategy, test scope, testing tools used, test results and quality metrics. Do not commit it yet. The testing strategy was TDD, so some problems were prevented from the start. Include Claude's pull requests in your review. Work precisely and avoid mistakes. I expect a well-structured, easy-to-understand Markdown file that describes the testing process concretely and simply. Do not invent testing strategies, and ask if you are unsure about anything.

> I am very happy with it. Could you please add code coverage to Chapter 5?

> Review the last two steps again. Work precisely and accurately. Do not make mistakes or hallucinate.

> Commit the testing file to the requested folder. Then update the AI usage documentation with today's steps. Commit directly to `main`, as the changes are not critical.

### AI Contribution/Reflection

The assistant inspected the `main` source tree, test files, test configuration, project documentation and Claude Code pull requests. It identified 31 automated test files containing 294 test cases: 184 domain unit tests, 108 integration tests and two structural tests. The counts were confirmed against the GitHub Actions run on the `3e37de6` commit, which also recorded successful type checking, linting, formatting checks and the production build.

The assistant drafted [testing.md](testing.md), describing the documented test-first workflow and concrete regression tests from the pull requests. It distinguished Claude's recorded Chromium acceptance pass from the human walkthrough checklist, whose tester, date and browser fields were left blank.

At the user's request, the assistant measured coverage with Vitest and the V8 coverage provider (both version 5.1.2) in an isolated local copy with source files and test configuration matching `main`. All 294 tests passed. Across 59 source files, statement coverage was 95.14%, branch coverage 92.88%, function coverage 95.45% and line coverage 95.59%. A subsequent review repeated the measurement using Node.js 26.13.1 (the CI version) and reproduced the same totals and per-file coverage. The document records the remaining coverage gaps and the commands needed to reproduce the measurement. The provider was installed temporarily, and no project dependencies or CI configuration were changed.

The review also qualified the description of the ticket workflow to match the available evidence. After the user's approval to commit directly to `main`, the test documentation was committed as [`7a0ed68`](https://github.com/JohnnyJoster3223/Paise_ProjektWS26/commit/7a0ed68422bd7eb4eec77b613de326947384ab99).
