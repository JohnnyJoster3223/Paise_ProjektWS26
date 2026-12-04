import { newAvailabilityWindow } from '@/domain/availability/newAvailabilityWindow';
import { validateWindowInput, type WindowInput } from '@/domain/availability/validateWindowInput';
import { scheduleAfterWindowRemoval } from '@/domain/scheduling/scheduleConsistency';
import type { CalendarDate } from '@/domain/time/calendarDate';
import { FAILED, MESSAGES, type AddWindowOutcome, type RemoveWindowOutcome } from './outcomes';
import { isReady, write, type OperationContext } from './unitOfWork';

/** Raw window input as typed, with the date the window lies on. */
export interface AddWindowInput extends WindowInput {
  date: CalendarDate;
}

export interface WindowOperations {
  /** Validates and stores a window on its date; overlapping and touching windows are accepted. */
  addWindow(input: AddWindowInput): Promise<AddWindowOutcome>;
  /**
   * Removes a window and, in the same transaction, drops every allocation of
   * its date's schedule no longer inside the date's remaining windows (FR-DP-05).
   */
  removeWindow(id: string): Promise<RemoveWindowOutcome>;
}

export function windowOperations(context: OperationContext): WindowOperations {
  return {
    async addWindow({ date, ...input }) {
      if (!isReady(context)) return FAILED;
      const validation = validateWindowInput(input);
      if (!validation.ok) return { status: 'invalid', errors: validation.errors };
      const added = newAvailabilityWindow(validation.value, crypto.randomUUID(), date);
      const outcome = await write(context, MESSAGES.saveWindowFailed, async ({ windows }) => {
        await windows.put(added);
        return { result: added, committed: { windows: [added] } };
      });
      return outcome.ok ? { status: 'saved', window: added } : FAILED;
    },

    async removeWindow(id) {
      if (!isReady(context)) return FAILED;
      const outcome = await write(
        context,
        MESSAGES.removeWindowFailed,
        async ({ windows, schedules }) => {
          const removed = await windows.getById(id);
          // Already gone: a removal that resolved first stored everything this one would.
          if (removed === undefined) return { result: undefined, committed: {} };
          const remaining = (await windows.getByDate(removed.date)).filter(
            (window) => window.id !== id,
          );
          // `getFromDate` starts at the date, so its schedule (if any) comes first.
          const [earliest] = await schedules.getFromDate(removed.date);
          const rewritten = scheduleAfterWindowRemoval(
            earliest?.date === removed.date ? earliest : undefined,
            remaining,
          );
          await windows.delete(id);
          await schedules.putAll(rewritten);
          return {
            result: undefined,
            committed: { deletedWindowIds: [id], schedules: rewritten },
          };
        },
      );
      return outcome.ok ? { status: 'removed' } : FAILED;
    },
  };
}
