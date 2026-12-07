# ADR-0004: Modular Client Monolith Architecture, Component Design, and Public Module Interfaces

- **Status:** Accepted (for MVP), amended in Phase 3
- **Date:** 2026-11-20
- **Decision Makers:** Development Team (`jakspt`)
- **Ticket Reference:** [[#11] Design component architecture and public module interfaces](https://github.com/JohnnyJoster3223/Paise_ProjektWS26/issues/11)

## Phase 3 Amendments

Rationale for each amendment: `docs/implementation.md` §2. The specifications below already reflect them; the C4 diagrams are kept as drawn in Phase 2.

- **Two views, no router (§2.5):** the Presentation layer has a **Plan** view (date picker, next-task banner for today, availability windows, daily schedule, unscheduled tasks) and a **Tasks** view (ranked list, create/edit/delete, completion), switched by application state. Dashboard, Daily Schedule, and Window Manager views are folded into Plan.
- **Injected clock (§2.7, §2.19):** the Application layer reads time only through an injected `clock: () => Date`. Since the Plan module (§2.18), `createPlan({ storage, clock })` requires it (no default), `PlanProvider` reads `plan.clock`, and only `src/main.tsx` passes the system clock.
- **Repository Seam extensions (§2.3, §2.6):** schedules can be read from a date onward, and task/window changes that affect schedules are written atomically with them (ADR-0002, Decision 7).
- **Versions:** React, Vite, and TypeScript are the latest stable releases, not "React 18".
- **shadcn/ui helpers (§2.9):** shadcn's class-merging helpers live in `src/components/lib/`, not a top-level `src/lib/`.
- **`createTask` validates raw input (§2.10):** `createTask(input: TaskInput)` takes the form's raw values, validates them in the Domain Core, and resolves to `saved` (with the task), `invalid` (with one message per field), or `failed` (storage rejected, `error` set). `error` carries a user-facing message; `dismissError()` clears it. `isReady` turns true once the start-up load succeeded; until then `createTask` is refused, so a failed load is never hidden behind a list of only new tasks (NFR-04).
- **Completion as two actions (§2.11):** `completeTask(id)` and `markTaskUnfinished(id)` replace `toggleTaskCompletion` and resolve to `saved` or `failed`; `completedTasks` lists the completed tasks.
- **Edit and delete report the outcome (§2.12):** `updateTask(id, input: TaskInput)` validates raw form input like `createTask`; both resolve to `SaveTaskResult`, which replaces `CreateTaskResult`. `deleteTask(id)` resolves to `deleted` or `failed`. Like `createTask`, editing, deleting and completion are refused until `isReady`.
- **Ranked tasks (§2.13):** `useTasks()` exposes `rankedTasks`, the unfinished tasks in priority order with their scores, ranked by the Domain Core's `rankTasks` at the provider's clock.
- **No `refreshTasks` (§2.14):** tasks are read once at start-up; nothing else writes to IndexedDB while the app is open.
- **Daily schedule (§2.16):** `useDailySchedule()` joins the selected date's stored schedule with the tasks and windows: `hasSchedule`, `scheduledItems`, `unscheduledItems` (with reasons), `isToday` and `nextTask` (§2.4), `isReady`, `error`, `generate()` (resolves to `generated` or `failed`, refused until everything was read), and `dismissError()`. `DailyScheduleRepository` has `getByDate` (`undefined` when none), `getFromDate` (that date and later, earliest first; read for the reservation rule, §2.3) and `save`; `generateDailySchedule` returns `{ schedule, unscheduledTasks }`, and the provider passes it, like `findUnscheduledTasks`, only the schedule candidates from `findScheduleCandidates` (§2.3).
- **Plans stay consistent (§2.6, §2.17):** `TaskRepository.save`/`delete` and `AvailabilityWindowRepository.delete` take a Domain Core consistency rule, run it on the stored schedules inside the change's transaction, write its result with the change, and resolve to the rewritten schedules. `useTasks()` and `useAvailabilityWindows()` expose them as `updatedSchedules`, which `DailyScheduleProvider` holds in place of its copies.
- **Availability windows (§2.15):** `useAvailabilityWindows()` holds the Plan view's `selectedDate` (starting on the provider clock's today) and that date's `windows`. `addWindow(input: WindowInput)` validates raw `HH:mm` input and resolves to `saved`, `invalid`, or `failed`; `removeWindow(id)` resolves to `removed` or `failed`; both are refused until `isReady`. `AvailabilityWindowRepository` has no `saveBulk`.
- **Plan module (§2.18), superseding the availability, daily schedule and consistency amendments above (§2.15, §2.16, §2.17):** one `PlanProvider` over the Plan module and two hooks replace the three providers, Contexts and hooks. `usePlan()` returns the tasks, ranked tasks, completed tasks, windows by date, `isLoading`, `isReady`, `error`, `today` and every operation; `useDailyScheduleView(date)` returns the Domain Core's `viewDailySchedule` for a date. The Plan view holds the selected date itself. One `PlanStorage` port replaces the Repository Seam's three repository interfaces: its only operation runs a unit of work in a transaction over plain task, window and schedule stores, and Domain Core rules run in the Plan module, never in an adapter. The old providers, hooks and repository interfaces were deleted once the app ran on the Plan module (#49); the specifications below still show them as the baseline design.
- **Names and signatures (§2.19):** the outcome types are `SaveTaskOutcome`, `DeleteTaskOutcome`, `CompleteTaskOutcome`, `AddWindowOutcome`, `RemoveWindowOutcome` and `GenerateOutcome` (the `…Result` names below are the baseline). `addWindow(input: AddWindowInput)` and `generate(date)` take the date from the view.
- **One context (§2.20):** `PlanContext` replaces `TasksContext`, `ScheduleContext` and `AvailabilityContext`; every consumer re-renders on each confirmed change. The re-render isolation of the three-context split is given up.
- **Presentation → Domain Core (§2.21):** views and forms may import pure Domain Core helpers and types (form defaults, date checks); writes, ranking and schedule derivation still go through the hooks. The C4 Level 3 diagram is kept as drawn.
- **No dialogs or navigation shell (§2.22):** edit and delete confirmation are inline in the task row; `AppLayout` is a header with the two view buttons; `ui/` holds only the shadcn primitives in use (Alert, Button, Input, Label, Textarea); feature components sit in `components/tasks/`, `components/availability/` and `components/schedule/`. The directory tree below is the baseline.
- **Finer Domain Core (§2.23):** `domain/tasks/`, `domain/availability/` and `domain/time/` join `models/`, `priority/` and `scheduling/`, with one file and one sibling test per rule; the unscheduled report type is `UnscheduledTask`.
- **Storage orders (§2.24):** the Plan module may import the pure comparators in `repositories/recordOrder.ts` besides the `PlanStorage` port.

---

## Context and Problem Statement

For Phase 2 of the Smart Task Manager project (`ai_docs/phases/phase_2_architecture.md`) and in alignment with [ADR-0001](0001-architecture-variant-selection.md) (Modular Client Monolith in React/TypeScript), [ADR-0002](0002-client-side-persistence-strategy-and-schema.md) (Client-Side Persistence via Dexie.js), and [ADR-0003](0003-deterministic-priority-and-greedy-scheduling-engine.md) (Pure Priority Scoring & Greedy Scheduling Engine), we must specify the complete component architecture and public module interfaces.

We must define:
1. **Architectural Layering:** The structural boundaries between Presentation (UI), Application (State/Hooks), Domain Core (Logic), and Persistence (Repository Seam).
2. **Public TypeScript Interfaces:** Concise, high-leverage TypeScript contracts across all system seams without Hungarian prefixes (`TaskRepository`, not `ITaskRepository`).
3. **Application State & Reactivity:** The coordination mechanism connecting async persistence to reactive UI views while strictly satisfying NFR-04 (Data Integrity).
4. **Viewer-Friendly C4 Architecture Visualizations:** C4 Level 2 Container and C4 Level 3 Component diagrams clearly illustrating system boundaries and module interactions.

---

## Decision Drivers

1. **Deep Modules & Clean Seams (`codebase-design`):** Modules must present minimal, highly cohesive interfaces while hiding substantial implementation complexity.
2. **Strict Seam Decoupling:** The Presentation and Domain layers must never directly touch Dexie.js or IndexedDB; all storage interactions must cross the asynchronous **Repository Seam**.
3. **Transactional Integrity & Error Resilience (NFR-04):** State mutations must use pessimistic confirmation (awaiting storage commit before updating React state) to prevent false-positive saved states or UI desynchronization.
4. **Zero-Dependency Domain Core:** Scheduling and priority calculations must remain 100% pure functions accepting plain records and injected timestamps (`now: Date`), completely isolated from React or browser DOM APIs.
5. **Simplicity & Minimal Bundle Size:** Leverage idiomatic React Context and custom hooks rather than heavyweight external state libraries (Redux, Zustand, TanStack Query), keeping bundle weight small and maintenance straightforward.
6. **Viewer-Friendly Visual Clarity:** Architecture diagrams must be instantly comprehensible to reviewers, students, and evaluators.

---

## Decision Outcome

**Chosen Architecture:** **Modular Client Monolith with 4 Layered Tiers**

```
┌────────────────────────────────────────────────────────────────────────┐
│ 1. Presentation Layer (React + Vite + Tailwind CSS + shadcn/ui)        │
│    - PlanView, TasksView                                               │
├────────────────────────────────────────────────────────────────────────┤
│ 2. Application Layer (React Context & Custom Hooks)                    │
│    - TasksContext / useTasks, ScheduleContext / useDailySchedule       │
├────────────────────────────────────────────────────────────────────────┤
│ 3. Domain Core (Pure TypeScript, Zero Dependencies)                    │
│    - calculatePriorityBreakdown, compareTasksByPriority                │
│    - generateDailySchedule, timeUtils (Integer minutes arithmetic)     │
├────────────────────────────────────────────────────────────────────────┤
│ 4. Persistence Layer (Repository Seam & Dexie.js IndexedDB Adapters)   │
│    - TaskRepository, AvailabilityWindowRepository, ScheduleRepository  │
│    - DexieTaskRepository, DexieWindowRepository, DexieScheduleRepo     │
└────────────────────────────────────────────────────────────────────────┘
```

---

## Detailed Specifications

### 1. Public TypeScript Module Interfaces

#### A. Persistence Layer: The Repository Seam (`src/repositories/interfaces.ts`)

Following TypeScript conventions, interface names omit the `I` prefix. All methods return native Promises:

```typescript
import {
  TaskRecord,
  AvailabilityWindowRecord,
  DailyScheduleRecord,
} from '../domain/models';

/**
 * Repository Seam contract for Task persistence.
 */
export interface TaskRepository {
  getAll(): Promise<TaskRecord[]>;
  getById(id: string): Promise<TaskRecord | null>;
  // Phase 3 (§2.17): the rule runs on the stored schedules in the same transaction
  save(task: TaskRecord, updateSchedules?: ScheduleUpdate): Promise<DailyScheduleRecord[]>;
  saveBulk(tasks: TaskRecord[]): Promise<void>;
  delete(id: string, updateSchedules?: ScheduleUpdate): Promise<DailyScheduleRecord[]>;
}

/**
 * Repository Seam contract for Availability Window persistence.
 */
export interface AvailabilityWindowRepository {
  getByDate(date: string): Promise<AvailabilityWindowRecord[]>;
  save(window: AvailabilityWindowRecord): Promise<void>;
  // saveBulk removed in Phase 3 (§2.15)
  delete(id: string, updateSchedules?: WindowRemovalUpdate): Promise<DailyScheduleRecord[]>; // Phase 3 (§2.17)
}

/**
 * Repository Seam contract for Daily Schedule persistence.
 */
export interface DailyScheduleRepository {
  getByDate(date: string): Promise<DailyScheduleRecord | undefined>; // Phase 3 (§2.16)
  getFromDate(date: string): Promise<DailyScheduleRecord[]>; // Phase 3: reservation rule (§2.3), the start date included
  save(schedule: DailyScheduleRecord): Promise<void>;
  // delete removed in Phase 3 (§2.16): regenerating replaces a date's schedule
}

// Phase 3 (§2.17): a task deletion, a task duration change, or a window
// removal is written together with the affected daily schedules in one
// transaction (ADR-0002, Decision 7). The Domain Core rule is passed in and
// runs inside the transaction:
// type ScheduleUpdate = (schedules: DailyScheduleRecord[]) => DailyScheduleRecord[];
// type WindowRemovalUpdate = (schedule: DailyScheduleRecord | undefined,
//   remainingWindows: AvailabilityWindowRecord[]) => DailyScheduleRecord[];
```

#### B. Domain Core Contracts (`src/domain/`)

Pure functions and immutable calculation outputs (specified in ADR-0003):

```typescript
// src/domain/priority/calculatePriority.ts
export interface PriorityBreakdown {
  score: number; // 20 - 100
  urgencyScore: number; // 10 - 60
  importanceScore: number; // 10 - 40
}

export function calculatePriorityBreakdown(
  task: { deadline?: string; importance?: 'LOW' | 'MEDIUM' | 'HIGH' },
  now: Date
): PriorityBreakdown;

export function compareTasksByPriority(
  a: TaskRecord,
  b: TaskRecord,
  now: Date
): number;

export interface RankedTask { // Phase 3 (§2.13)
  task: TaskRecord;
  priority: PriorityBreakdown;
}

// Phase 3 (§2.13): the unfinished tasks, sorted by compareTasksByPriority.
export function rankTasks(tasks: readonly TaskRecord[], now: Date): RankedTask[];

// src/domain/scheduling/engine.ts
// Phase 3: callers pass generateDailySchedule the schedule candidates from
// findScheduleCandidates(tasks, schedules, targetDate, now), which drops tasks
// reserved by the daily schedules of other dates from today onward (ADR-0003).
export interface ScheduledTaskAllocation {
  taskId: string;
  startTime: string; // "HH:mm"
  endTime: string;   // "HH:mm"
}

export interface UnscheduledTaskReport {
  taskId: string;
  reason: 'EXCEEDS_REMAINING_CAPACITY' | 'NO_WINDOWS_AVAILABLE';
}

export interface ScheduleResult { // Phase 3 (§2.16): the record to store, plus the unscheduled
  schedule: DailyScheduleRecord;
  unscheduledTasks: UnscheduledTaskReport[];
}

export function generateDailySchedule(
  tasks: TaskRecord[],
  windows: AvailabilityWindowRecord[],
  targetDate: string,
  now: Date
): ScheduleResult;
```

#### C. Application Layer: Custom Hooks & State Contracts (`src/application/`)

```typescript
// Baseline design, replaced by the Plan module (§2.18): every provider
// (TasksContext, ScheduleContext, AvailabilityContext) received its
// repositories and `clock: () => Date`. As built, `createPlan({ storage, clock })`
// requires the clock (§2.19) and the outcome types are named `…Outcome`.

// src/application/hooks/useTasks.ts
export type SaveTaskResult = // Phase 3 (§2.10, §2.12): create and edit
  | { status: 'saved'; task: TaskRecord }
  | { status: 'invalid'; errors: TaskInputErrors }
  | { status: 'failed' };

export type DeleteTaskResult = // Phase 3 (§2.12)
  | { status: 'deleted' }
  | { status: 'failed' };

export type CompleteTaskResult = // Phase 3 (§2.11)
  | { status: 'saved'; task: TaskRecord }
  | { status: 'failed' };

export interface UseTasksResult {
  tasks: TaskRecord[];
  rankedTasks: RankedTask[]; // Phase 3 (§2.13): unfinished, in priority order
  completedTasks: TaskRecord[]; // Phase 3 (§2.11)
  isLoading: boolean;
  isReady: boolean; // Phase 3 (§2.10): start-up load succeeded
  error: Error | null; // Phase 3 (§2.10): message is user-facing
  createTask: (input: TaskInput) => Promise<SaveTaskResult>; // Phase 3 (§2.10)
  updateTask: (id: string, input: TaskInput) => Promise<SaveTaskResult>; // Phase 3 (§2.12)
  deleteTask: (id: string) => Promise<DeleteTaskResult>; // Phase 3 (§2.12)
  completeTask: (id: string) => Promise<CompleteTaskResult>; // Phase 3 (§2.11)
  markTaskUnfinished: (id: string) => Promise<CompleteTaskResult>; // Phase 3 (§2.11)
  updatedSchedules: DailyScheduleRecord[]; // Phase 3 (§2.17): rewritten by the last change
  dismissError: () => void; // Phase 3 (§2.10)
  // refreshTasks removed in Phase 3 (§2.14)
}

// src/application/hooks/useAvailabilityWindows.ts (Phase 3, §2.15)
export type AddWindowResult =
  | { status: 'saved'; window: AvailabilityWindowRecord }
  | { status: 'invalid'; errors: WindowInputErrors }
  | { status: 'failed' };

export type RemoveWindowResult =
  | { status: 'removed' }
  | { status: 'failed' };

export interface UseAvailabilityWindowsResult {
  selectedDate: CalendarDate; // "YYYY-MM-DD", starts on the provider clock's today
  selectDate: (date: string) => void; // ignores text that is not a calendar date
  windows: AvailabilityWindowRecord[]; // the selected date's, earliest start first
  isLoading: boolean;
  isReady: boolean; // the selected date's windows were read
  error: Error | null; // message is user-facing
  addWindow: (input: WindowInput) => Promise<AddWindowResult>;
  removeWindow: (id: string) => Promise<RemoveWindowResult>;
  updatedSchedules: DailyScheduleRecord[]; // Phase 3 (§2.17): rewritten by the last removal
  dismissError: () => void;
}

// src/application/hooks/useDailySchedule.ts
export interface UseDailyScheduleResult { // Phase 3 (§2.16): replaces the Phase 2 shape
  hasSchedule: boolean;
  scheduledItems: ScheduledItem[]; // chronological, each with its task
  unscheduledItems: UnscheduledItem[]; // unfinished tasks missing from the schedule, with reasons
  isToday: boolean; // the selected date is the clock's today (§2.4)
  nextTask: ScheduledItem | null; // earliest unfinished task in today's schedule; null on other dates
  isLoading: boolean;
  isReady: boolean;
  error: Error | null;
  generate: () => Promise<GenerateScheduleResult>; // 'generated' | 'failed'
  dismissError: () => void;
}
```

---

### 2. State Mutation & Integrity Strategy (NFR-04 Compliance)

1. **Pessimistic State Updates:**
   Custom hooks await successful IndexedDB commits (`await repository.save(entity)`) before updating React state. Because Dexie operations execute locally within ~1–2 ms, there is no noticeable user lag, and false-positive state displays are completely prevented.
2. **Explicit Error Handling & Notifications:**
   If a repository write rejects (e.g., browser quota exceeded), the catch block captures the error, sets `error`, and invokes a non-intrusive toast notification (via shadcn/ui Toast/Sonner), preserving the previously saved in-memory state.

---

### 3. C4 Architecture Visualizations (Viewer-Friendly)

#### A. C4 Level 2: Container Diagram

```mermaid
flowchart TD
    classDef person fill:#08427B,stroke:#073B6F,color:#fff;
    classDef spa fill:#1168BD,stroke:#0B4884,color:#fff;
    classDef storage fill:#1168BD,stroke:#0B4884,color:#fff;
    classDef cdn fill:#666666,stroke:#444444,color:#fff;

    User("User<br/>[Student / Professional]<br/>Manages daily tasks and schedule"):::person

    subgraph BrowserEnvironment ["Client Browser Environment"]
        SPA["Single-Page Application (SPA)<br/>[React 18, TypeScript, Vite]<br/>Executes UI, deterministic prioritization,<br/>and greedy schedule generation"]:::spa
        IndexedDB["Browser IndexedDB<br/>[Dexie.js Client Storage]<br/>Stores tasks, availability windows,<br/>and daily schedules locally"]:::storage
    end

    subgraph StaticHosting ["Static Cloud Edge"]
        Cloudflare["Static CDN Host<br/>[Cloudflare Pages / GitHub Pages]<br/>Serves pre-compiled HTML, JS, CSS"]:::cdn
    end

    User -->|"1. Opens app / Interacts with UI"| SPA
    Cloudflare -.->|"Serves bundle over HTTPS"| SPA
    SPA -->|"2. Reads & writes transactionally<br/>(Async Repository Seam)"| IndexedDB
```

#### B. C4 Level 3: Component Diagram (Modular Client Monolith)

```mermaid
flowchart TD
    classDef ui fill:#2A6F97,stroke:#014F86,color:#fff;
    classDef app fill:#014F86,stroke:#012A4A,color:#fff;
    classDef domain fill:#2C7DA0,stroke:#014F86,color:#fff;
    classDef repo fill:#468FAF,stroke:#014F86,color:#fff;
    classDef db fill:#012A4A,stroke:#012A4A,color:#fff;

    subgraph PresentationLayer ["1. Presentation Layer (UI Views & Controls)"]
        DashboardView["Dashboard View<br/>[React View]"]:::ui
        TaskListView["Task Management View<br/>[React View]"]:::ui
        ScheduleView["Daily Schedule View<br/>[React View]"]:::ui
        UIComponents["UI Primitives<br/>[shadcn/ui + Tailwind CSS]"]:::ui
    end

    subgraph ApplicationLayer ["2. Application Layer (State & Hook Seam)"]
        TasksHook["useTasks / TasksContext<br/>[Custom Hook & Context]"]:::app
        ScheduleHook["useDailySchedule / ScheduleContext<br/>[Custom Hook & Context]"]:::app
        WindowsHook["useAvailabilityWindows<br/>[Custom Hook & Context]"]:::app
    end

    subgraph DomainCore ["3. Domain Core (Pure TypeScript Engine)"]
        PriorityCalc["Priority Calculator<br/>[calculatePriorityBreakdown]<br/>Piecewise urgency & importance scoring"]:::domain
        SchedulerEngine["Scheduling Engine<br/>[generateDailySchedule]<br/>Greedy atomic first-fit slot allocation"]:::domain
        TimeUtils["Time Arithmetic<br/>[timeUtils]<br/>Integer minutes normalization & merging"]:::domain
    end

    subgraph PersistenceLayer ["4. Persistence Layer (Repository Seam)"]
        TaskRepo["TaskRepository<br/>[Interface Seam]"]:::repo
        WindowRepo["AvailabilityWindowRepository<br/>[Interface Seam]"]:::repo
        ScheduleRepo["DailyScheduleRepository<br/>[Interface Seam]"]:::repo
        DexieAdapters["Dexie DB Adapters<br/>[SmartTaskManagerDB]<br/>ACID transactional storage"]:::repo
    end

    subgraph ClientStorage ["Browser Local Storage"]
        IDB[("IndexedDB<br/>Object Stores:<br/>tasks | windows | schedules")]:::db
    end

    %% UI to Application
    DashboardView --> TasksHook
    DashboardView --> ScheduleHook
    TaskListView --> TasksHook
    ScheduleView --> ScheduleHook
    ScheduleView --> WindowsHook
    PresentationLayer -.-> UIComponents

    %% Application to Domain Core
    TasksHook -->|"Sorts tasks using comparator"| PriorityCalc
    ScheduleHook -->|"Invokes pure schedule generation"| SchedulerEngine
    SchedulerEngine --> PriorityCalc
    SchedulerEngine --> TimeUtils

    %% Application to Persistence Layer
    TasksHook -->|"CRUD via async seam"| TaskRepo
    WindowsHook -->|"CRUD via async seam"| WindowRepo
    ScheduleHook -->|"Persists schedule"| ScheduleRepo

    %% Persistence to Database
    TaskRepo --> DexieAdapters
    WindowRepo --> DexieAdapters
    ScheduleRepo --> DexieAdapters
    DexieAdapters -->|"Async read/write"| IDB
```

---

### 4. Codebase Directory Organization

To enforce architectural depth and prevent circular dependencies:

```
src/
├── domain/                  # Tier 3: Pure domain algorithms (zero dependencies)
│   ├── models/              # TypeScript domain types & records
│   ├── priority/            # Priority scoring & comparator
│   └── scheduling/          # Greedy first-fit engine & time arithmetic
├── repositories/            # Tier 4: Public Repository Seam & Dexie adapters
│   ├── interfaces.ts        # TaskRepository, AvailabilityWindowRepository, etc.
│   └── dexie/               # Dexie.js database instance & adapter implementations
├── application/             # Tier 2: Application state, React Contexts, custom hooks
│   ├── context/             # TasksContext, ScheduleContext, AvailabilityContext
│   └── hooks/               # useTasks, useDailySchedule, useAvailabilityWindows
└── components/              # Tier 1: Presentation layer
    ├── views/               # PlanView, TasksView
    ├── layout/              # Navbar, Sidebar, AppLayout
    ├── ui/                  # shadcn/ui primitives (Button, Card, Dialog, Toast)
    └── lib/                 # shadcn/ui helpers (class merging)
```

---

## Architectural Consequences & Accepted Trade-offs

### Positive Consequences
- **High Architectural Depth:** Domain Core and Repositories expose concise, minimal surfaces while encapsulating robust algorithmic and database logic.
- **Trivial Seam Testing:**
  - Domain algorithms are tested via simple pure input/output unit tests.
  - Custom hooks are tested with in-memory mock repository adapters (`InMemoryTaskRepository`) without IndexedDB overhead.
- **Painless Evolutionary Path:** To evolve to a client-server architecture (Variant B), only the adapters under `src/repositories/` need to be swapped with HTTP fetch implementations; the Domain Core, Application Hooks, and Presentation components remain untouched.

### Accepted Trade-offs
- **Context Re-renders:** Global Context updates cause component tree evaluations; mitigated by splitting into three focused contexts (`TasksContext`, `ScheduleContext`, `AvailabilityContext`) rather than a single massive state blob.
