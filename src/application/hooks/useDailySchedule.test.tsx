import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import type { AvailabilityWindowRecord } from '@/domain/models/availabilityWindow';
import type { DailyScheduleRecord } from '@/domain/models/dailySchedule';
import { findScheduleViolations } from '@/domain/scheduling/findScheduleViolations';
import type { TaskRecord } from '@/domain/models/task';
import { InMemoryAvailabilityWindowRepository } from '@/repositories/memory/InMemoryAvailabilityWindowRepository';
import { InMemoryDailyScheduleRepository } from '@/repositories/memory/InMemoryDailyScheduleRepository';
import { InMemoryTaskRepository } from '@/repositories/memory/InMemoryTaskRepository';
import { AvailabilityProvider } from '../context/AvailabilityProvider';
import { DailyScheduleProvider } from '../context/DailyScheduleProvider';
import { TasksProvider } from '../context/TasksProvider';
import { useAvailabilityWindows } from './useAvailabilityWindows';
import { useDailySchedule } from './useDailySchedule';
import { useTasks } from './useTasks';

// 09:00 local time on 3 December 2026, so "today" is 2026-12-03 in every time zone.
const fixedClock = () => new Date(2026, 11, 3, 9, 0);

function task(
  id: string,
  durationMinutes: number,
  overrides: Partial<TaskRecord> = {},
): TaskRecord {
  return {
    id,
    title: `Task ${id}`,
    durationMinutes,
    isCompleted: false,
    createdAt: '2026-12-01T08:00:00.000Z',
    updatedAt: '2026-12-01T08:00:00.000Z',
    ...overrides,
  };
}

function window(id: string, date: string, startTime: string, endTime: string) {
  return { id, date, startTime, endTime } satisfies AvailabilityWindowRecord;
}

const morning = window('morning', '2026-12-03', '09:00', '12:00');

interface Repositories {
  tasks?: InMemoryTaskRepository;
  windows?: InMemoryAvailabilityWindowRepository;
  schedules?: InMemoryDailyScheduleRepository;
  /** Defaults to `fixedClock`. */
  clock?: () => Date;
}

function renderUseDailySchedule(repositories: Repositories) {
  const clock = repositories.clock ?? fixedClock;
  const taskRepository = repositories.tasks ?? new InMemoryTaskRepository();
  const windowRepository = repositories.windows ?? new InMemoryAvailabilityWindowRepository();
  const scheduleRepository = repositories.schedules ?? new InMemoryDailyScheduleRepository();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <TasksProvider taskRepository={taskRepository} clock={clock}>
      <AvailabilityProvider windowRepository={windowRepository} clock={clock}>
        <DailyScheduleProvider scheduleRepository={scheduleRepository} clock={clock}>
          {children}
        </DailyScheduleProvider>
      </AvailabilityProvider>
    </TasksProvider>
  );
  return renderHook(
    () => ({
      schedule: useDailySchedule(),
      tasks: useTasks(),
      availability: useAvailabilityWindows(),
    }),
    { wrapper },
  );
}

/** Waits until tasks, windows and the schedule of the selected date are all read. */
async function renderReady(repositories: Repositories) {
  const rendered = renderUseDailySchedule(repositories);
  await waitFor(() => {
    expect(rendered.result.current.tasks.isLoading).toBe(false);
    expect(rendered.result.current.availability.isLoading).toBe(false);
    expect(rendered.result.current.schedule.isLoading).toBe(false);
  });
  return rendered;
}

type Rendered = Awaited<ReturnType<typeof renderReady>>['result']['current'];

/** The schedule on screen keeps the invariants (FR-DP-05); checked after every generation. */
function expectInvariants({ schedule, tasks, availability }: Rendered) {
  const shown: DailyScheduleRecord = {
    date: availability.selectedDate,
    generatedAt: '',
    scheduledTasks: schedule.scheduledItems.map((item) => ({
      taskId: item.task.id,
      startTime: item.startTime,
      endTime: item.endTime,
    })),
  };
  expect(findScheduleViolations(shown, tasks.tasks, availability.windows)).toEqual([]);
}

/** Generates and checks the invariants of what was produced. */
async function generateChecked(result: { current: Rendered }) {
  let outcome: Awaited<ReturnType<Rendered['schedule']['generate']>> | undefined;
  await act(async () => {
    outcome = await result.current.schedule.generate();
  });
  expectInvariants(result.current);
  return outcome;
}

/** `id start-end` for each scheduled item, to read the schedule at a glance. */
function describeScheduled(schedule: ReturnType<typeof useDailySchedule>) {
  return schedule.scheduledItems.map((item) => `${item.task.id} ${item.startTime}-${item.endTime}`);
}

function describeUnscheduled(schedule: ReturnType<typeof useDailySchedule>) {
  return schedule.unscheduledItems.map((item) => `${item.task.id}: ${item.reason}`);
}

describe('useDailySchedule: before a schedule exists', () => {
  it('has no schedule for a date that was never generated', async () => {
    const { result } = await renderReady({
      tasks: new InMemoryTaskRepository({ tasks: [task('a', 30)] }),
      windows: new InMemoryAvailabilityWindowRepository({ windows: [morning] }),
    });

    expect(result.current.schedule.isReady).toBe(true);
    expect(result.current.schedule.hasSchedule).toBe(false);
    expect(result.current.schedule.scheduledItems).toEqual([]);
    expect(result.current.schedule.unscheduledItems).toEqual([]);
    expect(result.current.schedule.error).toBeNull();
  });
});

describe('useDailySchedule: generating', () => {
  it("places the tasks in the selected date's windows and stores the schedule", async () => {
    const schedules = new InMemoryDailyScheduleRepository();
    const { result } = await renderReady({
      tasks: new InMemoryTaskRepository({
        tasks: [task('low', 30, { importance: 'LOW' }), task('high', 60, { importance: 'HIGH' })],
      }),
      windows: new InMemoryAvailabilityWindowRepository({ windows: [morning] }),
      schedules,
    });

    const outcome = await generateChecked(result);

    expect(outcome).toEqual({ status: 'generated' });
    expect(result.current.schedule.hasSchedule).toBe(true);
    expect(describeScheduled(result.current.schedule)).toEqual([
      'high 09:00-10:00',
      'low 10:00-10:30',
    ]);
    expect(result.current.schedule.scheduledItems[0].task.title).toBe('Task high');
    expect(await schedules.getByDate('2026-12-03')).toEqual({
      date: '2026-12-03',
      generatedAt: fixedClock().toISOString(),
      scheduledTasks: [
        { taskId: 'high', startTime: '09:00', endTime: '10:00' },
        { taskId: 'low', startTime: '10:00', endTime: '10:30' },
      ],
    });
  });

  it('lists the tasks that did not fit as unscheduled, with the reason', async () => {
    const { result } = await renderReady({
      tasks: new InMemoryTaskRepository({
        tasks: [task('fits', 60, { importance: 'HIGH' }), task('too-long', 180)],
      }),
      windows: new InMemoryAvailabilityWindowRepository({ windows: [morning] }),
    });

    await generateChecked(result);

    expect(describeScheduled(result.current.schedule)).toEqual(['fits 09:00-10:00']);
    expect(describeUnscheduled(result.current.schedule)).toEqual([
      'too-long: EXCEEDS_REMAINING_CAPACITY',
    ]);
  });

  it('gives the reason that the date has no windows', async () => {
    const { result } = await renderReady({
      tasks: new InMemoryTaskRepository({ tasks: [task('a', 30)] }),
    });

    await generateChecked(result);

    expect(result.current.schedule.hasSchedule).toBe(true);
    expect(result.current.schedule.scheduledItems).toEqual([]);
    expect(describeUnscheduled(result.current.schedule)).toEqual(['a: NO_WINDOWS_AVAILABLE']);
  });

  it('is refused until tasks and windows are loaded', async () => {
    const { result } = await renderReady({
      tasks: new InMemoryTaskRepository({ tasks: [task('a', 30)], failReads: true }),
      windows: new InMemoryAvailabilityWindowRepository({ windows: [morning] }),
    });

    const outcome = await generateChecked(result);

    expect(outcome).toEqual({ status: 'failed' });
    expect(result.current.schedule.hasSchedule).toBe(false);
  });
});

describe('useDailySchedule: regenerating', () => {
  it("replaces the date's previous schedule completely", async () => {
    const schedules = new InMemoryDailyScheduleRepository();
    const { result } = await renderReady({
      tasks: new InMemoryTaskRepository({ tasks: [task('old', 60)] }),
      windows: new InMemoryAvailabilityWindowRepository({ windows: [morning] }),
      schedules,
    });
    await generateChecked(result);
    expect(describeScheduled(result.current.schedule)).toEqual(['old 09:00-10:00']);

    await act(async () => {
      await result.current.tasks.createTask({
        title: 'urgent',
        description: '',
        durationMinutes: '45',
        deadline: '',
        importance: 'HIGH',
      });
    });
    await generateChecked(result);

    expect(describeScheduled(result.current.schedule)).toEqual([
      expect.stringMatching(/^[0-9a-f-]{36} 09:00-09:45$/),
      'old 09:45-10:45',
    ]);
    const stored = await schedules.getByDate('2026-12-03');
    expect(stored?.scheduledTasks).toHaveLength(2);
  });

  it('drops a completed task and gives its time to the next one', async () => {
    const { result } = await renderReady({
      tasks: new InMemoryTaskRepository({
        tasks: [
          task('first', 60, { importance: 'HIGH' }),
          task('second', 60, { importance: 'LOW' }),
        ],
      }),
      windows: new InMemoryAvailabilityWindowRepository({ windows: [morning] }),
    });
    await generateChecked(result);
    await act(async () => {
      await result.current.tasks.completeTask('first');
    });

    await generateChecked(result);

    expect(describeScheduled(result.current.schedule)).toEqual(['second 09:00-10:00']);
  });
});

describe('useDailySchedule: completing from the schedule', () => {
  it('keeps a completed task in the schedule, marked completed, until it is marked unfinished', async () => {
    const { result } = await renderReady({
      tasks: new InMemoryTaskRepository({
        tasks: [
          task('first', 60, { importance: 'HIGH' }),
          task('second', 30, { importance: 'LOW' }),
        ],
      }),
      windows: new InMemoryAvailabilityWindowRepository({ windows: [morning] }),
    });
    await generateChecked(result);
    const completedStates = () =>
      result.current.schedule.scheduledItems.map((item) => item.task.isCompleted);
    expect(completedStates()).toEqual([false, false]);

    await act(async () => {
      await result.current.tasks.completeTask('first');
    });
    expect(describeScheduled(result.current.schedule)).toEqual([
      'first 09:00-10:00',
      'second 10:00-10:30',
    ]);
    expect(completedStates()).toEqual([true, false]);
    // A completed task in the schedule is neither unscheduled nor a candidate.
    expect(result.current.schedule.unscheduledItems).toEqual([]);

    await act(async () => {
      await result.current.tasks.markTaskUnfinished('first');
    });
    expect(completedStates()).toEqual([false, false]);
  });
});

describe('useDailySchedule: persistence', () => {
  it('shows the stored schedule again after a reload', async () => {
    const schedules = new InMemoryDailyScheduleRepository();
    const repositories = {
      tasks: new InMemoryTaskRepository({ tasks: [task('a', 60), task('big', 300)] }),
      windows: new InMemoryAvailabilityWindowRepository({ windows: [morning] }),
      schedules,
    };
    const first = await renderReady(repositories);
    await generateChecked(first.result);
    first.unmount();

    const { result } = await renderReady(repositories);

    expect(result.current.schedule.hasSchedule).toBe(true);
    expect(describeScheduled(result.current.schedule)).toEqual(['a 09:00-10:00']);
    expect(describeUnscheduled(result.current.schedule)).toEqual([
      'big: EXCEEDS_REMAINING_CAPACITY',
    ]);
  });

  it('keeps the last saved schedule and reports an error when saving fails', async () => {
    const schedules = new InMemoryDailyScheduleRepository();
    const { result } = await renderReady({
      tasks: new InMemoryTaskRepository({ tasks: [task('a', 60)] }),
      windows: new InMemoryAvailabilityWindowRepository({ windows: [morning] }),
      schedules,
    });
    await generateChecked(result);
    const savedBefore = await schedules.getByDate('2026-12-03');
    await act(async () => {
      await result.current.tasks.createTask({
        title: 'new',
        description: '',
        durationMinutes: '30',
        deadline: '',
        importance: 'HIGH',
      });
    });

    schedules.failWrites = true;
    const outcome = await generateChecked(result);

    expect(outcome).toEqual({ status: 'failed' });
    expect(result.current.schedule.error?.message).toMatch(/could not be saved/);
    expect(describeScheduled(result.current.schedule)).toEqual(['a 09:00-10:00']);
    expect(await schedules.getByDate('2026-12-03')).toEqual(savedBefore);

    act(() => result.current.schedule.dismissError());
    expect(result.current.schedule.error).toBeNull();
  });

  it('reports an error and refuses to generate when the stored schedule cannot be read', async () => {
    const { result } = await renderReady({
      tasks: new InMemoryTaskRepository({ tasks: [task('a', 60)] }),
      windows: new InMemoryAvailabilityWindowRepository({ windows: [morning] }),
      schedules: new InMemoryDailyScheduleRepository({ failReads: true }),
    });

    expect(result.current.schedule.isReady).toBe(false);
    expect(result.current.schedule.error?.message).toMatch(/could not be loaded/);

    let outcome: Awaited<ReturnType<typeof result.current.schedule.generate>> | undefined;
    await act(async () => {
      outcome = await result.current.schedule.generate();
    });
    expect(outcome).toEqual({ status: 'failed' });
  });
});

describe('useDailySchedule: when the tasks could not be read', () => {
  it('shows no scheduled tasks rather than a schedule that looks empty', async () => {
    const stored: DailyScheduleRecord = {
      date: '2026-12-03',
      generatedAt: '2026-12-03T08:00:00.000Z',
      scheduledTasks: [{ taskId: 'a', startTime: '09:00', endTime: '10:00' }],
    };
    const { result } = await renderReady({
      tasks: new InMemoryTaskRepository({ tasks: [task('a', 60)], failReads: true }),
      windows: new InMemoryAvailabilityWindowRepository({ windows: [morning] }),
      schedules: new InMemoryDailyScheduleRepository({ schedules: [stored] }),
    });

    expect(result.current.tasks.isReady).toBe(false);
    expect(result.current.schedule.hasSchedule).toBe(true);
    expect(result.current.schedule.scheduledItems).toEqual([]);
    expect(result.current.schedule.unscheduledItems).toEqual([]);
  });
});

describe('useDailySchedule: the selected date', () => {
  it("shows each date's own schedule", async () => {
    const stored: DailyScheduleRecord = {
      date: '2026-12-04',
      generatedAt: '2026-12-03T08:00:00.000Z',
      scheduledTasks: [{ taskId: 'a', startTime: '14:00', endTime: '15:00' }],
    };
    const { result } = await renderReady({
      tasks: new InMemoryTaskRepository({ tasks: [task('a', 60)] }),
      windows: new InMemoryAvailabilityWindowRepository({
        windows: [morning, window('afternoon', '2026-12-04', '14:00', '17:00')],
      }),
      schedules: new InMemoryDailyScheduleRepository({ schedules: [stored] }),
    });
    expect(result.current.schedule.hasSchedule).toBe(false);

    act(() => result.current.availability.selectDate('2026-12-04'));
    await waitFor(() => expect(result.current.schedule.hasSchedule).toBe(true));

    expect(describeScheduled(result.current.schedule)).toEqual(['a 14:00-15:00']);

    act(() => result.current.availability.selectDate('2026-12-03'));
    await waitFor(() => expect(result.current.schedule.hasSchedule).toBe(false));
  });
});

/** Selects the date and waits until its windows and schedule are read. */
async function selectDateReady(result: { current: Rendered }, date: string) {
  act(() => result.current.availability.selectDate(date));
  await waitFor(() => {
    expect(result.current.availability.selectedDate).toBe(date);
    expect(result.current.availability.isLoading).toBe(false);
    expect(result.current.schedule.isLoading).toBe(false);
  });
}

function storedSchedule(date: string, ...taskIds: string[]): DailyScheduleRecord {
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

const tomorrowAfternoon = window('afternoon', '2026-12-04', '14:00', '17:00');

describe('useDailySchedule: reserved tasks', () => {
  it("neither places nor lists as unscheduled a task in tomorrow's schedule when generating today", async () => {
    const { result } = await renderReady({
      tasks: new InMemoryTaskRepository({ tasks: [task('planned', 60), task('free', 60)] }),
      windows: new InMemoryAvailabilityWindowRepository({ windows: [morning] }),
      schedules: new InMemoryDailyScheduleRepository({
        schedules: [storedSchedule('2026-12-04', 'planned')],
      }),
    });

    await generateChecked(result);

    expect(describeScheduled(result.current.schedule)).toEqual(['free 09:00-10:00']);
    expect(describeUnscheduled(result.current.schedule)).toEqual([]);
  });

  it("places an unfinished task from yesterday's schedule today", async () => {
    const { result } = await renderReady({
      tasks: new InMemoryTaskRepository({ tasks: [task('left-over', 60)] }),
      windows: new InMemoryAvailabilityWindowRepository({ windows: [morning] }),
      schedules: new InMemoryDailyScheduleRepository({
        schedules: [storedSchedule('2026-12-02', 'left-over')],
      }),
    });

    await generateChecked(result);

    expect(describeScheduled(result.current.schedule)).toEqual(['left-over 09:00-10:00']);
  });

  it("regenerating a date places that date's own scheduled tasks again", async () => {
    const { result } = await renderReady({
      tasks: new InMemoryTaskRepository({ tasks: [task('mine', 60)] }),
      windows: new InMemoryAvailabilityWindowRepository({ windows: [morning] }),
      schedules: new InMemoryDailyScheduleRepository({
        schedules: [storedSchedule('2026-12-03', 'mine')],
      }),
    });

    await generateChecked(result);

    expect(describeScheduled(result.current.schedule)).toEqual(['mine 09:00-10:00']);
  });

  it('does not list a task reserved by another date as unscheduled for the viewed date', async () => {
    const { result } = await renderReady({
      tasks: new InMemoryTaskRepository({ tasks: [task('today-task', 60), task('big', 300)] }),
      windows: new InMemoryAvailabilityWindowRepository({ windows: [morning] }),
      schedules: new InMemoryDailyScheduleRepository({
        schedules: [storedSchedule('2026-12-03', 'today-task'), storedSchedule('2026-12-04')],
      }),
    });

    await selectDateReady(result, '2026-12-04');

    expect(result.current.schedule.hasSchedule).toBe(true);
    expect(describeUnscheduled(result.current.schedule)).toEqual(['big: NO_WINDOWS_AVAILABLE']);
  });

  it('reserves the tasks of a schedule generated earlier in the session for other dates', async () => {
    const { result } = await renderReady({
      tasks: new InMemoryTaskRepository({ tasks: [task('a', 60), task('b', 60)] }),
      windows: new InMemoryAvailabilityWindowRepository({
        windows: [window('short', '2026-12-03', '09:00', '10:00'), tomorrowAfternoon],
      }),
    });
    await selectDateReady(result, '2026-12-04');
    await generateChecked(result);
    expect(describeScheduled(result.current.schedule)).toHaveLength(2);

    await selectDateReady(result, '2026-12-03');
    await generateChecked(result);

    expect(describeScheduled(result.current.schedule)).toEqual([]);
    expect(describeUnscheduled(result.current.schedule)).toEqual([]);
  });

  it('reports an error and refuses to generate when the reserving schedules cannot be read', async () => {
    const schedules = new InMemoryDailyScheduleRepository({
      schedules: [storedSchedule('2026-12-04', 'planned')],
      failReadsFromDate: true,
    });
    const { result } = await renderReady({
      tasks: new InMemoryTaskRepository({ tasks: [task('planned', 60)] }),
      windows: new InMemoryAvailabilityWindowRepository({ windows: [morning] }),
      schedules,
    });

    expect(result.current.schedule.isReady).toBe(false);
    expect(result.current.schedule.error?.message).toMatch(/could not be loaded/);
    expect(result.current.schedule.unscheduledItems).toEqual([]);

    const outcome = await generateChecked(result);
    expect(outcome).toEqual({ status: 'failed' });
    expect(await schedules.getByDate('2026-12-03')).toBeUndefined();
  });
});

describe('useDailySchedule: planning today', () => {
  // 14:02 local time on 3 December 2026.
  const afternoonClock = () => new Date(2026, 11, 3, 14, 2);
  const tasks = () =>
    new InMemoryTaskRepository({
      tasks: [
        task('first', 60, { importance: 'HIGH' }),
        task('second', 30, { importance: 'MEDIUM' }),
        task('third', 30, { importance: 'LOW' }),
      ],
    });
  const windows = () =>
    new InMemoryAvailabilityWindowRepository({
      windows: [
        window('morning', '2026-12-03', '09:00', '12:00'),
        window('today', '2026-12-03', '13:00', '17:00'),
        window('tomorrow', '2026-12-04', '13:00', '17:00'),
      ],
    });

  it("starts today's schedule from now and shows the next task", async () => {
    const { result } = await renderReady({
      tasks: tasks(),
      windows: windows(),
      clock: afternoonClock,
    });
    expect(result.current.schedule.isToday).toBe(true);
    expect(result.current.schedule.nextTask).toBeNull();

    await generateChecked(result);

    expect(describeScheduled(result.current.schedule)).toEqual([
      'first 14:05-15:05',
      'second 15:05-15:35',
      'third 15:35-16:05',
    ]);
    const next = result.current.schedule.nextTask;
    expect(next && `${next.task.id} ${next.startTime}`).toBe('first 14:05');
  });

  it('does not clip the schedule of another date and shows no next task for it', async () => {
    const { result } = await renderReady({
      tasks: tasks(),
      windows: windows(),
      clock: afternoonClock,
    });
    act(() => result.current.availability.selectDate('2026-12-04'));
    await waitFor(() => expect(result.current.schedule.isLoading).toBe(false));

    await generateChecked(result);

    expect(result.current.schedule.isToday).toBe(false);
    expect(describeScheduled(result.current.schedule)).toEqual([
      'first 13:00-14:00',
      'second 14:00-14:30',
      'third 14:30-15:00',
    ]);
    expect(result.current.schedule.nextTask).toBeNull();
  });

  it('moves the next task on when it is completed, until none is left', async () => {
    const { result } = await renderReady({
      tasks: tasks(),
      windows: windows(),
      clock: afternoonClock,
    });
    await generateChecked(result);
    const nextId = () => result.current.schedule.nextTask?.task.id ?? null;

    await act(async () => {
      await result.current.tasks.completeTask('first');
    });
    expect(nextId()).toBe('second');

    await act(async () => {
      await result.current.tasks.completeTask('second');
      await result.current.tasks.completeTask('third');
    });
    expect(nextId()).toBeNull();

    await act(async () => {
      await result.current.tasks.markTaskUnfinished('first');
    });
    expect(nextId()).toBe('first');
  });
});

describe('useDailySchedule: keeping plans consistent with tasks and windows', () => {
  const afternoon = window('afternoon', '2026-12-03', '14:00', '17:00');

  function storedSchedule(
    date: string,
    ...blocks: [taskId: string, startTime: string, endTime: string][]
  ): DailyScheduleRecord {
    return {
      date,
      generatedAt: '2026-12-02T18:00:00.000Z',
      scheduledTasks: blocks.map(([taskId, startTime, endTime]) => ({
        taskId,
        startTime,
        endTime,
      })),
    };
  }

  /** Repositories sharing one store, so task and window changes update schedules atomically. */
  function linkedRepositories(
    tasks: TaskRecord[],
    windows: AvailabilityWindowRecord[],
    stored: DailyScheduleRecord[],
  ) {
    const schedules = new InMemoryDailyScheduleRepository({ schedules: stored });
    return {
      tasks: new InMemoryTaskRepository({ tasks, scheduleRepository: schedules }),
      windows: new InMemoryAvailabilityWindowRepository({ windows, scheduleRepository: schedules }),
      schedules,
    };
  }

  const today = storedSchedule('2026-12-03', ['a', '09:00', '10:00'], ['b', '14:00', '14:30']);
  const tomorrow = storedSchedule('2026-12-04', ['a', '09:00', '10:00']);

  it('removes a deleted task from the shown schedule and from every stored schedule', async () => {
    const repositories = linkedRepositories(
      [task('a', 60), task('b', 30)],
      [morning, afternoon],
      [today, tomorrow],
    );
    const { result } = await renderReady(repositories);
    expect(describeScheduled(result.current.schedule)).toEqual(['a 09:00-10:00', 'b 14:00-14:30']);

    let outcome: Awaited<ReturnType<Rendered['tasks']['deleteTask']>> | undefined;
    await act(async () => {
      outcome = await result.current.tasks.deleteTask('a');
    });

    expect(outcome).toEqual({ status: 'deleted' });
    expect(describeScheduled(result.current.schedule)).toEqual(['b 14:00-14:30']);
    expectInvariants(result.current);
    expect(await repositories.schedules.getByDate('2026-12-03')).toEqual(
      storedSchedule('2026-12-03', ['b', '14:00', '14:30']),
    );
    expect(await repositories.schedules.getByDate('2026-12-04')).toEqual(
      storedSchedule('2026-12-04'),
    );
  });

  it('removes both tasks from the stored schedules when two deletes run at once', async () => {
    const repositories = linkedRepositories(
      [task('a', 60), task('b', 30)],
      [morning, afternoon],
      [today],
    );
    const { result } = await renderReady(repositories);

    await act(async () => {
      await Promise.all([
        result.current.tasks.deleteTask('a'),
        result.current.tasks.deleteTask('b'),
      ]);
    });

    expect(result.current.schedule.scheduledItems).toEqual([]);
    expect(await repositories.schedules.getByDate('2026-12-03')).toEqual(
      storedSchedule('2026-12-03'),
    );
  });

  it("frees a task reserved by another date's schedule once a duration change takes it out", async () => {
    const repositories = linkedRepositories([task('a', 60)], [morning], [tomorrow]);
    const { result } = await renderReady(repositories);
    await generateChecked(result);
    // Tomorrow's schedule reserves the task (docs/implementation.md §2.3).
    expect(result.current.schedule.scheduledItems).toEqual([]);

    await act(async () => {
      await result.current.tasks.updateTask('a', {
        title: 'Task a',
        description: '',
        durationMinutes: '30',
        deadline: '',
        importance: '',
      });
    });
    expect(describeUnscheduled(result.current.schedule)).toEqual(['a: EXCEEDS_REMAINING_CAPACITY']);
    await generateChecked(result);

    expect(describeScheduled(result.current.schedule)).toEqual(['a 09:00-09:30']);
    expect(await repositories.schedules.getByDate('2026-12-04')).toEqual(
      storedSchedule('2026-12-04'),
    );
  });

  it('keeps the task and its schedules and shows an error when the delete fails', async () => {
    const repositories = linkedRepositories([task('a', 60)], [morning], [today, tomorrow]);
    const { result } = await renderReady(repositories);

    repositories.tasks.failWrites = true;
    let outcome: Awaited<ReturnType<Rendered['tasks']['deleteTask']>> | undefined;
    await act(async () => {
      outcome = await result.current.tasks.deleteTask('a');
    });

    expect(outcome).toEqual({ status: 'failed' });
    expect(result.current.tasks.error?.message).toMatch(/could not be deleted/);
    expect(result.current.tasks.tasks.map((t) => t.id)).toEqual(['a']);
    expect(describeScheduled(result.current.schedule)).toEqual(['a 09:00-10:00']);
    expect(await repositories.tasks.getAll()).toEqual([task('a', 60)]);
    expect(await repositories.schedules.getByDate('2026-12-03')).toEqual(today);
    expect(await repositories.schedules.getByDate('2026-12-04')).toEqual(tomorrow);
  });

  it('refuses the delete and shows an error when the schedules cannot be read', async () => {
    const repositories = linkedRepositories([task('a', 60)], [morning], [today]);
    const { result } = await renderReady(repositories);

    repositories.schedules.failReads = true;
    let outcome: Awaited<ReturnType<Rendered['tasks']['deleteTask']>> | undefined;
    await act(async () => {
      outcome = await result.current.tasks.deleteTask('a');
    });

    expect(outcome).toEqual({ status: 'failed' });
    expect(result.current.tasks.error?.message).toMatch(/could not be deleted/);
    expect(await repositories.tasks.getAll()).toEqual([task('a', 60)]);
  });

  it('makes a task whose duration changed unscheduled for its date', async () => {
    const repositories = linkedRepositories(
      [task('a', 60), task('b', 30)],
      [morning, afternoon],
      [today],
    );
    const { result } = await renderReady(repositories);

    await act(async () => {
      await result.current.tasks.updateTask('a', {
        title: 'Task a',
        description: '',
        durationMinutes: '90',
        deadline: '',
        importance: '',
      });
    });

    expect(describeScheduled(result.current.schedule)).toEqual(['b 14:00-14:30']);
    expect(describeUnscheduled(result.current.schedule)).toEqual(['a: EXCEEDS_REMAINING_CAPACITY']);
    expectInvariants(result.current);
    expect(await repositories.schedules.getByDate('2026-12-03')).toEqual(
      storedSchedule('2026-12-03', ['b', '14:00', '14:30']),
    );
  });

  it('keeps the task and its schedule when saving a duration change fails', async () => {
    const repositories = linkedRepositories([task('a', 60)], [morning], [today]);
    const { result } = await renderReady(repositories);

    repositories.tasks.failWrites = true;
    await act(async () => {
      await result.current.tasks.updateTask('a', {
        title: 'Task a',
        description: '',
        durationMinutes: '90',
        deadline: '',
        importance: '',
      });
    });

    expect(result.current.tasks.error?.message).toMatch(/could not be saved/);
    expect(result.current.tasks.tasks[0].durationMinutes).toBe(60);
    expect(describeScheduled(result.current.schedule)).toEqual(['a 09:00-10:00']);
    expect(await repositories.schedules.getByDate('2026-12-03')).toEqual(today);
  });

  it('leaves the schedule as it is after title, description, deadline, importance and completion edits', async () => {
    const repositories = linkedRepositories([task('a', 60)], [morning], [today]);
    const { result } = await renderReady(repositories);

    await act(async () => {
      await result.current.tasks.updateTask('a', {
        title: 'Renamed',
        description: 'Details',
        durationMinutes: '60',
        deadline: '2026-12-10',
        importance: 'HIGH',
      });
    });
    await act(async () => {
      await result.current.tasks.completeTask('a');
    });
    await act(async () => {
      await result.current.tasks.markTaskUnfinished('a');
    });

    expect(describeScheduled(result.current.schedule)).toEqual(['a 09:00-10:00']);
    expect(result.current.schedule.scheduledItems[0].task.title).toBe('Renamed');
    expect(await repositories.schedules.getByDate('2026-12-03')).toEqual(today);
  });

  it('removes the allocations inside a removed window, which become unscheduled', async () => {
    const repositories = linkedRepositories(
      [task('a', 60), task('b', 30)],
      [morning, afternoon],
      [today],
    );
    const { result } = await renderReady(repositories);

    let outcome: Awaited<ReturnType<Rendered['availability']['removeWindow']>> | undefined;
    await act(async () => {
      outcome = await result.current.availability.removeWindow('morning');
    });

    expect(outcome).toEqual({ status: 'removed' });
    expect(describeScheduled(result.current.schedule)).toEqual(['b 14:00-14:30']);
    expect(describeUnscheduled(result.current.schedule)).toEqual(['a: EXCEEDS_REMAINING_CAPACITY']);
    expectInvariants(result.current);
    expect(await repositories.schedules.getByDate('2026-12-03')).toEqual(
      storedSchedule('2026-12-03', ['b', '14:00', '14:30']),
    );
  });

  it('keeps the window and the schedule and shows an error when removing the window fails', async () => {
    const repositories = linkedRepositories([task('a', 60)], [morning], [today]);
    const { result } = await renderReady(repositories);

    repositories.windows.failWrites = true;
    let outcome: Awaited<ReturnType<Rendered['availability']['removeWindow']>> | undefined;
    await act(async () => {
      outcome = await result.current.availability.removeWindow('morning');
    });

    expect(outcome).toEqual({ status: 'failed' });
    expect(result.current.availability.error?.message).toMatch(/could not be removed/);
    expect(result.current.availability.windows).toEqual([morning]);
    expect(describeScheduled(result.current.schedule)).toEqual(['a 09:00-10:00']);
    expect(await repositories.windows.getByDate('2026-12-03')).toEqual([morning]);
    expect(await repositories.schedules.getByDate('2026-12-03')).toEqual(today);
  });
});
