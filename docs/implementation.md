# Implementation: Smart Task Manager MVP

> **Phase:** Phase 3 – Implementation
> **Baseline:** [Architecture Specification](architecture.md) (Phase 2, frozen), [MVP Scope](mvp.md), [Requirements](requirements.md), [Glossary](../GLOSSARY.md)
> **Status:** In progress. Sections marked _TBD_ are filled in as the MVP tickets land.

## 1. Overview

_TBD: short tour of the codebase as built, following the four tiers (Presentation, Application, Domain Core, Persistence)._

## 2. Deviations from the Planned Architecture

Decisions that change or sharpen the Phase 2 architecture. Each entry gives the baseline, the change, and why.

Append new entries at the end: the ADRs cite these section numbers, so existing numbers never change.

### 2.1 Importance level is optional

- **Baseline:** `TaskRecord.importance` is required (`'LOW' | 'MEDIUM' | 'HIGH'`).
- **Change:** `importance` is optional. The task form offers a "None" choice; scoring falls back to Medium (25 points), exactly as before.
- **Why:** FR-TM-04 requires that importance can be *removed* independently of the deadline. With a required field it could only be changed, not removed.

### 2.2 Deadline is a date, due at end of day

- **Baseline:** `deadline` is an optional ISO 8601 datetime; how users enter it is not specified.
- **Change:** users enter a calendar date only. The task falls due at the end of that day in local time (23:59). It is still stored as an ISO datetime.
- **Why:** this is the simplest input that still feeds the hour-based urgency thresholds meaningfully. Adding an optional time later needs no data migration.

### 2.3 Reserved tasks: only today's and future schedules bind a task

- **Baseline:** `mvp.md` §4.1 says a task scheduled on one date is excluded from other dates. `architecture.md` §7.3 derives unscheduled tasks per date only, ignoring other dates.
- **Change:** a task is **reserved** while it appears in the daily schedule of today or a future date. Generating a date's schedule considers only **schedule candidates**: unfinished tasks not reserved by another date. Schedules of past dates reserve nothing, so unfinished tasks from past plans become candidates again automatically. A task reserved by another date is not listed as unscheduled for the viewed date. (Terms: see [Glossary](../GLOSSARY.md).)
- **Why:** taken literally, §4.1 would leave an unfinished task from yesterday's plan reserved forever. The MVP has no manual "remove from plan" action, so that task could never be scheduled again.

### 2.4 Today's schedule starts no earlier than now

- **Baseline:** ADR-0003 allocates from the start of each availability window.
- **Change:** when the target date is today, each window is clipped to start at the current time, rounded up to the next 5 minutes. Windows that have already ended are dropped. Other dates are unaffected.
  - The unscheduled reason still comes from the date's windows as saved, so a task that finds no time left today is listed as `EXCEEDS_REMAINING_CAPACITY` ("does not fit in the remaining time"), not as having no windows.
  - When the selected date is today, `useDailyScheduleView(date)` exposes the **next task**: the earliest block in today's schedule whose task is unfinished, derived by the Domain Core's `findNextTask`. It stays the next task after its start time has passed (spec #18). The Plan view shows it in a banner above the date picker, or a message when there is none. If the plan stays open past midnight, the selected date is no longer today and the banner disappears until reload (§2.18).
- **Why:** NFR-01 makes the next task's start time the central cue. A plan generated at 14:00 must not place that task at 09:00.

### 2.5 Two views instead of three, no router

- **Baseline:** three views: Dashboard, Task Management, Daily Schedule.
- **Change:** two views, switched by plain application state:
  - **Plan:** a date picker defaulting to today, the next-task banner when the date is today, availability windows, the daily schedule, and unscheduled tasks.
  - **Tasks:** the priority-ranked task list plus create, edit, and delete, and a section of completed tasks that can be marked unfinished again.
- **Why:** the Dashboard was the Daily Schedule for today plus the next-task banner. With two views a router adds more (route config, base path handling) than it removes.

### 2.6 Task changes while a task is in a daily schedule

The baseline does not specify these interactions:

| Change | Effect on daily schedules |
|---|---|
| Edit duration | The task is removed from the schedule containing it and becomes unscheduled; the user regenerates. Otherwise the stored slot could overlap the next one (FR-DP-05). |
| Edit title / description | No effect. |
| Edit deadline / importance | The priority is recalculated (FR-DP-03); existing schedules stay as they are until regenerated. |
| Delete | The task is removed from every schedule, in the same storage transaction as the deletion (FR-TM-03, NFR-04). |
| Mark completed | The task stays in its schedule, labelled *Completed* (NFR-02). Regenerating that date drops it and frees its time. |
| Mark unfinished again | Allowed (undo of a mistaken completion); the task becomes a schedule candidate again. |
| Remove an availability window | Tasks scheduled inside that window are removed from that date's schedule and become unscheduled. Otherwise they would sit outside any saved window (FR-DP-05). |

### 2.7 The clock is injected at the application layer

- **Baseline:** domain functions take an explicit `now: Date` (ADR-0003). The application layer is not specified.
- **Change:** the state providers take a `clock: () => Date` that defaults to the system clock. Hooks read time only through it.
- **Why:** application-layer tests pass a fixed clock instead of faking timers. Only the providers' default clock knows the real time. The date picker's "today" is `usePlan().today`, read once at mount from the clock the Plan was created with (§2.18).

### 2.8 Deployment deferred

- **Baseline:** deployment to GitHub Pages via GitHub Actions.
- **Change:** the official run path is local (`npm ci && npm run dev`). Deployment is optional, after the MVP Definition of Done passes. If added, the base path comes from a Vite environment variable.

### 2.9 shadcn/ui helpers live in the Presentation tier

- **Baseline:** ADR-0004's directory tree has only the four tier folders under `src/`; shadcn/ui's default places its helpers in `src/lib/`.
- **Change:** the helpers live in `src/components/lib/` (`components.json` aliases point there), so `src/` holds only the four tiers.
- **Why:** the helpers (class merging) serve only UI components. A top-level `src/lib/` would be a fifth folder outside the tier-boundary lint rules.

### 2.10 `createTask` takes raw form input and reports the outcome

- **Baseline:** ADR-0004's `useTasks().createTask(data: Omit<TaskRecord, 'id' | 'createdAt' | 'updatedAt'>)` resolves to the new task's id; `error` is a generic `Error`.
- **Change:** `createTask(input: TaskInput)` takes the form's raw values (title, description, and duration as typed), validates them with the Domain Core, and resolves to `{ status: 'saved', task }`, `{ status: 'invalid', errors }` (one message per field), or `{ status: 'failed' }` (storage rejected; `error` holds a user-facing message). `createTask` is refused while `isReady` is false (the start-up load has not succeeded), so a list of only new tasks never hides tasks that could not be read. The provider assigns the id (`crypto.randomUUID()`), `isCompleted: false`, and the timestamps from its clock.
- **Why:** validation lives in the Domain Core and the Application layer must never persist invalid input, so the provider is the place that validates. Returning the outcome lets the form show field messages, reset after a save, and keep the user's input after a storage failure.

### 2.11 Completion is two actions that report the outcome

- **Baseline:** ADR-0004's `useTasks().toggleTaskCompletion(id: string)` flips the stored state and resolves to `void`.
- **Change:** `completeTask(id)` marks an unfinished task completed and `markTaskUnfinished(id)` marks a completed task unfinished again (§2.6). Both resolve to `{ status: 'saved', task }` or `{ status: 'failed' }` (storage rejected, or the start-up load has not succeeded; `error` holds a user-facing message). The Domain Core's `setTaskCompletion` builds the new record and stamps `updatedAt` from the provider's clock. Asking for the state a task already has changes nothing. `completedTasks` lists the completed tasks for the view's Completed section, next to the ranked unfinished tasks.
- **Why:** the Tasks view shows the two actions as separate buttons in separate lists, so each call site states its intent; a toggle would flip a task back that a stale view still showed in its old state. Reporting the outcome lets the view keep the button disabled until storage answers, as with create, edit and delete.

### 2.12 Edit and delete report the outcome; edit takes raw form input

- **Baseline:** ADR-0004's `useTasks().updateTask(task: TaskRecord)` saves a complete record and `deleteTask(id)` resolves to `void`. §2.10 names `createTask`'s outcome type `CreateTaskResult`.
- **Change:** `updateTask(id, input: TaskInput)` takes the form's raw values, validates them like `createTask` (§2.10), and the Domain Core's `editTask` builds the new record, stamping `updatedAt` from the provider's clock. `deleteTask(id)` resolves to `{ status: 'deleted' }` or `{ status: 'failed' }`. Both resolve to `failed` when storage rejects, with `error` holding a user-facing message, and without touching `error` while the start-up load has not succeeded or when `updateTask` is given an unknown id. Create and edit share one outcome type, `SaveTaskResult` (`saved`, `invalid`, `failed`), which replaces `CreateTaskResult`.
- **Why:** the edit form sends the same raw values as the create form, so it needs the same validation and the same field messages; taking a finished record would let the Presentation tier skip validation and set fields the provider owns (`id`, `createdAt`, `isCompleted`). Reporting the delete outcome lets the view keep the confirm button disabled until storage answers and close the confirmation only after a confirmed delete.

### 2.13 `useTasks` exposes the ranked unfinished tasks

- **Baseline:** ADR-0004's `UseTasksResult` offers only `tasks`; its component diagram says `useTasks` sorts with the priority comparator, but no ranked list or scores cross the hook.
- **Change:** `rankedTasks: RankedTask[]` lists the unfinished tasks in priority order, each with its `PriorityBreakdown`. The provider ranks with the Domain Core's `rankTasks` at its clock (§2.7) whenever the tasks change. `tasks` stays the stored list, oldest first.
- **Why:** the Tasks view shows each task's score next to it (FR-DP-03). Ranking once in the provider keeps the clock and the comparator out of the Presentation tier.

### 2.14 No `refreshTasks`

- **Baseline:** ADR-0004's `UseTasksResult` has `refreshTasks()`, which re-reads the tasks from storage.
- **Change:** removed. The provider reads the tasks once at start-up and afterwards changes its state only after storage confirms a write it made itself.
- **Why:** no MVP flow needs it: nothing else writes to IndexedDB while the app is open, so the provider's state cannot drift from storage. Recovering from a failed start-up load means reloading the page.

### 2.15 `useAvailabilityWindows` holds the selected date and reports outcomes

_Superseded by §2.18; kept for the record._

- **Baseline:** ADR-0004 names `useAvailabilityWindows` and `AvailabilityContext` but specifies no interface. `AvailabilityWindowRepository` has `getByDate`, `save`, `saveBulk`, and `delete`.
- **Change:** the provider holds the Plan view's `selectedDate` (`YYYY-MM-DD`). It starts on today, computed once at mount from the provider's clock with the Domain Core's `toCalendarDate` (§2.7), so the date picker itself never reads the time. `selectDate(date)` loads that date's windows and ignores text that is not a calendar date (a cleared picker). `windows` lists the selected date's windows, earliest start first. `addWindow(input: WindowInput)` takes the raw `HH:mm` texts, validates them with the Domain Core's `validateWindowInput` (both times valid, end later than start, FR-DP-01), and resolves to `saved`, `invalid` (one message per field), or `failed`. `removeWindow(id)` resolves to `removed` or `failed`. As in `useTasks`, both are refused until `isReady` (the selected date's windows were read), `error` holds a user-facing message, and `dismissError()` clears it. Overlapping and touching windows are accepted; they are merged at scheduling time. `AvailabilityWindowRepository` drops `saveBulk`: nothing saves several windows at once.
- **Why:** the same reasons as §2.10 and §2.12: validation belongs in the Domain Core, the form needs field messages, and the view needs to know when storage answered. The selected date lives in the provider because the windows it loads depend on it. If the plan was left open past midnight, "today" stays the previous date until reload, like the task ranking (§2.13).

### 2.16 `useDailySchedule` joins the stored schedule with the tasks and windows

_Superseded by §2.18; kept for the record._

- **Baseline:** ADR-0004's `UseDailyScheduleResult` is `{ date, schedule | null, isLoading, isGenerating, error, generateSchedule(): Promise<void>, clearSchedule() }`. `DailyScheduleRepository` has `getByDate(): Promise<... | null>`, `getFromDate`, `save`, and `delete`. `generateDailySchedule` returns the flat `ScheduleResult` with `durationMinutes` per allocation and the two minute totals.
- **Change:**
  - The provider sits inside the tasks and availability providers and reads the selected date, tasks, and windows from their hooks. It exposes `hasSchedule`, `scheduledItems` (each allocation with its task, chronological), `unscheduledItems` (the schedule candidates missing from the schedule, in priority order, each with its reason; tasks reserved by another date are not listed), `isToday` and `nextTask` (§2.4), `isLoading`, `isReady`, `error`, `generate()`, and `dismissError()`. There is no `date` (the Plan view's date is `useAvailabilityWindows().selectedDate`), no `isGenerating` (the button keeps it locally, like the completion toggles in §2.11), and no `clearSchedule` (regenerating replaces a date's schedule, and no MVP flow clears one).
  - `generate()` resolves to `generated` or `failed` and is refused until the date's schedule, the tasks, and the windows were all read, so a schedule is never built from a partial read (NFR-04). `scheduledItems` and `unscheduledItems` stay empty while the tasks are not read, and the Plan view then says the schedule is not shown rather than "No tasks are scheduled".
  - `DailyScheduleRepository` has `getByDate(): Promise<DailyScheduleRecord | undefined>` and `save()`, which replaces the date's record. `delete` is dropped (nothing deletes a schedule). `getFromDate(date)` returns that date's and every later schedule, earliest first; the provider reads it from today onward for the reservation rule (§2.3).
  - `generateDailySchedule` returns `{ schedule, unscheduledTasks }`: `schedule` is the `DailyScheduleRecord` to store, so the provider saves it as it is. Allocations carry no `durationMinutes` (it is derived from the times, like a window's, ADR-0002 Decision 1), and the totals are dropped because nothing shows them. The domain also exports `findScheduleCandidates`, which drops completed tasks and tasks reserved by another date (the reservation rule); the provider passes only its result to `generateDailySchedule` and `findUnscheduledTasks`. It exports `findUnscheduledTasks`, which `generateDailySchedule` uses and the provider calls on the stored schedule, and `findScheduleViolations`, which tests run on every schedule they produce.
  - The unscheduled reason is derived from the date's current windows: `NO_WINDOWS_AVAILABLE` when none is usable, otherwise `EXCEEDS_REMAINING_CAPACITY`. A task added after the schedule was generated is therefore listed as not fitting until the user regenerates.
- **Why:** ADR-0002 Decision 3 derives unscheduled tasks instead of storing them, so the hook cannot take them from the generation result. The Plan view needs titles and task state beside each block, which only a join with the tasks gives, and the completion buttons reuse `useTasks` so a completion shows in the schedule at once.

### 2.17 Plans stay consistent through the task and window writes

_Superseded by §2.18; kept for the record._

- **Baseline:** ADR-0002 Decision 7 and ADR-0004 require a task deletion, a duration change, or a window removal to be written atomically with the affected daily schedules (§2.6), and leave the shape to the ticket that introduces it.
- **Change:**
  - The Domain Core's `scheduleConsistency` rules compute the changed schedules and return only those: `removeTaskFromSchedules`, `schedulesAfterTaskEdit` (only a changed duration takes the task out), and `scheduleAfterWindowRemoval`, which drops every allocation no longer inside the date's remaining windows. An allocation that another overlapping window still covers therefore stays, and one that spanned the removed window and a touching one leaves.
  - `TaskRepository.save(task, updateSchedules?)`, `TaskRepository.delete(id, updateSchedules?)` and `AvailabilityWindowRepository.delete(id, updateSchedules?)` take the rule as a function. Inside one Dexie transaction they read the stored schedules (every schedule for a task, since a deleted task leaves past schedules too; the window's date's schedule and remaining windows for a window), apply the rule, write the change and the rule's result, and resolve to the rewritten schedules.
  - `useTasks()` and `useAvailabilityWindows()` expose the schedules their last change rewrote as `updatedSchedules`. `DailyScheduleProvider` holds every confirmed schedule by date, the selected date's and the upcoming ones that reserve tasks (§2.3), so a read that finishes after a write never replaces it, and a task taken out of another date's schedule becomes a schedule candidate at once. A failed write leaves tasks, windows and schedules as they were and sets `error` (NFR-04). Completion writes no schedule.
- **Why:** the rules stay pure and testable, and the repository only applies them. Reading inside the transaction means two changes in quick succession (two deletes, or a delete while a schedule is generated) cannot overwrite each other's schedules. Exposing the rewritten schedules lets the schedule provider update without another read.

### 2.18 The Plan module owns tasks, windows and schedules

- **Baseline:** ADR-0004 gives each record type its own Context, Provider and hook over its own repository interface (§2.15, §2.16, §2.17). Each provider read its own records, and the schedule provider absorbed the schedules that task and window writes rewrote (`updatedSchedules`). Generation built the schedule from the records held in memory and saved it outside any transaction: ADR-0002 Decision 7 covered only task and window writes.
- **Change:**
  - One **Plan module** (`src/application/plan`, plain TypeScript, imported only through its entry point) holds every task, availability window and daily schedule, loaded once at start-up in one read transaction. Every write, generation included, reads what it needs, applies its Domain Core rule and writes in one transaction of the `PlanStorage` port, whose only operation runs a unit of work over plain record stores. The held records change only once the transaction commits; a failure leaves them as they were and sets `error` (NFR-04). Every operation is refused until the load succeeded (`isReady`). `isLoading` stays true until the load succeeded or failed, so a dismissed load failure does not look like a pending load.
  - `PlanProvider` puts the module in context and re-renders on every change it confirms. `usePlan()` returns `tasks`, `rankedTasks` (with each task's `PriorityBreakdown`, ranked at the provider's clock, §2.13), `completedTasks`, `windowsByDate`, `isLoading`, `isReady`, `error`, the operations (`createTask`, `updateTask`, `deleteTask`, `completeTask`, `markTaskUnfinished`, `addWindow`, `removeWindow`, `generate(date)`, `dismissError`), and `today`: the clock's calendar date when the provider mounted. The provider reads the clock the Plan was created with (`plan.clock`), so ranking, `today` and the daily schedule view never use a different time source from the writes. `useDailyScheduleView(date)` returns the Domain Core's `viewDailySchedule` for that date (scheduled items, Unscheduled Tasks and Next Task, all from one `now`), memoised on the held records, the date and the clock.
  - The Plan view holds `selectedDate` as its own state, starting from `today`, and ignores picker text that is not a calendar date. Both views show the one `error`, and either can dismiss it.
  - The composition root (`src/main.tsx`) creates one Dexie `PlanStorage` and one Plan module with the system clock, and wraps the app in `PlanProvider`.
- **Why:** keeping a plan consistent was spread over three providers, three repository interfaces, two adapters and a render-time merge, and generation could put a deleted task back into storage. With one owner, every rule that touches a schedule runs inside one transaction and is testable without React, and both adapters are held to one contract. Because every date's records are held, switching the Plan view's date needs no read and shows no loading state, and a completion shows in both views at once. The selected date is a UI concern, so it moved into the view.

## 3. Technical Decisions

- **Project layout:** Vite `react-ts` project at the repository root, so source paths match the architecture's tiers.
- **Toolchain:** npm, Node version pinned (`.nvmrc` and `engines`), TypeScript `strict`, ESLint, Prettier. The current Vite template ships oxlint instead of ESLint; we use ESLint because the tier boundaries and the system-time ban below rely on its built-in `no-restricted-imports` and `no-restricted-syntax` rules.
- **Versions (scaffold, December 2026):** the latest stable releases that work together. Node is pinned to the current LTS line; dependency versions are not held back.

  | Area | Package | Version |
  |---|---|---|
  | Runtime | Node.js (`.nvmrc`, `engines`) | 26 (LTS "Lithium") |
  | UI | React / React DOM | 19.3.1 |
  | UI | Tailwind CSS (`@tailwindcss/vite`) | 4.3.5 |
  | UI | shadcn/ui CLI (`shadcn`), style `radix-nova` | 4.24.0 |
  | UI | shadcn/ui runtime: `radix-ui`, `cn`, `class-variance-authority`, `tw-animate-css` | 1.8.1, 0.5.2, 0.7.1, 1.4.0 |
  | UI | Lucide (`lucide-react`) | 1.87.0 |
  | Build | Vite / `@vitejs/plugin-react` | 8.4.1 / 6.3.1 |
  | Language | TypeScript | 6.0.3 |
  | Test | Vitest / jsdom / Testing Library (React) | 5.1.2 / 31.0.1 / 16.3.3 |
  | Quality | ESLint / typescript-eslint / Prettier | 10.16.0 / 8.74.0 / 3.10.2 |
  | Persistence | Dexie | 4.4.7 |
  | Test | fake-indexeddb (dev only) | 6.2.8 |

  - **TypeScript 6, not 7:** TypeScript 7.0 (the native compiler) is the latest release, but typescript-eslint 8.74 supports only `<6.1`. TypeScript 6.0.3 is the newest version the lint tooling accepts. Upgrade once typescript-eslint supports 7.
  - **shadcn/ui runtime packages:** `shadcn init` installs `radix-ui` (accessible primitives), `cn` (class merging, published by shadcn as the replacement for `clsx` + `tailwind-merge`), `class-variance-authority` (component variants), and `tw-animate-css` (animation utilities). They are part of shadcn/ui, not extra libraries. The Geist web font that `init` also adds was removed: it is outside the Phase 2 stack, and the system font stack is used instead.
  - **jsdom and Testing Library (dev only):** let the app-shell smoke test render React and click the view switch.
  - **fake-indexeddb (dev only):** an in-process IndexedDB so the Dexie adapter tests run under Node without a browser.
- **Tier boundaries in lint:** per-folder `no-restricted-imports` blocks in `eslint.config.js`. The Domain Core (`src/domain/`) may import only from itself (relative paths or `@/domain/...`). The Presentation tier (`src/components/`) may not import `dexie` or anything under `src/repositories/`. The Application tier (`src/application/`) may import the repository contracts and `PersistenceError`, but not `dexie`, the Dexie adapters, or the in-memory repositories. Tests in both tiers may use the in-memory repositories; only `src/main.tsx` wires in the Dexie adapters. shadcn helpers live in `src/components/lib/` so `src/` holds only the four tiers.
- **Domain Core tests:** a separate lint block for `src/domain/**/*.test.ts` applies the same boundary but also allows `vitest`; production Domain Core files still may not import it.
- **Single clock module:** `src/application/clock.ts` exports `systemClock`; `no-restricted-syntax` rejects `Date.now()`, `Date()` and argument-less `new Date()` everywhere else in `src/` (§2.7).
- **Time input:** availability windows are typed as 24-hour `HH:mm` text, not with a native time picker, which shows AM/PM in some locales. The Domain Core trims the text and accepts `00:00`–`23:59`; a window ends on the day it starts.
- **Duration input:** required positive whole minutes, pre-filled with 30 so a title is all a user must type (FR-TM-01, FR-TM-05).
- **Input limits:** title trimmed and 1–200 characters, description at most 2000 characters, duration 1–1440 minutes (a longer task could never fit a day).
- **UI language and formats:** English UI, 24-hour `HH:mm` times, dates in the browser's locale format.
- **Dependency policy:** runtime dependencies are limited to the Phase 2 stack (React, Dexie, Tailwind CSS, shadcn/ui components as needed, Lucide). Any other dependency needs a stated justification in its PR. No router, form, date, state, or UUID library (`crypto.randomUUID()` is built in).
- **Database schema version 1:** declares all three object stores of ADR-0002 at once (`tasks`, `availabilityWindows`, `dailySchedules`), so later tickets add typed tables without a schema upgrade. Database name `SmartTaskManagerDB`; tests pass their own name.
- **Persistence errors:** the Dexie adapters wrap every storage exception in a `PersistenceError` (original kept as `cause`). Each provider turns a failure into a user-facing `error` message, shown in an inline alert at the top of its view (Tasks or Plan); no toast library is added.
- **Task order before ranking:** until priority ranking lands (MVP 03), `TaskRepository.getAll()` returns tasks oldest first and new tasks are appended.
- **Composition root:** `src/main.tsx` is the only place that creates the Dexie database and passes the repositories to the providers. The in-memory repositories (`src/repositories/memory/`) exist for tests and can be switched to fail reads or writes.
- **Configuration:** the app has no credentials. Any configuration (such as a deployment base path) comes from Vite environment variables, never from hard-coded values.

## 4. Testing Approach

Tests are written test-first during Phase 3, at three seams:

1. **Domain core:** priority scoring, tie-breaking, window normalisation, and schedule generation are pure functions tested directly with a fixed `now`.
2. **Repository Seam:** an in-memory implementation of the repository interfaces backs application-layer tests. A failing variant verifies NFR-04 (a failed save leaves state unchanged and shows an error).
3. **Dexie adapter:** light tests against `fake-indexeddb` (dev dependency only), mainly the delete-and-unschedule transaction.

UI component tests are deferred to Phase 4. The one exception is the app-shell smoke test (`AppLayout.test.tsx`), which checks that the walking skeleton renders and switches views.

## 5. Running the Application

See [README.md](../README.md), section _Getting Started_: install Node 26, run `npm ci`, then `npm run dev`. No configuration is needed.
