import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { compareWindowsByStart } from '@/domain/availability/compareWindowsByStart';
import { newAvailabilityWindow } from '@/domain/availability/newAvailabilityWindow';
import { validateWindowInput, type WindowInput } from '@/domain/availability/validateWindowInput';
import type { AvailabilityWindowRecord } from '@/domain/models/availabilityWindow';
import type { DailyScheduleRecord } from '@/domain/models/dailySchedule';
import { scheduleAfterWindowRemoval } from '@/domain/scheduling/scheduleConsistency';
import { isCalendarDate, toCalendarDate, type CalendarDate } from '@/domain/time/calendarDate';
import type { AvailabilityWindowRepository } from '@/repositories/interfaces';
import { systemClock, type Clock } from '../clock';
import {
  AvailabilityContext,
  type AddWindowResult,
  type RemoveWindowResult,
  type UseAvailabilityWindowsResult,
} from './AvailabilityContext';

const LOAD_FAILED_MESSAGE =
  'The availability windows for this date could not be loaded. Reload the page to try again.';
const SAVE_FAILED_MESSAGE =
  'The availability window could not be saved. Your previously saved windows are unchanged; please try again.';
const REMOVE_FAILED_MESSAGE =
  'The availability window could not be removed. Your previously saved windows are unchanged; please try again.';

interface AvailabilityProviderProps {
  windowRepository: AvailabilityWindowRepository;
  /** Source of the current time; defaults to the system clock (docs/implementation.md §2.7). */
  clock?: Clock;
  children: ReactNode;
}

/** The selected date and how far reading its windows has come. */
interface SelectedDay {
  date: CalendarDate;
  status: 'loading' | 'ready' | 'failed';
  windows: AvailabilityWindowRecord[];
}

function loadingDay(date: CalendarDate): SelectedDay {
  return { date, status: 'loading', windows: [] };
}

/**
 * Holds the selected date and its availability windows as storage last
 * confirmed them. Updates are pessimistic (ADR-0004): state changes only after
 * the repository resolves, and a rejection leaves state untouched and exposes
 * `error` (NFR-04).
 */
export function AvailabilityProvider({
  windowRepository,
  clock = systemClock,
  children,
}: AvailabilityProviderProps) {
  // "Today" is read once, through the injected clock (docs/implementation.md §2.7).
  const [day, setDay] = useState<SelectedDay>(() => loadingDay(toCalendarDate(clock())));
  const [error, setError] = useState<Error | null>(null);
  const [updatedSchedules, setUpdatedSchedules] = useState<DailyScheduleRecord[]>([]);
  const selectedDate = day.date;

  useEffect(() => {
    let cancelled = false;
    windowRepository.getByDate(selectedDate).then(
      (loaded) => {
        if (cancelled) return;
        setDay({ date: selectedDate, status: 'ready', windows: loaded });
      },
      () => {
        if (cancelled) return;
        setDay({ date: selectedDate, status: 'failed', windows: [] });
        setError(new Error(LOAD_FAILED_MESSAGE));
      },
    );
    return () => {
      cancelled = true;
    };
  }, [windowRepository, selectedDate]);

  const selectDate = useCallback(
    (date: string) => {
      if (!isCalendarDate(date) || date === selectedDate) {
        return;
      }
      setDay(loadingDay(date));
      // An error belongs to the date it happened on.
      setError(null);
    },
    [selectedDate],
  );

  const isReady = day.status === 'ready';

  const addWindow = useCallback(
    async (input: WindowInput): Promise<AddWindowResult> => {
      if (!isReady) {
        // Saving without the loaded windows would show a list that hides them.
        return { status: 'failed' };
      }
      const validation = validateWindowInput(input);
      if (!validation.ok) {
        return { status: 'invalid', errors: validation.errors };
      }
      const added = newAvailabilityWindow(validation.value, crypto.randomUUID(), selectedDate);
      try {
        await windowRepository.save(added);
      } catch {
        setError(new Error(SAVE_FAILED_MESSAGE));
        return { status: 'failed' };
      }
      // The user may have picked another date while storage answered.
      setDay((current) =>
        current.date === added.date
          ? { ...current, windows: [...current.windows, added].sort(compareWindowsByStart) }
          : current,
      );
      setError(null);
      return { status: 'saved', window: added };
    },
    [windowRepository, selectedDate, isReady],
  );

  const removeWindow = useCallback(
    async (id: string): Promise<RemoveWindowResult> => {
      if (!isReady) {
        return { status: 'failed' };
      }
      let updated: DailyScheduleRecord[];
      try {
        // The rule runs on the stored schedule and windows, inside the transaction (§2.17).
        updated = await windowRepository.delete(id, scheduleAfterWindowRemoval);
      } catch {
        setError(new Error(REMOVE_FAILED_MESSAGE));
        return { status: 'failed' };
      }
      setDay((current) => ({
        ...current,
        windows: current.windows.filter((existing) => existing.id !== id),
      }));
      if (updated.length > 0) setUpdatedSchedules(updated);
      setError(null);
      return { status: 'removed' };
    },
    [windowRepository, isReady],
  );

  const dismissError = useCallback(() => setError(null), []);

  const state = useMemo<UseAvailabilityWindowsResult>(
    () => ({
      selectedDate,
      selectDate,
      windows: day.windows,
      isLoading: day.status === 'loading',
      isReady,
      error,
      addWindow,
      removeWindow,
      updatedSchedules,
      dismissError,
    }),
    [
      selectedDate,
      selectDate,
      day,
      isReady,
      error,
      addWindow,
      removeWindow,
      updatedSchedules,
      dismissError,
    ],
  );

  return <AvailabilityContext value={state}>{children}</AvailabilityContext>;
}
