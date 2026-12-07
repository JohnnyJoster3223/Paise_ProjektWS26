# Smart Task Manager Domain

Anti-procrastination single-day task planning application focused on deterministic prioritization and automated schedule generation.

## Language

### Planning & Tasks

**Task**:
A distinct unit of personal or professional work to be planned, defined by a title, an estimated duration, and optionally a description, deadline, and importance level.
_Avoid_: Todo, item, job, ticket

**Completed Task**:
A task the user has marked as done; it stays visible where it was planned but is never a candidate for schedule generation again unless the user marks it unfinished.
_Avoid_: Done item, closed task, archived task

**Deadline**:
The calendar date by which a task should be finished; the task falls due at the end of that day.
_Avoid_: Due time, cutoff

**Importance Level**:
An optional, user-assigned discrete rating (Low, Medium, High) indicating how critical a task is to complete; a task without one is ranked as Medium.
_Avoid_: Urgency, priority score, rank

**Deterministic Priority Score**:
A normalized numerical score calculated transparently from a task's deadline and importance level used to rank tasks objectively.
_Avoid_: Dynamic score, AI priority, weight

**Availability Window**:
A contiguous interval of time on a specific calendar date during which the user is available to work on tasks.
_Avoid_: Time slot, free time, work block

**Daily Schedule**:
An ordered, non-overlapping sequence of tasks assigned to specific time ranges within a day's availability windows.
_Avoid_: Calendar, agenda, timetable

**Atomic Slot Allocation**:
The scheduling strategy that assigns a task to an availability window as a single, contiguous time block without splitting across multiple windows or days.
_Avoid_: Task slicing, partial scheduling, chunking

**Reserved Task**:
An unfinished task contained in the daily schedule of today or a future date; it cannot be placed on any other date. Daily schedules of past dates reserve nothing.
_Avoid_: Booked task, locked task, assigned task

**Schedule Candidate**:
An unfinished task that is not reserved by a date other than the one being planned, and is therefore eligible when that date's daily schedule is generated.
_Avoid_: Eligible task, open task

**Next Task**:
The earliest unfinished task in today's daily schedule, shown with its start time even when that time has passed. Other dates have no next task.
_Avoid_: Current task, upcoming task

**Unscheduled Task**:
A schedule candidate for a given date that does not appear in that date's generated daily schedule, because it did not fit or became a candidate after the schedule was generated. Before a date's schedule is generated, no task is unscheduled for that date. A task reserved by another date is not unscheduled.
_Avoid_: Backlog item, pending task, overflow

### Architecture & System Seams

**Repository Seam**:
The asynchronous abstraction boundary separating domain logic and state hooks from concrete storage implementations.
_Avoid_: Database layer, storage adapter, API service

**Plan module**:
The single Application-tier owner of every task, availability window and daily schedule, and of every write to them. Each write runs as one unit of work over `PlanStorage`, the Repository Seam's port (`docs/implementation.md` §2.18).
_Avoid_: Store, plan service
