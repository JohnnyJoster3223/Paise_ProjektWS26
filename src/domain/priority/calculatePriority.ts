import type { ImportanceLevel, TaskRecord } from '../models/task';

/** How a task's deterministic priority score is made up (ADR-0003). */
export interface PriorityBreakdown {
  /** `urgencyScore + importanceScore`: 20 to 100, higher ranks first. */
  score: number;
  /** 10 to 60, from the time left until the deadline. */
  urgencyScore: number;
  /** 10 to 40, from the importance level. */
  importanceScore: number;
}

/** A task together with its priority, as shown in the ranked list. */
export interface RankedTask {
  task: TaskRecord;
  priority: PriorityBreakdown;
}

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

const IMPORTANCE_SCORES: Record<ImportanceLevel, number> = { HIGH: 40, MEDIUM: 25, LOW: 10 };

/** A task without an importance level is ranked as Medium (docs/implementation.md §2.1). */
const DEFAULT_IMPORTANCE: ImportanceLevel = 'MEDIUM';

/** Urgency of a task without a deadline or with a distant one. */
const NEUTRAL_URGENCY = 10;

function urgencyScore(deadline: string | undefined, now: Date): number {
  if (deadline === undefined) return NEUTRAL_URGENCY;
  const remaining = new Date(deadline).getTime() - now.getTime();
  if (remaining < 0) return 60;
  if (remaining <= DAY_MS) return 50;
  if (remaining <= 2 * DAY_MS) return 40;
  if (remaining <= 7 * DAY_MS) return 25;
  return NEUTRAL_URGENCY;
}

/** Scores a task's deadline and importance against `now`. */
export function calculatePriorityBreakdown(
  task: Pick<TaskRecord, 'deadline' | 'importance'>,
  now: Date,
): PriorityBreakdown {
  const urgency = urgencyScore(task.deadline, now);
  const importance = IMPORTANCE_SCORES[task.importance ?? DEFAULT_IMPORTANCE];
  return { score: urgency + importance, urgencyScore: urgency, importanceScore: importance };
}

function compareText(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/**
 * Orders tasks by priority: higher score, then earlier deadline (a deadline
 * precedes none), shorter duration, older creation, smaller id (ADR-0003).
 */
export function compareTasksByPriority(a: TaskRecord, b: TaskRecord, now: Date): number {
  const byScore =
    calculatePriorityBreakdown(b, now).score - calculatePriorityBreakdown(a, now).score;
  if (byScore !== 0) return byScore;

  if (a.deadline !== undefined && b.deadline !== undefined) {
    const byDeadline = new Date(a.deadline).getTime() - new Date(b.deadline).getTime();
    if (byDeadline !== 0) return byDeadline;
  } else if (a.deadline !== undefined) {
    return -1;
  } else if (b.deadline !== undefined) {
    return 1;
  }

  const byDuration = a.durationMinutes - b.durationMinutes;
  if (byDuration !== 0) return byDuration;

  // `createdAt` is ISO 8601 UTC, so text order is time order.
  return compareText(a.createdAt, b.createdAt) || compareText(a.id, b.id);
}

/** The unfinished tasks in priority order, each with its priority breakdown. */
export function rankTasks(tasks: readonly TaskRecord[], now: Date): RankedTask[] {
  return tasks
    .filter((task) => !task.isCompleted)
    .sort((a, b) => compareTasksByPriority(a, b, now))
    .map((task) => ({ task, priority: calculatePriorityBreakdown(task, now) }));
}
