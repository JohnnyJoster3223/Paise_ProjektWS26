import { describe, expect, it } from 'vitest';
import {
  InMemoryPlanStorage,
  type InMemoryPlanStorageOptions,
} from '@/repositories/memory/InMemoryPlanStorage';
import type { Plan } from '.';
import { availabilityWindow, checkedSchedule, loadedPlanOver, schedule, task } from './planTestKit';

async function loadedPlan(options: InMemoryPlanStorageOptions = {}) {
  const storage = new InMemoryPlanStorage(options);
  return { storage, ...(await loadedPlanOver(storage)) };
}

describe('Plan: adding a window', () => {
  it('stores a valid window on its date, holds it in window order, and notifies', async () => {
    const later = availabilityWindow('w-later', '2026-12-03', '14:00', '16:00');
    const { plan, notifications, stored, held } = await loadedPlan({ windows: [later] });

    const outcome = await plan.addWindow({
      date: '2026-12-03',
      startTime: ' 09:00 ',
      endTime: '12:00',
    });

    const added = {
      id: expect.any(String),
      date: '2026-12-03',
      startTime: '09:00',
      endTime: '12:00',
    };
    expect(outcome).toEqual({ status: 'saved', window: added });
    expect(held().windows).toEqual([added, later]);
    expect((await stored()).windows).toEqual([added, later]);
    expect(notifications.count).toBe(1);
  });

  it('accepts a window that overlaps or touches another', async () => {
    const morning = availabilityWindow('w-1', '2026-12-03', '09:00', '12:00');
    const { plan, stored } = await loadedPlan({ windows: [morning] });

    const overlapping = await plan.addWindow({
      date: '2026-12-03',
      startTime: '11:00',
      endTime: '13:00',
    });
    const touching = await plan.addWindow({
      date: '2026-12-03',
      startTime: '13:00',
      endTime: '14:00',
    });

    expect([overlapping.status, touching.status]).toEqual(['saved', 'saved']);
    expect((await stored()).windows).toHaveLength(3);
  });

  it('returns one message per invalid field and stores nothing', async () => {
    const { plan, notifications, stored, held } = await loadedPlan();

    const badTimes = await plan.addWindow({
      date: '2026-12-03',
      startTime: '9am',
      endTime: '25:00',
    });
    const backwards = await plan.addWindow({
      date: '2026-12-03',
      startTime: '12:00',
      endTime: '09:00',
    });

    expect(badTimes).toEqual({
      status: 'invalid',
      errors: { startTime: expect.any(String), endTime: expect.any(String) },
    });
    expect(backwards).toEqual({ status: 'invalid', errors: { endTime: expect.any(String) } });
    expect(held().windows).toEqual([]);
    expect((await stored()).windows).toEqual([]);
    expect(notifications.count).toBe(0);
  });
});

describe('Plan: removing a window', () => {
  it("drops every allocation no longer inside the date's remaining windows, and only those, in storage and memory", async () => {
    const morning = availabilityWindow('w-morning', '2026-12-03', '09:00', '12:00');
    const overlapping = availabilityWindow('w-overlap', '2026-12-03', '11:00', '13:00');
    const evening = availabilityWindow('w-evening', '2026-12-03', '18:00', '20:00');
    const otherDate = availabilityWindow('w-other', '2026-12-04', '09:00', '12:00');
    const { plan, notifications, stored, held } = await loadedPlan({
      tasks: [task('a'), task('b'), task('c'), task('d')],
      windows: [morning, overlapping, evening, otherDate],
      schedules: [
        // a lies in the morning only; b straddles the morning and the overlap;
        // c lies in the overlap's own part; d in the evening.
        schedule(
          '2026-12-03',
          ['a', '09:00', '10:00'],
          ['b', '10:30', '11:30'],
          ['c', '12:00', '13:00'],
          ['d', '18:00', '19:00'],
        ),
        schedule('2026-12-04', ['a', '09:00', '10:00']),
      ],
    });

    const outcome = await plan.removeWindow('w-morning');

    const expected = {
      windows: [overlapping, evening, otherDate],
      schedules: [
        schedule('2026-12-03', ['c', '12:00', '13:00'], ['d', '18:00', '19:00']),
        schedule('2026-12-04', ['a', '09:00', '10:00']),
      ],
    };
    expect(outcome).toEqual({ status: 'removed' });
    for (const date of ['2026-12-03', '2026-12-04']) checkedSchedule(held(), date);
    expect(held()).toMatchObject(expected);
    expect(await stored()).toMatchObject(expected);
    expect(notifications.count).toBe(1);
  });

  it('keeps an allocation that still lies in the merged remaining windows', async () => {
    const removed = availabilityWindow('w-removed', '2026-12-03', '09:00', '11:00');
    const first = availabilityWindow('w-first', '2026-12-03', '10:00', '11:00');
    const touching = availabilityWindow('w-touching', '2026-12-03', '11:00', '12:00');
    const kept = schedule('2026-12-03', ['a', '10:30', '11:30']);
    const { plan, stored, held } = await loadedPlan({
      tasks: [task('a')],
      windows: [removed, first, touching],
      schedules: [kept],
    });

    await plan.removeWindow('w-removed');

    expect(checkedSchedule(held(), '2026-12-03')).toEqual(kept);
    expect((await stored()).schedules).toEqual([kept]);
  });
});

describe('Plan: a failed window write (NFR-04)', () => {
  const cases: [string, (plan: Plan) => Promise<unknown>, RegExp][] = [
    [
      'add',
      (plan) => plan.addWindow({ date: '2026-12-03', startTime: '13:00', endTime: '14:00' }),
      /window could not be saved/,
    ],
    ['remove', (plan) => plan.removeWindow('w-1'), /window could not be removed/],
  ];

  it.each(cases)(
    '%s leaves windows and schedules unchanged, sets error and notifies',
    async (_, operation, message) => {
      const before = {
        tasks: [task('a')],
        windows: [availabilityWindow('w-1', '2026-12-03', '09:00', '12:00')],
        schedules: [schedule('2026-12-03', ['a', '09:00', '10:00'])],
      };
      const { plan, storage, notifications, stored, held } = await loadedPlan(before);
      storage.failWrites = true;

      expect(await operation(plan)).toEqual({ status: 'failed' });

      expect(plan.getSnapshot().error?.message).toMatch(message);
      expect(held()).toEqual(before);
      expect(await stored()).toEqual(before);
      expect(notifications.count).toBe(1);
    },
  );
});
