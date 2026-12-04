import { describe, expect, it } from 'vitest';
import type { DailyScheduleRecord } from '@/domain/models/dailySchedule';
import { PersistenceError } from '../errors';
import { InMemoryDailyScheduleRepository } from './InMemoryDailyScheduleRepository';

function storedSchedule(date: string, taskId: string): DailyScheduleRecord {
  return {
    date,
    generatedAt: '2026-12-03T09:00:00.000Z',
    scheduledTasks: [{ taskId, startTime: '09:00', endTime: '10:00' }],
  };
}

describe('InMemoryDailyScheduleRepository', () => {
  it('reads the schedules from a date onward, the start date included, earliest first', async () => {
    const dayBefore = storedSchedule('2026-12-02', 'a');
    const start = storedSchedule('2026-12-03', 'b');
    const later = storedSchedule('2026-12-10', 'c');
    const nextYear = storedSchedule('2027-01-05', 'd');
    const repository = new InMemoryDailyScheduleRepository({
      schedules: [nextYear, dayBefore, later, start],
    });

    expect(await repository.getFromDate('2026-12-03')).toEqual([start, later, nextYear]);
    expect(await repository.getFromDate('2027-01-06')).toEqual([]);
  });

  it('rejects with a PersistenceError when reads fail', async () => {
    const repository = new InMemoryDailyScheduleRepository({ failReads: true });

    await expect(repository.getFromDate('2026-12-03')).rejects.toBeInstanceOf(PersistenceError);
  });
});
