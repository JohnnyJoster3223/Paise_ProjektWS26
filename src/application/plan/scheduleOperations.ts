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
  };
}
