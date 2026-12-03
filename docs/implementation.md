# Implementation: Smart Task Manager MVP

> **Phase:** Phase 3 – Implementation
> **Baseline:** [Architecture Specification](architecture.md) (Phase 2, frozen), [MVP Scope](mvp.md), [Requirements](requirements.md), [Glossary](../GLOSSARY.md)
> **Status:** In progress. Sections marked _TBD_ are filled in as the MVP tickets land.

## 1. Overview

_TBD: short tour of the codebase as built, following the four tiers (Presentation, Application, Domain Core, Persistence)._

## 2. Deviations from the Planned Architecture

Decisions that change or sharpen the Phase 2 architecture. Each entry gives the baseline, the change, and why.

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
- **Why:** NFR-01 makes the next task's start time the central cue. A plan generated at 14:00 must not place that task at 09:00.

### 2.5 Two views instead of three, no router

- **Baseline:** three views: Dashboard, Task Management, Daily Schedule.
- **Change:** two views, switched by plain application state:
  - **Plan:** a date picker defaulting to today, the next-task banner when the date is today, availability windows, the daily schedule, and unscheduled tasks.
  - **Tasks:** the priority-ranked task list plus create, edit, and delete.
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
- **Why:** application-layer tests pass a fixed clock instead of faking timers. Only the provider default and the date picker's "today" know the real time.

### 2.8 Deployment deferred

- **Baseline:** deployment to GitHub Pages via GitHub Actions.
- **Change:** the official run path is local (`npm ci && npm run dev`). Deployment is optional, after the MVP Definition of Done passes. If added, the base path comes from a Vite environment variable.

## 3. Technical Decisions

- **Project layout:** Vite `react-ts` project at the repository root, so source paths match the architecture's tiers.
- **Toolchain:** npm, Node version pinned (`.nvmrc` and `engines`), TypeScript `strict`, ESLint (template default), Prettier.
- **Duration input:** required positive whole minutes, pre-filled with 30 so a title is all a user must type (FR-TM-01, FR-TM-05).
- **Input limits:** title trimmed and 1–200 characters, description at most 2000 characters, duration 1–1440 minutes (a longer task could never fit a day).
- **UI language and formats:** English UI, 24-hour `HH:mm` times, dates in the browser's locale format.
- **Dependency policy:** runtime dependencies are limited to the Phase 2 stack (React, Dexie, Tailwind CSS, shadcn/ui components as needed, Lucide). Any other dependency needs a stated justification in its PR. No router, form, date, state, or UUID library (`crypto.randomUUID()` is built in).
- **Configuration:** the app has no credentials. Any configuration (such as a deployment base path) comes from Vite environment variables, never from hard-coded values.

## 4. Testing Approach

Tests are written test-first during Phase 3, at three seams:

1. **Domain core:** priority scoring, tie-breaking, window normalisation, and schedule generation are pure functions tested directly with a fixed `now`.
2. **Repository Seam:** an in-memory implementation of the repository interfaces backs application-layer tests. A failing variant verifies NFR-04 (a failed save leaves state unchanged and shows an error).
3. **Dexie adapter:** light tests against `fake-indexeddb` (dev dependency only), mainly the delete-and-unschedule transaction.

UI component tests are deferred to Phase 4.

## 5. Running the Application

See [README.md](../README.md). _TBD: written with the scaffold ticket._
