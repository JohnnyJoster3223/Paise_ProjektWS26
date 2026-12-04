import { createContext } from 'react';
import type { AvailabilityWindowRecord } from '@/domain/models/availabilityWindow';
import type { DailyScheduleRecord } from '@/domain/models/dailySchedule';
import type { CalendarDate } from '@/domain/time/calendarDate';
import type { WindowInput, WindowInputErrors } from '@/domain/availability/validateWindowInput';

/** Outcome of adding a window, so the form knows whether to reset or show messages. */
export type AddWindowResult =
  | { status: 'saved'; window: AvailabilityWindowRecord }
  | { status: 'invalid'; errors: WindowInputErrors }
  | { status: 'failed' };

/** Outcome of removing a window. */
export type RemoveWindowResult = { status: 'removed' } | { status: 'failed' };

export interface UseAvailabilityWindowsResult {
  /** The calendar date the Plan view shows, `YYYY-MM-DD`; starts on the provider clock's today. */
  selectedDate: CalendarDate;
  /** Shows another date; text that is not a `YYYY-MM-DD` calendar date (a cleared picker) is ignored. */
  selectDate: (date: string) => void;
  /** The selected date's windows as last confirmed by storage, earliest start first. */
  windows: AvailabilityWindowRecord[];
  /** True while the selected date's windows are read. */
  isLoading: boolean;
  /** True once the selected date's windows were read; adding and removing are refused until then. */
  isReady: boolean;
  /** The last storage failure, with a user-facing message; null when none. */
  error: Error | null;
  /** Validates and saves a window on the selected date; state changes only after storage confirms. */
  addWindow: (input: WindowInput) => Promise<AddWindowResult>;
  /**
   * Removes a window and takes the allocations lying in it out of the date's
   * schedule; state changes only after storage confirms.
   */
  removeWindow: (id: string) => Promise<RemoveWindowResult>;
  /**
   * The daily schedules the last change rewrote, as storage confirmed them
   * (docs/implementation.md §2.17); the schedule provider shows them in place of its copy.
   */
  updatedSchedules: DailyScheduleRecord[];
  dismissError: () => void;
}

export const AvailabilityContext = createContext<UseAvailabilityWindowsResult | null>(null);
