import type { AvailabilityWindowRecord } from '@/domain/models/availabilityWindow';
import type { DailyScheduleRecord } from '@/domain/models/dailySchedule';
import { findScheduleCandidates } from '@/domain/scheduling/findScheduleCandidates';
import { generateDailySchedule } from '@/domain/scheduling/generateDailySchedule';
import { toCalendarDate, type CalendarDate } from '@/domain/time/calendarDate';
import { FAILED, MESSAGES, type GenerateOutcome } from './outcomes';
import { isReady, write, type OperationContext } from './unitOfWork';

export interface ScheduleOperations {
  /**
   * Generates the date's schedule from what storage holds when it runs and
   * saves it in place of the date's schedule, in one transaction: it sees
   * every write that committed before it (ADR-0002, Decision 7).
   */
  generate(date: CalendarDate): Promise<GenerateOutcome>;
  generateWeeklySchedule(): Promise<GenerateOutcome>;
}

export function scheduleOperations(context: OperationContext): ScheduleOperations {
  return {
    async generate(date) {
      if (!isReady(context)) return FAILED;
      // Read before the transaction: it may await only its stores' calls.
      const now = context.clock();
      const outcome = await write(
        context,
        MESSAGES.generateFailed,
        async ({ tasks, windows, schedules }) => {
          const candidates = findScheduleCandidates(
            await tasks.getAll(),
            // Schedules of past dates reserve nothing (docs/implementation.md §2.3).
            await schedules.getFromDate(toCalendarDate(now)),
            date,
            now,
          );
          const { schedule } = generateDailySchedule(
            candidates,
            await windows.getByDate(date),
            date,
            now,
          );
          await schedules.putAll([schedule]);
          return { result: undefined, committed: { schedules: [schedule] } };
        },
      );
      return outcome.ok ? { status: 'generated' } : FAILED;
    },
    async generateWeeklySchedule() {
      if (!isReady(context)) return FAILED;
      const now = context.clock();
      const today = toCalendarDate(now);
      const outcome = await write(
        context,
        MESSAGES.generateWeeklyFailed,
        async ({ tasks, windows, schedules }) => {
          let remaining = (await tasks.getAll()).filter((task) => !task.isCompleted);
          const windowsByDate = new Map<CalendarDate, AvailabilityWindowRecord[]>();
          // Include old schedule dates so allocations are cleared even if their windows are gone.
          for (const { date } of await schedules.getFromDate(today)) {
            windowsByDate.set(date, []);
          }
          for (const window of await windows.getAll()) {
            if (window.date < today) continue;
            const dayWindows = windowsByDate.get(window.date) ?? [];
            dayWindows.push(window);
            windowsByDate.set(window.date, dayWindows);
          }

          const generated: DailyScheduleRecord[] = [];
          for (const date of [...windowsByDate.keys()].sort()) {
            const { schedule } = generateDailySchedule(
              remaining,
              windowsByDate.get(date) ?? [],
              date,
              now,
              'smallest-fit',
            );
            generated.push(schedule);
            const allocated = new Set(schedule.scheduledTasks.map(({ taskId }) => taskId));
            remaining = remaining.filter(({ id }) => !allocated.has(id));
          }
          await schedules.putAll(generated);
          return { result: undefined, committed: { schedules: generated } };
        },
      );
      return outcome.ok ? { status: 'generated' } : FAILED;
    },
  };
}
