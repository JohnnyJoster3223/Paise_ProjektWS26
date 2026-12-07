import { describe, expect, it } from 'vitest';
import type { DailyScheduleRecord } from '@/domain/models/dailySchedule';
import type { TaskRecord } from '@/domain/models/task';
import { InMemoryPlanStorage } from '@/repositories/memory/InMemoryPlanStorage';
import { createPlan, type Plan } from '.';

const fixedClock = () => new Date('2026-12-03T09:00:00.000Z');
const STAMP = '2026-12-03T09:00:00.000Z';

function task(id: string, extra: Partial<TaskRecord> = {}): TaskRecord {
  return {
    id,
    title: `Task ${id}`,
    durationMinutes: 60,
    isCompleted: false,
    createdAt: '2026-12-01T08:00:00.000Z',
    updatedAt: '2026-12-01T08:00:00.000Z',
    ...extra,
  };
}

function schedule(date: string, ...taskIds: string[]): DailyScheduleRecord {
  return {
    date,
    generatedAt: '2026-12-01T08:00:00.000Z',
    scheduledTasks: taskIds.map((taskId, index) => ({
      taskId,
      startTime: `${String(9 + index).padStart(2, '0')}:00`,
      endTime: `${String(10 + index).padStart(2, '0')}:00`,
    })),
  };
}

const input = (extra: Record<string, string> = {}) => ({
  title: 'Task a',
  description: '',
  durationMinutes: '60',
  ...extra,
});

/** A loaded Plan over in-memory storage, with a count of the notifications since loading. */
async function loadedPlan(options: ConstructorParameters<typeof InMemoryPlanStorage>[0] = {}) {
  const storage = new InMemoryPlanStorage(options);
  const plan: Plan = createPlan({ storage, clock: fixedClock });
  await new Promise<void>((resolve) => {
    const unsubscribe = plan.subscribe(() => {
      unsubscribe();
      resolve();
    });
  });
  const notifications = { count: 0 };
  plan.subscribe(() => notifications.count++);
  const stored = () =>
    storage.transaction(
      async ({ tasks, schedules }) => ({
        tasks: await tasks.getAll(),
        schedules: await schedules.getAll(),
      }),
      'read',
    );
  const held = () => {
    const { tasks, schedules } = plan.getSnapshot().records;
    return { tasks, schedules };
  };
  return { plan, storage, notifications, stored, held };
}

describe('Plan: creating a task', () => {
  it('stores a valid task stamped by the clock, holds it last, and notifies', async () => {
    const { plan, notifications, stored, held } = await loadedPlan({ tasks: [task('a')] });

    const outcome = await plan.createTask({
      title: '  Write report ',
      description: 'Chapter 2',
      durationMinutes: '45',
    });

    const created = {
      id: expect.any(String),
      title: 'Write report',
      description: 'Chapter 2',
      durationMinutes: 45,
      isCompleted: false,
      createdAt: STAMP,
      updatedAt: STAMP,
    };
    expect(outcome).toEqual({ status: 'saved', task: created });
    expect(held().tasks).toEqual([task('a'), created]);
    expect((await stored()).tasks).toEqual([task('a'), created]);
    expect(notifications.count).toBe(1);
  });

  it('returns one message per invalid field and stores nothing', async () => {
    const { plan, notifications, stored } = await loadedPlan();

    const outcome = await plan.createTask({ title: ' ', description: '', durationMinutes: '0' });

    expect(outcome).toEqual({
      status: 'invalid',
      errors: { title: expect.any(String), durationMinutes: expect.any(String) },
    });
    expect((await stored()).tasks).toEqual([]);
    expect(plan.getSnapshot().records.tasks).toEqual([]);
    expect(notifications.count).toBe(0);
  });
});

describe('Plan: editing a task', () => {
  it('returns one message per invalid field and stores nothing', async () => {
    const { plan, stored } = await loadedPlan({ tasks: [task('a')] });

    const outcome = await plan.updateTask('a', input({ title: '', durationMinutes: 'x' }));

    expect(outcome).toEqual({
      status: 'invalid',
      errors: { title: expect.any(String), durationMinutes: expect.any(String) },
    });
    expect((await stored()).tasks).toEqual([task('a')]);
  });

  it('keeps every schedule when the title, description, deadline or importance change', async () => {
    const schedules = [schedule('2026-12-03', 'a'), schedule('2026-12-04', 'a')];
    const { plan, stored, held } = await loadedPlan({ tasks: [task('a')], schedules });

    const outcome = await plan.updateTask(
      'a',
      input({ title: 'Renamed', description: 'More', deadline: '2026-12-10', importance: 'HIGH' }),
    );

    expect(outcome).toMatchObject({
      status: 'saved',
      task: { title: 'Renamed', updatedAt: STAMP },
    });
    expect(held().schedules).toEqual(schedules);
    expect((await stored()).schedules).toEqual(schedules);
    expect((await stored()).tasks).toEqual([(outcome as { task: TaskRecord }).task]);
  });

  it('takes a task whose duration changed out of every schedule holding it, in storage and memory', async () => {
    const { plan, notifications, stored, held } = await loadedPlan({
      tasks: [task('a'), task('b')],
      schedules: [schedule('2026-12-03', 'a', 'b'), schedule('2026-12-04', 'b')],
    });

    const outcome = await plan.updateTask('a', input({ durationMinutes: '90' }));

    const edited = { ...task('a'), durationMinutes: 90, updatedAt: STAMP };
    const expected = {
      tasks: [edited, task('b')],
      schedules: [
        {
          ...schedule('2026-12-03'),
          scheduledTasks: [{ taskId: 'b', startTime: '10:00', endTime: '11:00' }],
        },
        schedule('2026-12-04', 'b'),
      ],
    };
    expect(outcome).toEqual({ status: 'saved', task: edited });
    expect(held()).toEqual(expected);
    expect(await stored()).toEqual(expected);
    expect(notifications.count).toBe(1);
  });

  it('refuses an unknown task', async () => {
    const { plan } = await loadedPlan();

    expect(await plan.updateTask('missing', input())).toEqual({ status: 'failed' });
  });
});

describe('Plan: deleting a task', () => {
  it('removes the task and takes it out of every schedule, in storage and memory (FR-TM-03)', async () => {
    const { plan, notifications, stored, held } = await loadedPlan({
      tasks: [task('a'), task('b')],
      schedules: [schedule('2026-12-02', 'a'), schedule('2026-12-04', 'b')],
    });

    const outcome = await plan.deleteTask('a');

    const expected = {
      tasks: [task('b')],
      schedules: [schedule('2026-12-02'), schedule('2026-12-04', 'b')],
    };
    expect(outcome).toEqual({ status: 'deleted' });
    expect(held()).toEqual(expected);
    expect(await stored()).toEqual(expected);
    expect(notifications.count).toBe(1);
  });

  it('applies two deletes made at once, losing neither', async () => {
    const { plan, stored, held } = await loadedPlan({
      tasks: [task('a'), task('b'), task('c')],
      schedules: [schedule('2026-12-03', 'a', 'b')],
    });

    await Promise.all([plan.deleteTask('a'), plan.deleteTask('b')]);

    const expected = { tasks: [task('c')], schedules: [schedule('2026-12-03')] };
    expect(held()).toEqual(expected);
    expect(await stored()).toEqual(expected);
  });
});

describe('Plan: completing a task and marking it unfinished', () => {
  it('completes a task and marks it unfinished again, leaving schedules unchanged', async () => {
    const schedules = [schedule('2026-12-03', 'a')];
    const { plan, stored, held } = await loadedPlan({ tasks: [task('a')], schedules });

    const completed = await plan.completeTask('a');
    expect(completed).toEqual({
      status: 'saved',
      task: { ...task('a'), isCompleted: true, updatedAt: STAMP },
    });
    expect(held()).toEqual({
      tasks: [{ ...task('a'), isCompleted: true, updatedAt: STAMP }],
      schedules,
    });

    await plan.markTaskUnfinished('a');
    const reopened = { ...task('a'), updatedAt: STAMP };
    expect(held()).toEqual({ tasks: [reopened], schedules });
    expect(await stored()).toEqual({ tasks: [reopened], schedules });
  });

  it('changes nothing when the task already has the asked-for state', async () => {
    const { plan, notifications, stored } = await loadedPlan({ tasks: [task('a')] });

    const outcome = await plan.markTaskUnfinished('a');

    expect(outcome).toEqual({ status: 'saved', task: task('a') });
    expect((await stored()).tasks).toEqual([task('a')]);
    expect(notifications.count).toBe(0);
  });
});

describe('Plan: a failed write (NFR-04)', () => {
  const cases: [string, (plan: Plan) => Promise<unknown>, RegExp][] = [
    ['create', (plan) => plan.createTask(input({ title: 'New' })), /could not be saved/],
    [
      'edit',
      (plan) => plan.updateTask('a', input({ durationMinutes: '90' })),
      /could not be saved/,
    ],
    ['delete', (plan) => plan.deleteTask('a'), /could not be deleted/],
    ['complete', (plan) => plan.completeTask('a'), /could not be saved/],
  ];

  it.each(cases)(
    '%s leaves tasks and schedules unchanged, sets error and notifies',
    async (_, operation, message) => {
      const before = { tasks: [task('a')], schedules: [schedule('2026-12-03', 'a')] };
      const { plan, storage, notifications, stored, held } = await loadedPlan(before);
      storage.failWrites = true;

      expect(await operation(plan)).toEqual({ status: 'failed' });

      expect(plan.getSnapshot().error?.message).toMatch(message);
      expect(held()).toEqual(before);
      expect(await stored()).toEqual(before);
      expect(notifications.count).toBe(1);
    },
  );

  it('fails an edit whose task was deleted before it ran, setting error and storing nothing', async () => {
    const { plan, stored, held } = await loadedPlan({ tasks: [task('a')] });

    const [, edited] = await Promise.all([
      plan.deleteTask('a'),
      plan.updateTask('a', input({ title: 'Renamed' })),
    ]);

    expect(edited).toEqual({ status: 'failed' });
    expect(plan.getSnapshot().error?.message).toMatch(/could not be saved/);
    expect(held().tasks).toEqual([]);
    expect((await stored()).tasks).toEqual([]);
  });

  it('clears the error on the next confirmed change', async () => {
    const { plan, storage } = await loadedPlan({ tasks: [task('a')] });
    storage.failWrites = true;
    await plan.deleteTask('a');
    storage.failWrites = false;

    await plan.deleteTask('a');

    expect(plan.getSnapshot().error).toBeNull();
  });
});
