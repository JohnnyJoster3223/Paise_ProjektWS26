# Implementation: Smart Task Manager MVP

> **Phase:** Phase 3 – Implementation
> **Baseline:** [Architecture Specification](architecture.md) (Phase 2, frozen), [MVP Scope](mvp.md), [Requirements](requirements.md), [Glossary](../GLOSSARY.md)
> **Status:** Complete for the MVP (December 2026). Acceptance check: §4.

## 1. Overview

The MVP is a single-page React app that runs entirely in the browser and keeps its data in IndexedDB. The code follows the four tiers of the Phase 2 architecture, one folder each under `src/`. ESLint enforces the allowed imports between them (§3).

| Tier | Folder | What it holds | Key modules |
|---|---|---|---|
| Presentation | `src/components/` | The two views and their parts. Views call Application hooks and use pure Domain Core helpers for form defaults and date checks (§2.21). | `views/PlanView.tsx`, `views/TasksView.tsx`, `schedule/DailySchedule.tsx`, `schedule/NextTaskBanner.tsx`, `tasks/TaskForm.tsx`, `availability/WindowForm.tsx`, shadcn/ui primitives in `ui/` |
| Application | `src/application/` | The **Plan module**, which holds every record and runs every write (§2.18), the React provider that exposes it, two hooks, and the clock. | `plan/` (`createPlan`, `taskOperations`, `windowOperations`, `scheduleOperations`, `unitOfWork`, `planState`), `context/PlanProvider.tsx`, `hooks/usePlan.ts`, `hooks/useDailyScheduleView.ts`, `clock.ts` |
| Domain Core | `src/domain/` | Pure functions with no dependencies: the record models, input validation, building and editing records, priority scoring, and scheduling. Every function takes `now` as an argument. | `priority/calculatePriority.ts`, `scheduling/generateDailySchedule.ts`, `scheduling/findScheduleCandidates.ts`, `scheduling/scheduleConsistency.ts`, `scheduling/viewDailySchedule.ts`, `tasks/`, `availability/`, `models/` |
| Persistence | `src/repositories/` | The `PlanStorage` port (the Repository Seam), its Dexie adapter, an in-memory adapter for tests, and one contract suite that both adapters pass. | `planStorage.ts`, `dexie/DexiePlanStorage.ts`, `dexie/db.ts`, `memory/InMemoryPlanStorage.ts`, `planStorageContract.ts`, `errors.ts` |

`src/main.tsx` is the composition root. It creates the Dexie storage and passes it, with the system clock, to `createPlan`, then wraps the app in `PlanProvider`.

**What happens when the user clicks _Generate schedule_ on the Plan view:**

1. `DailySchedule` calls `usePlan().generate(date)`.
2. The Plan module's `scheduleOperations.generate` reads `now` from its clock and opens one write transaction through `PlanStorage`.
3. Inside that transaction it reads the tasks and the schedules from today onward. The Domain Core's `findScheduleCandidates` drops completed tasks and tasks reserved by another date (§2.3). `generateDailySchedule` ranks the candidates and places each one, whole, in the first window gap where it fits (ADR-0003, §2.4).
4. It stores the new schedule in place of the date's old one. If the transaction fails, the held records stay as they were and `error` is set (NFR-04).
5. Once the transaction commits, the Plan's held records change and `PlanProvider` re-renders. `useDailyScheduleView(date)` derives the scheduled items, the Unscheduled Tasks and the Next Task from those records with one `now` (`viewDailySchedule`).

Every other write follows the same path: it validates in the Domain Core, runs one transaction over `PlanStorage`, and updates memory only after the commit. That is how a deleted task or a removed window takes its schedule entries with it atomically (§2.6, §2.17).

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
  - When the selected date is today, `useDailyScheduleView(date)` exposes the **next task**: the earliest block in today's schedule whose task is unfinished, derived by the Domain Core's `findNextTask`. It stays the next task after its start time has passed (spec #18). The Plan view shows it in a banner above the date picker, or a message when there is none. If the plan stays open past midnight, nothing refreshes on its own. The view is derived again only after a change to the records or the selected date. At that point the previous date is no longer today, so its banner disappears. The picker's "today" is still the date when the page loaded (§2.18), but picking the new date shows that date's banner. A generation always reads the current date for the reservation rule (§2.3).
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

_Partly superseded by §2.18 and §2.19: the clock no longer has a default. `createPlan({ storage, clock })` requires it, `PlanProvider` reads `plan.clock`, and only `src/main.tsx` passes the system clock. Still in force: the application layer reads time only through this clock, and tests pass a fixed one._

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

_Partly superseded by §2.18 and §2.19: `createTask` is a Plan module operation that `usePlan()` exposes, the Plan module (not a provider) assigns the id and timestamps, and the outcome type is `SaveTaskOutcome`. Still in force: raw input validated by the Domain Core, the `saved` / `invalid` / `failed` outcomes, and the `isReady` gate._

- **Baseline:** ADR-0004's `useTasks().createTask(data: Omit<TaskRecord, 'id' | 'createdAt' | 'updatedAt'>)` resolves to the new task's id; `error` is a generic `Error`.
- **Change:** `createTask(input: TaskInput)` takes the form's raw values (title, description, and duration as typed), validates them with the Domain Core, and resolves to `{ status: 'saved', task }`, `{ status: 'invalid', errors }` (one message per field), or `{ status: 'failed' }` (storage rejected; `error` holds a user-facing message). `createTask` is refused while `isReady` is false (the start-up load has not succeeded), so a list of only new tasks never hides tasks that could not be read. The provider assigns the id (`crypto.randomUUID()`), `isCompleted: false`, and the timestamps from its clock.
- **Why:** validation lives in the Domain Core and the Application layer must never persist invalid input, so the provider is the place that validates. Returning the outcome lets the form show field messages, reset after a save, and keep the user's input after a storage failure.

### 2.11 Completion is two actions that report the outcome

_Partly superseded by §2.18 and §2.19: both actions are Plan module operations that `usePlan()` exposes, with the outcome type `CompleteTaskOutcome`. Still in force: the two actions, their outcomes, and that asking for the state a task already has changes nothing._

- **Baseline:** ADR-0004's `useTasks().toggleTaskCompletion(id: string)` flips the stored state and resolves to `void`.
- **Change:** `completeTask(id)` marks an unfinished task completed and `markTaskUnfinished(id)` marks a completed task unfinished again (§2.6). Both resolve to `{ status: 'saved', task }` or `{ status: 'failed' }` (storage rejected, or the start-up load has not succeeded; `error` holds a user-facing message). The Domain Core's `setTaskCompletion` builds the new record and stamps `updatedAt` from the provider's clock. Asking for the state a task already has changes nothing. `completedTasks` lists the completed tasks for the view's Completed section, next to the ranked unfinished tasks.
- **Why:** the Tasks view shows the two actions as separate buttons in separate lists, so each call site states its intent; a toggle would flip a task back that a stale view still showed in its old state. Reporting the outcome lets the view keep the button disabled until storage answers, as with create, edit and delete.

### 2.12 Edit and delete report the outcome; edit takes raw form input

_Partly superseded by §2.18 and §2.19: both are Plan module operations that `usePlan()` exposes, and `SaveTaskResult` is now `SaveTaskOutcome` (`DeleteTaskOutcome` for delete). Still in force: the raw-input edit, the outcomes, and when `error` is set._

- **Baseline:** ADR-0004's `useTasks().updateTask(task: TaskRecord)` saves a complete record and `deleteTask(id)` resolves to `void`. §2.10 names `createTask`'s outcome type `CreateTaskResult`.
- **Change:** `updateTask(id, input: TaskInput)` takes the form's raw values, validates them like `createTask` (§2.10), and the Domain Core's `editTask` builds the new record, stamping `updatedAt` from the provider's clock. `deleteTask(id)` resolves to `{ status: 'deleted' }` or `{ status: 'failed' }`. Both resolve to `failed` when storage rejects, with `error` holding a user-facing message, and without touching `error` while the start-up load has not succeeded or when `updateTask` is given an unknown id. Create and edit share one outcome type, `SaveTaskResult` (`saved`, `invalid`, `failed`), which replaces `CreateTaskResult`.
- **Why:** the edit form sends the same raw values as the create form, so it needs the same validation and the same field messages; taking a finished record would let the Presentation tier skip validation and set fields the provider owns (`id`, `createdAt`, `isCompleted`). Reporting the delete outcome lets the view keep the confirm button disabled until storage answers and close the confirmation only after a confirmed delete.

### 2.13 `useTasks` exposes the ranked unfinished tasks

_Partly superseded by §2.18: `useTasks` is gone. `usePlan().rankedTasks` gives the same ranking, which `PlanProvider` computes at the Plan's clock whenever the tasks change._

- **Baseline:** ADR-0004's `UseTasksResult` offers only `tasks`; its component diagram says `useTasks` sorts with the priority comparator, but no ranked list or scores cross the hook.
- **Change:** `rankedTasks: RankedTask[]` lists the unfinished tasks in priority order, each with its `PriorityBreakdown`. The provider ranks with the Domain Core's `rankTasks` at its clock (§2.7) whenever the tasks change. `tasks` stays the stored list, oldest first.
- **Why:** the Tasks view shows each task's score next to it (FR-DP-03). Ranking once in the provider keeps the clock and the comparator out of the Presentation tier.

### 2.14 No `refreshTasks`

_Partly superseded by §2.18: the Plan module, not a tasks provider, loads every task, window and schedule once at start-up. The rule below now applies to all three._

- **Baseline:** ADR-0004's `UseTasksResult` has `refreshTasks()`, which re-reads the tasks from storage.
- **Change:** removed. The provider reads the tasks once at start-up and afterwards changes its state only after storage confirms a write it made itself.
- **Why:** no MVP flow needs it: nothing else writes to IndexedDB while the app is open, so the provider's state cannot drift from storage. Recovering from a failed start-up load means reloading the page.

### 2.15 `useAvailabilityWindows` holds the selected date and reports outcomes

_Partly superseded by §2.18 and §2.19: the provider, its `selectedDate` and `selectDate`, and `AvailabilityWindowRepository` are gone. The Plan view holds the date, and `addWindow` takes it as an argument. Still in force: `validateWindowInput`'s rules, the `saved` / `invalid` / `failed` and `removed` / `failed` outcomes, the `isReady` gate, and that overlapping and touching windows are accepted._

- **Baseline:** ADR-0004 names `useAvailabilityWindows` and `AvailabilityContext` but specifies no interface. `AvailabilityWindowRepository` has `getByDate`, `save`, `saveBulk`, and `delete`.
- **Change:** the provider holds the Plan view's `selectedDate` (`YYYY-MM-DD`). It starts on today, computed once at mount from the provider's clock with the Domain Core's `toCalendarDate` (§2.7), so the date picker itself never reads the time. `selectDate(date)` loads that date's windows and ignores text that is not a calendar date (a cleared picker). `windows` lists the selected date's windows, earliest start first. `addWindow(input: WindowInput)` takes the raw `HH:mm` texts, validates them with the Domain Core's `validateWindowInput` (both times valid, end later than start, FR-DP-01), and resolves to `saved`, `invalid` (one message per field), or `failed`. `removeWindow(id)` resolves to `removed` or `failed`. As in `useTasks`, both are refused until `isReady` (the selected date's windows were read), `error` holds a user-facing message, and `dismissError()` clears it. Overlapping and touching windows are accepted; they are merged at scheduling time. `AvailabilityWindowRepository` drops `saveBulk`: nothing saves several windows at once.
- **Why:** the same reasons as §2.10 and §2.12: validation belongs in the Domain Core, the form needs field messages, and the view needs to know when storage answered. The selected date lives in the provider because the windows it loads depend on it. If the plan was left open past midnight, "today" stays the previous date until reload, like the task ranking (§2.13).

### 2.16 `useDailySchedule` joins the stored schedule with the tasks and windows

_Partly superseded by §2.18: the provider and `DailyScheduleRepository` are gone. `useDailyScheduleView(date)` returns `hasSchedule`, `scheduledItems`, `unscheduledItems`, `isToday` and `nextTask`, and `usePlan()` holds `isLoading`, `isReady`, `error` and `generate(date)`. Still in force: the Domain Core result `{ schedule, unscheduledTasks }`, allocations without `durationMinutes`, no minute totals, the exports `findScheduleCandidates`, `findUnscheduledTasks` and `findScheduleViolations`, and the unscheduled reason derived from the date's current windows._

- **Baseline:** ADR-0004's `UseDailyScheduleResult` is `{ date, schedule | null, isLoading, isGenerating, error, generateSchedule(): Promise<void>, clearSchedule() }`. `DailyScheduleRepository` has `getByDate(): Promise<... | null>`, `getFromDate`, `save`, and `delete`. `generateDailySchedule` returns the flat `ScheduleResult` with `durationMinutes` per allocation and the two minute totals.
- **Change:**
  - The provider sits inside the tasks and availability providers and reads the selected date, tasks, and windows from their hooks. It exposes `hasSchedule`, `scheduledItems` (each allocation with its task, chronological), `unscheduledItems` (the schedule candidates missing from the schedule, in priority order, each with its reason; tasks reserved by another date are not listed), `isToday` and `nextTask` (§2.4), `isLoading`, `isReady`, `error`, `generate()`, and `dismissError()`. There is no `date` (the Plan view's date is `useAvailabilityWindows().selectedDate`), no `isGenerating` (the button keeps it locally, like the completion toggles in §2.11), and no `clearSchedule` (regenerating replaces a date's schedule, and no MVP flow clears one).
  - `generate()` resolves to `generated` or `failed` and is refused until the date's schedule, the tasks, and the windows were all read, so a schedule is never built from a partial read (NFR-04). `scheduledItems` and `unscheduledItems` stay empty while the tasks are not read, and the Plan view then says the schedule is not shown rather than "No tasks are scheduled".
  - `DailyScheduleRepository` has `getByDate(): Promise<DailyScheduleRecord | undefined>` and `save()`, which replaces the date's record. `delete` is dropped (nothing deletes a schedule). `getFromDate(date)` returns that date's and every later schedule, earliest first; the provider reads it from today onward for the reservation rule (§2.3).
  - `generateDailySchedule` returns `{ schedule, unscheduledTasks }`: `schedule` is the `DailyScheduleRecord` to store, so the provider saves it as it is. Allocations carry no `durationMinutes` (it is derived from the times, like a window's, ADR-0002 Decision 1), and the totals are dropped because nothing shows them. The domain also exports `findScheduleCandidates`, which drops completed tasks and tasks reserved by another date (the reservation rule); the provider passes only its result to `generateDailySchedule` and `findUnscheduledTasks`. It exports `findUnscheduledTasks`, which `generateDailySchedule` uses and the provider calls on the stored schedule, and `findScheduleViolations`, which tests run on every schedule they produce.
  - The unscheduled reason is derived from the date's current windows: `NO_WINDOWS_AVAILABLE` when none is usable, otherwise `EXCEEDS_REMAINING_CAPACITY`. A task added after the schedule was generated is therefore listed as not fitting until the user regenerates.
- **Why:** ADR-0002 Decision 3 derives unscheduled tasks instead of storing them, so the hook cannot take them from the generation result. The Plan view needs titles and task state beside each block, which only a join with the tasks gives, and the completion buttons reuse `useTasks` so a completion shows in the schedule at once.

### 2.17 Plans stay consistent through the task and window writes

_Partly superseded by §2.18: the second and third bullets are gone (repository callbacks, `updatedSchedules`, `DailyScheduleProvider`). Plan module operations now apply the rules inside their own `PlanStorage` transaction. The `scheduleConsistency` rules in the first bullet still hold._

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

### 2.19 Operation names and signatures as built

- **Baseline:** ADR-0004 names the result types `SaveTaskResult`, `DeleteTaskResult`, `CompleteTaskResult`, `AddWindowResult`, `RemoveWindowResult` and `GenerateScheduleResult`. `addWindow(input: WindowInput)` uses the provider's selected date, and each provider's clock defaults to the system clock (§2.7).
- **Change:**
  - The types are `SaveTaskOutcome`, `DeleteTaskOutcome`, `CompleteTaskOutcome`, `AddWindowOutcome`, `RemoveWindowOutcome` and `GenerateOutcome` (`src/application/plan/outcomes.ts`). `usePlan` re-exports them.
  - `addWindow(input: AddWindowInput)` takes the date with the times (`AddWindowInput extends WindowInput { date }`). `generate(date)` takes it too.
  - `createPlan({ storage, clock })` requires the clock, with no default. `PlanProvider` has no clock prop and reads `plan.clock`.
- **Why:** an operation reports one of several outcomes, not a single result value, and the new name says so. No provider holds a selected date any more (§2.18), so the view passes it. Without a default, a test cannot accidentally run on the real clock, and the composition root is the one place that picks the system clock.

### 2.20 One context instead of three

- **Baseline:** ADR-0004 and `architecture.md` §6.2 split state into three contexts (tasks, availability, schedule), so that a change to one record type re-renders only the components that read it.
- **Change:** one `PlanContext` carries the hook state, the held records and the clock. Every consumer (`TasksView`, `PlanView`, `DailySchedule`, `NextTaskBanner`) re-renders on every confirmed change.
- **Why:** a schedule depends on tasks and windows, so almost every change touches what more than one view shows. With one context, both views see the same snapshot and a completion shows everywhere at once. The re-render cost the split was meant to save is not measurable at MVP data sizes: a few dozen tasks, rendered without virtualisation. Splitting the context later is a local change behind `usePlan`.

### 2.21 Presentation uses pure Domain Core helpers directly

- **Baseline:** the C4 Level 3 diagrams (`architecture.md` §5.3, ADR-0004 §3.B) show the Presentation tier calling only Application hooks. The prose in `architecture.md` §6 lets a higher tier depend on any lower one.
- **Change:** views and forms import pure Domain Core functions and types: form defaults and conversions (`emptyTaskInput`, `taskToInput`), the date check `isCalendarDate`, and display types such as `UnscheduledReason`. Writes, ranking and schedule derivation still go through the Application hooks.
- **Why:** these helpers are pure and need no state, clock or storage. Wrapping each one in a hook would add indirection without hiding anything. The lint rules (§3) allow Presentation → Domain Core, and still block Presentation → Persistence.

### 2.22 Inline edit and delete confirmation, no dialogs or navigation shell

- **Baseline:** `architecture.md` §6.1 promises edit and delete confirmation dialogs. ADR-0004 §4 lists `ui/` Card, Dialog and Toast, and `layout/` Navbar and Sidebar.
- **Change:**
  - Editing a task opens the task form inside its list row.
  - Deleting asks "Delete this task?" in the row, with **Delete task** and **Keep task** (a labelled group).
  - `AppLayout` is a header with the two view buttons (§2.5), with no navbar or sidebar.
  - `ui/` holds only the primitives in use (Alert, Button, Input, Label, Textarea).
  - Feature components sit in `components/tasks/`, `components/availability/` and `components/schedule/`.
  - Errors use the inline alert (§3), not a toast.
- **Why:** an inline form keeps the user's place in the list and needs no focus management for a modal. Two views need no navigation shell. Each shadcn component is added only when a view uses it, which keeps the dependency policy (§3).

### 2.23 The Domain Core is split finer than planned

- **Baseline:** ADR-0003 plans `scheduling/timeUtils.ts` and `scheduling/engine.ts`. ADR-0004 §4 lists `models/`, `priority/` and `scheduling/`, and the report type `UnscheduledTaskReport`.
- **Change:**
  - `domain/tasks/` and `domain/availability/` hold input validation and record building.
  - `domain/time/calendarDate.ts` holds the calendar-date helpers.
  - Scheduling is one file per function: `timeOfDay`, `normalizeWindows`, `clipWindowsToNow`, `generateDailySchedule`, `findScheduleCandidates`, `findNextTask`, `findScheduleViolations`, `scheduleConsistency` and `viewDailySchedule`.
  - `src/domain/siblingTests.test.ts` fails the build if a Domain Core file has no test beside it.
  - The report type is `UnscheduledTask`.
- **Why:** each ticket added one rule. One file per rule with its own test keeps each diff and review small, and the sibling-test check keeps test-first visible. `UnscheduledTask` matches the glossary term.

### 2.24 The Plan module shares the storage orders

- **Baseline:** ADR-0004 and §3 let the Application tier import only the repository contracts and `PersistenceError`.
- **Change:** the Plan module (`application/plan/records.ts`) imports `byWindowDateAndStart` from `repositories/recordOrder.ts` to keep its held windows in the order `WindowStore.getAll()` promises. `recordOrder.ts` is a pure comparator module next to the port, with no adapter code. The Application tier also never imports `PersistenceError`: it treats any rejected transaction as a failure (§2.25).
- **Why:** memory must keep the same order as storage, or a view would reorder after a reload. Sharing the port's comparators means the adapters and the Plan module cannot drift apart. They are storage orders, not domain rules, so they live with the port. The lint rule bans only `dexie` and the adapters.

### 2.25 Failure handling and storage details as built

- **Baseline:** ADR-0002 Decision 5 translates storage exceptions into `PersistenceError`. ADR-0002 declares indexes on `isCompleted`, `importance`, `deadline` and `createdAt`.
- **Change:**
  - The unit of work (`unitOfWork.ts`) treats any rejected transaction as a failed save. That includes an edit that finds its task already deleted by an earlier transaction. The user sees "could not be saved", and the held records stay as they were (NFR-04).
  - Deleting a task or removing a window that is already gone reports success, because the outcome the user wanted holds.
  - The schema (version 1) keeps every ADR-0002 index, but only `createdAt` and `date` are queried. The Plan module loads all records at start-up and filters in memory (§2.18). The `isCompleted` index never fills, because booleans are not valid IndexedDB keys. That flaw is in the baseline design and is harmless while nothing queries the index.
  - `repositories/planStorageContract.ts` (the shared adapter contract suite) and `application/plan/planTestKit.ts` import `vitest` but are not `*.test.ts` files. Only tests import them, so they never reach the production bundle.
  - shadcn/ui components import `cn` from the `cn` package directly, as `shadcn add` generates them. The `components.json` aliases, including `hooks` (`@/components/hooks`, not created yet), are for the shadcn CLI.
- **Why:** NFR-04 asks that a failed change is reported and not shown as saved, whatever made it fail. Distinguishing error kinds would show the user the same message. Dropping unused indexes needs a schema version bump and a migration for no user-visible gain, so they stay until a query needs one or a migration is due anyway.

### 2.26 Unscheduled tasks are listed only once a date has a schedule

- **Baseline:** ADR-0002 Decision 3 and `architecture.md` §7.3 derive the unscheduled tasks of a date, and do not say what a date without a schedule shows.
- **Change:** `viewDailySchedule` lists no Unscheduled Tasks for a date that has no schedule yet. The Plan view says "No schedule for this date yet". The Glossary defines an Unscheduled Task relative to a generated schedule. Allocations of tasks that no longer exist are skipped when the view is derived.
- **Why:** before generation, the Tasks view already lists every candidate in priority order, so a second list would repeat it. DoD item 4 concerns tasks that do not fit a generated schedule. Deleting a task already removes it from every schedule (§2.6), so skipping a missing task only guards the view against a record that should not exist.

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
  - **jsdom and Testing Library (dev only):** render React in the component tests (`AppLayout.test.tsx`, `TasksView.test.tsx`) and the hook test of `useDailyScheduleView`.
  - **fake-indexeddb (dev only):** an in-process IndexedDB so the Dexie adapter tests run under Node without a browser.
- **Tier boundaries in lint:** per-folder `no-restricted-imports` blocks in `eslint.config.js`. The Domain Core (`src/domain/`) may import only from itself (relative paths or `@/domain/...`). The Presentation tier (`src/components/`) may not import `dexie` or anything under `src/repositories/`. The Application tier (`src/application/`) may import the `PlanStorage` port and the storage orders in `repositories/recordOrder.ts` (§2.24), but not `dexie`, `DexiePlanStorage`, or `InMemoryPlanStorage`. Tests in both tiers may use `InMemoryPlanStorage`. `planOnDexie.test.ts` may also use `DexiePlanStorage`, because the race it checks needs real IndexedDB transactions. Only `src/main.tsx` wires in the Dexie adapter. A separate rule lets code outside `src/application/plan/` import the Plan module only through its entry point, `@/application/plan`. shadcn helpers live in `src/components/lib/` so `src/` holds only the four tiers.
- **Domain Core tests:** a separate lint block for `src/domain/**/*.test.ts` applies the same boundary but also allows `vitest`; production Domain Core files still may not import it.
- **Single clock module:** `src/application/clock.ts` exports `systemClock`; `no-restricted-syntax` rejects `Date.now()`, `Date()` and argument-less `new Date()` everywhere else in `src/` (§2.7).
- **Time input:** availability windows are typed as 24-hour `HH:mm` text, not with a native time picker, which shows AM/PM in some locales. The Domain Core trims the text and accepts `00:00`–`23:59`; a window ends on the day it starts.
- **Duration input:** required positive whole minutes, pre-filled with 30 so a title is all a user must type (FR-TM-01, FR-TM-05).
- **Input limits:** title trimmed and 1–200 characters, description at most 2000 characters, duration 1–1440 minutes (a longer task could never fit a day).
- **UI language and formats:** English UI, 24-hour `HH:mm` times, dates in the browser's locale format.
- **Dependency policy:** runtime dependencies are limited to the Phase 2 stack (React, Dexie, Tailwind CSS, shadcn/ui components as needed, Lucide). Any other dependency needs a stated justification in its PR. No router, form, date, state, or UUID library (`crypto.randomUUID()` is built in).
- **Database schema version 1:** declares the three object stores of ADR-0002 (`tasks`, `availabilityWindows`, `dailySchedules`) with ADR-0002's indexes (§2.25). It has not needed an upgrade. Database name `SmartTaskManagerDB`; tests pass their own name.
- **Persistence errors:** `DexiePlanStorage` wraps every storage exception in a `PersistenceError` (original kept as `cause`). The Plan module turns any failed transaction into one user-facing `error` message (§2.25). Both views show it in an inline alert at the top of the view (on Plan, below the Next-task banner), and either view can dismiss it. No toast library is added.
- **Record order:** `TaskStore.getAll()` returns tasks oldest first (ties by id), and windows come earliest start first (`repositories/recordOrder.ts`, §2.24). The Tasks view shows `usePlan().rankedTasks`, which is in priority order.
- **Composition root:** `src/main.tsx` is the only place that creates the Dexie database. It builds `SmartTaskManagerDb` → `DexiePlanStorage` → `createPlan({ storage, clock: systemClock })` → `PlanProvider`. Tests use `InMemoryPlanStorage` (`src/repositories/memory/`), which can be switched to fail reads or writes.
- **Configuration:** the app has no credentials. Any configuration (such as a deployment base path) comes from Vite environment variables, never from hard-coded values.

## 4. Testing Approach

Tests are written test-first during Phase 3, at three seams:

1. **Domain core:** priority scoring, tie-breaking, window normalisation, and schedule generation are pure functions tested directly with a fixed `now`.
2. **Plan module over the Repository Seam:** `InMemoryPlanStorage` implements the `PlanStorage` port and backs the Plan module's tests: start-up load, task, window and schedule operations, and the consistency rules inside one transaction. Its `failReads` / `failWrites` switches verify NFR-04: a failed save leaves the held records unchanged and sets `error`.
3. **Storage adapters:** `DexiePlanStorage` (against `fake-indexeddb`, a dev dependency) and `InMemoryPlanStorage` both run one shared contract suite (`repositories/planStorageContract.ts`), which covers atomicity, record order and read-only transactions. `planOnDexie.test.ts` runs a delete racing a generation on real IndexedDB transactions.

Systematic UI testing is due in Phase 4. Two component tests exist already: the app-shell smoke test (`AppLayout.test.tsx`), which renders the app and switches views, and `TasksView.test.tsx`, which covers the task list and its actions. A hook test covers `useDailyScheduleView`.

As of this ticket, the suite has 28 test files. `npm run check` (typecheck, lint, format check, tests, build) runs in CI on every pull request.

**Acceptance check (MVP 11, #29):** before the hand-in, the MVP Definition of Done (`mvp.md` §6) and NFR-01 to NFR-04 were walked through by hand in the running app, started on a fresh clone from the README alone. For NFR-04, a failed save was forced from the browser console by making every IndexedDB write throw. The checklist with each item's result, the date and the browser is in the PR of #29.

## 5. Running the Application

See [README.md](../README.md), section _Getting Started_: install Node 26, run `npm ci`, then `npm run dev`. No configuration is needed.
