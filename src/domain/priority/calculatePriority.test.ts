import { describe, expect, it } from 'vitest';
import type { TaskRecord } from '../models/task';
import { calculatePriorityBreakdown, compareTasksByPriority, rankTasks } from './calculatePriority';

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const now = new Date('2026-12-03T09:00:00.000Z');

/** A deadline `offsetMs` away from `now`, as the ISO datetime a task stores. */
function deadlineIn(offsetMs: number): string {
  return new Date(now.getTime() + offsetMs).toISOString();
}

function task(overrides: Partial<TaskRecord> = {}): TaskRecord {
  return {
    id: 'a',
    title: 'Task',
    durationMinutes: 30,
    isCompleted: false,
    createdAt: '2026-12-01T08:00:00.000Z',
    updatedAt: '2026-12-01T08:00:00.000Z',
    ...overrides,
  };
}

describe('calculatePriorityBreakdown: urgency thresholds', () => {
  it.each([
    ['just overdue (1 ms)', -1, 60],
    ['long overdue', -30 * DAY, 60],
    ['exactly now (0 h)', 0, 50],
    ['just inside 24 h', 24 * HOUR - 1, 50],
    ['exactly 24 h', 24 * HOUR, 50],
    ['just past 24 h', 24 * HOUR + 1, 40],
    ['exactly 48 h', 48 * HOUR, 40],
    ['just past 48 h', 48 * HOUR + 1, 25],
    ['exactly 7 days', 7 * DAY, 25],
    ['just past 7 days', 7 * DAY + 1, 10],
    ['far in the future', 90 * DAY, 10],
  ])('scores %s', (_label, offset, urgencyScore) => {
    const breakdown = calculatePriorityBreakdown({ deadline: deadlineIn(offset) }, now);

    expect(breakdown.urgencyScore).toBe(urgencyScore);
  });

  it('gives a task without a deadline the neutral urgency of a distant one', () => {
    expect(calculatePriorityBreakdown({}, now).urgencyScore).toBe(10);
  });
});

describe('calculatePriorityBreakdown: importance', () => {
  it.each([
    ['HIGH', 40],
    ['MEDIUM', 25],
    ['LOW', 10],
  ] as const)('scores %s as %i', (importance, importanceScore) => {
    expect(calculatePriorityBreakdown({ importance }, now).importanceScore).toBe(importanceScore);
  });

  it('ranks a task without importance as Medium', () => {
    expect(calculatePriorityBreakdown({}, now).importanceScore).toBe(25);
  });
});

describe('calculatePriorityBreakdown: score', () => {
  it('adds urgency and importance', () => {
    const breakdown = calculatePriorityBreakdown(
      { deadline: deadlineIn(-1), importance: 'HIGH' },
      now,
    );

    expect(breakdown).toEqual({ score: 100, urgencyScore: 60, importanceScore: 40 });
  });

  it('spans 20 for the least pressing task to 100 for the most', () => {
    expect(calculatePriorityBreakdown({ importance: 'LOW' }, now).score).toBe(20);
    expect(calculatePriorityBreakdown({}, now).score).toBe(35);
  });
});

describe('compareTasksByPriority: tie-breaker tiers', () => {
  const sorted = (tasks: TaskRecord[]) =>
    [...tasks].sort((a, b) => compareTasksByPriority(a, b, now)).map((t) => t.id);

  it('1: higher score first', () => {
    const high = task({ id: 'high', importance: 'HIGH' });
    const low = task({ id: 'low', importance: 'LOW' });

    expect(sorted([low, high])).toEqual(['high', 'low']);
  });

  it('2: on equal score, the earlier deadline first', () => {
    // Both fall in the 25-point urgency band and share importance.
    const sooner = task({ id: 'sooner', deadline: deadlineIn(3 * DAY) });
    const later = task({ id: 'later', deadline: deadlineIn(5 * DAY) });

    expect(sorted([later, sooner])).toEqual(['sooner', 'later']);
  });

  it('2: on equal score, a task with a deadline precedes one without', () => {
    // Distant deadline (10) with Medium equals no deadline (10) with Medium.
    const withDeadline = task({ id: 'with', deadline: deadlineIn(30 * DAY) });
    const without = task({ id: 'without' });

    expect(sorted([without, withDeadline])).toEqual(['with', 'without']);
  });

  it('3: on equal score and deadline, the shorter duration first', () => {
    const short = task({ id: 'short', durationMinutes: 15 });
    const long = task({ id: 'long', durationMinutes: 90 });

    expect(sorted([long, short])).toEqual(['short', 'long']);
  });

  it('4: on equal score, deadline and duration, the older task first', () => {
    const older = task({ id: 'older', createdAt: '2026-11-01T08:00:00.000Z' });
    const newer = task({ id: 'newer', createdAt: '2026-12-02T08:00:00.000Z' });

    expect(sorted([newer, older])).toEqual(['older', 'newer']);
  });

  it('5: finally the lexicographically smaller id first', () => {
    const a = task({ id: 'a' });
    const b = task({ id: 'b' });

    expect(sorted([b, a])).toEqual(['a', 'b']);
  });

  it('returns 0 only for the same task', () => {
    expect(compareTasksByPriority(task(), task(), now)).toBe(0);
  });
});

describe('rankTasks', () => {
  it('lists unfinished tasks in priority order with their scores', () => {
    const urgent = task({ id: 'urgent', deadline: deadlineIn(-DAY), importance: 'HIGH' });
    const relaxed = task({ id: 'relaxed', importance: 'LOW' });
    const middle = task({ id: 'middle' });

    const ranked = rankTasks([relaxed, middle, urgent], now);

    expect(ranked.map((entry) => [entry.task.id, entry.priority.score])).toEqual([
      ['urgent', 100],
      ['middle', 35],
      ['relaxed', 20],
    ]);
  });

  it('leaves out completed tasks', () => {
    const done = task({ id: 'done', isCompleted: true });
    const open = task({ id: 'open' });

    expect(rankTasks([done, open], now).map((entry) => entry.task.id)).toEqual(['open']);
  });

  it('raises the rank of a task whose deadline has come closer', () => {
    const closing = task({ id: 'closing', deadline: '2026-12-10T12:00:00.000Z' });
    const steady = task({ id: 'steady', importance: 'HIGH' });
    const ids = (at: Date) => rankTasks([closing, steady], at).map((entry) => entry.task.id);

    expect(ids(new Date('2026-12-01T09:00:00.000Z'))).toEqual(['steady', 'closing']);
    expect(ids(new Date('2026-12-10T09:00:00.000Z'))).toEqual(['closing', 'steady']);
  });

  it('does not change the input', () => {
    const tasks = [task({ id: 'b' }), task({ id: 'a' })];

    rankTasks(tasks, now);

    expect(tasks.map((t) => t.id)).toEqual(['b', 'a']);
  });
});
