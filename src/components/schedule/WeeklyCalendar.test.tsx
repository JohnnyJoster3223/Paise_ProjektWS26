import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PlanProvider } from '@/application/context/PlanProvider';
import { createPlan } from '@/application/plan';
import type { AvailabilityWindowRecord } from '@/domain/models/availabilityWindow';
import { viewDailySchedule, type PlanRecords } from '@/domain/scheduling/viewDailySchedule';
import { calendarWeekDates } from '@/domain/time/calendarWeek';
import { InMemoryPlanStorage } from '@/repositories/memory/InMemoryPlanStorage';
import { WeeklyCalendar } from './WeeklyCalendar';

afterEach(cleanup);

const today = '2026-12-03';
const fixedClock = () => new Date(2026, 11, 3, 9);
const emptyRecords: PlanRecords = { tasks: [], windows: [], schedules: [] };

function renderCalendar({
  records = emptyRecords,
  windows = [],
  openDate = null,
}: {
  records?: PlanRecords;
  windows?: AvailabilityWindowRecord[];
  openDate?: string | null;
} = {}) {
  const plan = createPlan({ storage: new InMemoryPlanStorage({ windows }), clock: fixedClock });
  const days = calendarWeekDates(today).map((date) => ({
    date,
    schedule: viewDailySchedule(records, date, fixedClock()),
  }));
  const onOpenDate = vi.fn<(date: string | null) => void>();
  render(
    <PlanProvider plan={plan}>
      <WeeklyCalendar days={days} openDate={openDate} onOpenDate={onOpenDate} />
    </PlanProvider>,
  );
  return { onOpenDate };
}

const review = {
  id: 'review',
  title: 'Review notes',
  durationMinutes: 90,
  isCompleted: false,
  createdAt: '2026-12-01T08:00:00.000Z',
  updatedAt: '2026-12-01T08:00:00.000Z',
};

function withReview(isCompleted: boolean): PlanRecords {
  return {
    ...emptyRecords,
    tasks: [{ ...review, isCompleted }],
    schedules: [
      {
        date: today,
        generatedAt: fixedClock().toISOString(),
        scheduledTasks: [{ taskId: review.id, startTime: '10:15', endTime: '11:45' }],
      },
    ],
  };
}

describe('WeeklyCalendar', () => {
  it('renders seven ordered day rows and the default hourly columns for an empty week', async () => {
    renderCalendar();

    const table = await screen.findByRole('table', {
      name: 'Weekly calendar, from 2026-11-30 to 2026-12-06',
    });
    const rowHeaders = within(table).getAllByRole('rowheader');
    expect(
      rowHeaders.map((header) => within(header).getByRole('button').getAttribute('aria-label')),
    ).toEqual([
      'Monday, Nov 30, 2026',
      'Tuesday, Dec 1, 2026',
      'Wednesday, Dec 2, 2026',
      'Thursday, Dec 3, 2026',
      'Friday, Dec 4, 2026',
      'Saturday, Dec 5, 2026',
      'Sunday, Dec 6, 2026',
    ]);
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((header) => header.textContent),
    ).toEqual([
      'Day',
      '08:00',
      '09:00',
      '10:00',
      '11:00',
      '12:00',
      '13:00',
      '14:00',
      '15:00',
      '16:00',
      '17:00',
    ]);
  });

  it('extends the time axis for upcoming availability in the visible week only', async () => {
    renderCalendar({
      windows: [
        { id: 'early', date: today, startTime: '06:15', endTime: '07:00' },
        { id: 'late', date: '2026-12-04', startTime: '20:00', endTime: '21:20' },
        { id: 'outside', date: '2026-12-07', startTime: '01:00', endTime: '23:00' },
      ],
    });

    await screen.findByRole('columnheader', { name: '06:00' });
    expect(screen.getByRole('columnheader', { name: '21:00' })).toBeDefined();
    expect(screen.queryByRole('columnheader', { name: '05:00' })).toBeNull();
    expect(screen.queryByRole('columnheader', { name: '22:00' })).toBeNull();
  });

  it('places a non-hourly task at its minute offsets and opens its day', async () => {
    const { onOpenDate } = renderCalendar({ records: withReview(false) });

    const block = await screen.findByRole('button', {
      name: 'Review notes, 10:15–11:45, Scheduled',
    });
    expect(block.style.left).toBe('22.5%');
    expect(block.style.right).toBe('62.5%');
    fireEvent.click(block);

    expect(onOpenDate).toHaveBeenCalledWith(today);
  });

  it('exposes completion, today, and the open-day state through accessible labels', async () => {
    const { onOpenDate } = renderCalendar({ records: withReview(true), openDate: today });

    const day = await screen.findByRole('button', {
      name: 'Thursday, Dec 3, 2026',
      current: 'date',
      expanded: true,
    });
    const dayRow = day.closest('tr');
    expect(dayRow).not.toBeNull();
    expect(
      within(dayRow!).getByRole('button', { name: 'Review notes, 10:15–11:45, Completed' }),
    ).toBeDefined();
    expect(
      screen.getByRole('button', { name: 'Friday, Dec 4, 2026', expanded: false }),
    ).toBeDefined();

    fireEvent.click(day);
    expect(onOpenDate).toHaveBeenCalledWith(null);
  });
});
