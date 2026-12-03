import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import type { AvailabilityWindowRecord } from '@/domain/models/availabilityWindow';
import type { AvailabilityWindowRepository } from '@/repositories/interfaces';
import { InMemoryAvailabilityWindowRepository } from '@/repositories/memory/InMemoryAvailabilityWindowRepository';
import { AvailabilityProvider } from '../context/AvailabilityProvider';
import { useAvailabilityWindows } from './useAvailabilityWindows';

// 09:00 local time on 3 December 2026, so "today" is 2026-12-03 in every time zone.
const fixedClock = () => new Date(2026, 11, 3, 9, 0);

const todayWindow: AvailabilityWindowRecord = {
  id: 'today-1',
  date: '2026-12-03',
  startTime: '09:00',
  endTime: '12:00',
};
const tomorrowWindow: AvailabilityWindowRecord = {
  id: 'tomorrow-1',
  date: '2026-12-04',
  startTime: '14:00',
  endTime: '17:00',
};

function renderUseAvailabilityWindows(windowRepository: AvailabilityWindowRepository) {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <AvailabilityProvider windowRepository={windowRepository} clock={fixedClock}>
      {children}
    </AvailabilityProvider>
  );
  return renderHook(() => useAvailabilityWindows(), { wrapper });
}

describe('useAvailabilityWindows: the selected date', () => {
  it("starts on the clock's today and shows that date's saved windows", async () => {
    const { result } = renderUseAvailabilityWindows(
      new InMemoryAvailabilityWindowRepository({ windows: [todayWindow, tomorrowWindow] }),
    );

    expect(result.current.selectedDate).toBe('2026-12-03');
    expect(result.current.isLoading).toBe(true);

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.windows).toEqual([todayWindow]);
    expect(result.current.error).toBeNull();
  });

  it('shows the windows of any date the user selects', async () => {
    const { result } = renderUseAvailabilityWindows(
      new InMemoryAvailabilityWindowRepository({ windows: [todayWindow, tomorrowWindow] }),
    );
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    act(() => result.current.selectDate('2026-12-04'));
    expect(result.current.selectedDate).toBe('2026-12-04');
    await waitFor(() => expect(result.current.windows).toEqual([tomorrowWindow]));

    act(() => result.current.selectDate('1999-01-01'));
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.windows).toEqual([]);
  });

  it('ignores a selection that is not a calendar date, such as a cleared picker', async () => {
    const { result } = renderUseAvailabilityWindows(
      new InMemoryAvailabilityWindowRepository({ windows: [todayWindow] }),
    );
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    act(() => result.current.selectDate(''));
    act(() => result.current.selectDate('2026-02-30'));

    expect(result.current.selectedDate).toBe('2026-12-03');
    expect(result.current.windows).toEqual([todayWindow]);
  });

  it("exposes an error when the date's windows cannot be read", async () => {
    const { result } = renderUseAvailabilityWindows(
      new InMemoryAvailabilityWindowRepository({ windows: [todayWindow], failReads: true }),
    );

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.windows).toEqual([]);
    expect(result.current.isReady).toBe(false);
    expect(result.current.error?.message).toMatch(/could not be loaded/);
  });
});

describe('useAvailabilityWindows: adding a window', () => {
  it('saves a valid window on the selected date and lists it by start time', async () => {
    const repository = new InMemoryAvailabilityWindowRepository({ windows: [todayWindow] });
    const { result } = renderUseAvailabilityWindows(repository);
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    let outcome: Awaited<ReturnType<typeof result.current.addWindow>> | undefined;
    await act(async () => {
      outcome = await result.current.addWindow({ startTime: ' 07:30', endTime: '08:45' });
    });

    const expectedWindow = {
      id: expect.any(String),
      date: '2026-12-03',
      startTime: '07:30',
      endTime: '08:45',
    };
    expect(outcome).toEqual({ status: 'saved', window: expectedWindow });
    expect(result.current.windows).toEqual([expectedWindow, todayWindow]);
    expect(await repository.getByDate('2026-12-03')).toEqual([expectedWindow, todayWindow]);
  });

  it('accepts windows that overlap or touch the saved ones', async () => {
    const repository = new InMemoryAvailabilityWindowRepository({ windows: [todayWindow] });
    const { result } = renderUseAvailabilityWindows(repository);
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      await result.current.addWindow({ startTime: '11:00', endTime: '13:00' });
      await result.current.addWindow({ startTime: '13:00', endTime: '14:00' });
    });

    expect(result.current.windows.map((entry) => `${entry.startTime}-${entry.endTime}`)).toEqual([
      '09:00-12:00',
      '11:00-13:00',
      '13:00-14:00',
    ]);
    expect(await repository.getByDate('2026-12-03')).toHaveLength(3);
  });

  it('rejects an invalid window with messages and saves nothing', async () => {
    const repository = new InMemoryAvailabilityWindowRepository();
    const { result } = renderUseAvailabilityWindows(repository);
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    let outcome: Awaited<ReturnType<typeof result.current.addWindow>> | undefined;
    await act(async () => {
      outcome = await result.current.addWindow({ startTime: '10:00', endTime: '09:00' });
    });

    expect(outcome).toEqual({
      status: 'invalid',
      errors: { endTime: 'The end time must be later than the start time.' },
    });
    expect(result.current.windows).toEqual([]);
    expect(await repository.getByDate('2026-12-03')).toEqual([]);
    expect(result.current.error).toBeNull();
  });

  it('keeps windows per date after a reload', async () => {
    const repository = new InMemoryAvailabilityWindowRepository();
    const first = renderUseAvailabilityWindows(repository);
    await waitFor(() => expect(first.result.current.isLoading).toBe(false));
    act(() => first.result.current.selectDate('2026-12-24'));
    await waitFor(() => expect(first.result.current.isReady).toBe(true));
    await act(async () => {
      await first.result.current.addWindow({ startTime: '10:00', endTime: '11:00' });
    });
    first.unmount();

    const reloaded = renderUseAvailabilityWindows(repository);
    await waitFor(() => expect(reloaded.result.current.isLoading).toBe(false));
    expect(reloaded.result.current.windows).toEqual([]);

    act(() => reloaded.result.current.selectDate('2026-12-24'));
    await waitFor(() => expect(reloaded.result.current.isReady).toBe(true));
    expect(
      reloaded.result.current.windows.map((entry) => [entry.startTime, entry.endTime]),
    ).toEqual([['10:00', '11:00']]);
  });
});

describe('useAvailabilityWindows: removing a window', () => {
  it('removes the window from the list and from storage', async () => {
    const later: AvailabilityWindowRecord = {
      ...todayWindow,
      id: 'today-2',
      startTime: '15:00',
      endTime: '16:00',
    };
    const repository = new InMemoryAvailabilityWindowRepository({
      windows: [todayWindow, later, tomorrowWindow],
    });
    const { result } = renderUseAvailabilityWindows(repository);
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    let outcome: Awaited<ReturnType<typeof result.current.removeWindow>> | undefined;
    await act(async () => {
      outcome = await result.current.removeWindow('today-1');
    });

    expect(outcome).toEqual({ status: 'removed' });
    expect(result.current.windows).toEqual([later]);
    expect(await repository.getByDate('2026-12-03')).toEqual([later]);
    expect(await repository.getByDate('2026-12-04')).toEqual([tomorrowWindow]);
  });
});

describe('useAvailabilityWindows: storage failure (NFR-04)', () => {
  it('shows an error and keeps the last saved windows when adding fails', async () => {
    const repository = new InMemoryAvailabilityWindowRepository({ windows: [todayWindow] });
    const { result } = renderUseAvailabilityWindows(repository);
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    repository.failWrites = true;
    let outcome: Awaited<ReturnType<typeof result.current.addWindow>> | undefined;
    await act(async () => {
      outcome = await result.current.addWindow({ startTime: '13:00', endTime: '14:00' });
    });

    expect(outcome).toEqual({ status: 'failed' });
    expect(result.current.windows).toEqual([todayWindow]);
    expect(result.current.error?.message).toMatch(/could not be saved/);
    repository.failWrites = false;
    expect(await repository.getByDate('2026-12-03')).toEqual([todayWindow]);
  });

  it('shows an error and keeps the window when removing fails', async () => {
    const repository = new InMemoryAvailabilityWindowRepository({ windows: [todayWindow] });
    const { result } = renderUseAvailabilityWindows(repository);
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    repository.failWrites = true;
    let outcome: Awaited<ReturnType<typeof result.current.removeWindow>> | undefined;
    await act(async () => {
      outcome = await result.current.removeWindow('today-1');
    });

    expect(outcome).toEqual({ status: 'failed' });
    expect(result.current.windows).toEqual([todayWindow]);
    expect(result.current.error?.message).toMatch(/could not be removed/);
    repository.failWrites = false;
    expect(await repository.getByDate('2026-12-03')).toEqual([todayWindow]);
  });

  it('refuses to add or remove after a failed load, so the list never hides windows it could not read', async () => {
    const repository = new InMemoryAvailabilityWindowRepository({
      windows: [todayWindow],
      failReads: true,
    });
    const { result } = renderUseAvailabilityWindows(repository);
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    let added: Awaited<ReturnType<typeof result.current.addWindow>> | undefined;
    let removed: Awaited<ReturnType<typeof result.current.removeWindow>> | undefined;
    await act(async () => {
      added = await result.current.addWindow({ startTime: '13:00', endTime: '14:00' });
      removed = await result.current.removeWindow('today-1');
    });

    expect(added).toEqual({ status: 'failed' });
    expect(removed).toEqual({ status: 'failed' });
    expect(result.current.error?.message).toMatch(/could not be loaded/);
    repository.failReads = false;
    expect(await repository.getByDate('2026-12-03')).toEqual([todayWindow]);
  });

  it('clears the error when dismissed or when the next save succeeds', async () => {
    const repository = new InMemoryAvailabilityWindowRepository({ failWrites: true });
    const { result } = renderUseAvailabilityWindows(repository);
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      await result.current.addWindow({ startTime: '13:00', endTime: '14:00' });
    });
    act(() => result.current.dismissError());
    expect(result.current.error).toBeNull();

    await act(async () => {
      await result.current.addWindow({ startTime: '13:00', endTime: '14:00' });
    });
    expect(result.current.error).not.toBeNull();
    repository.failWrites = false;
    await act(async () => {
      await result.current.addWindow({ startTime: '13:00', endTime: '14:00' });
    });
    expect(result.current.error).toBeNull();
    expect(result.current.windows).toHaveLength(1);
  });
});
