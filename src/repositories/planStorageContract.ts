import { describe, expect, it } from 'vitest';
import type { AvailabilityWindowRecord } from '@/domain/models/availabilityWindow';
import type { DailyScheduleRecord } from '@/domain/models/dailySchedule';
import type { TaskRecord } from '@/domain/models/task';
import { PersistenceError } from './errors';
import type { PlanStorage, PlanStores } from './planStorage';

/** One adapter under the contract, built fresh for each test. */
export interface PlanStorageHarness {
  /** The adapter under test. */
  storage: PlanStorage;
  /** The same stored records through a new connection, as a reload reads them. */
  reopen(): PlanStorage;
  /** Makes every later storage call fail. */
  breakStorage(): void;
}

export function task(id: string, createdAt: string, extra: Partial<TaskRecord> = {}): TaskRecord {
  return {
    id,
    title: `Task ${id}`,
    durationMinutes: 30,
    isCompleted: false,
    createdAt,
    updatedAt: createdAt,
    ...extra,
  };
}

function availabilityWindow(
  id: string,
  date: string,
  startTime: string,
  endTime: string,
): AvailabilityWindowRecord {
  return { id, date, startTime, endTime };
}

function schedule(date: string, ...taskIds: string[]): DailyScheduleRecord {
  return {
    date,
    generatedAt: '2026-12-03T08:00:00.000Z',
    scheduledTasks: taskIds.map((taskId, index) => ({
      taskId,
      startTime: `${String(9 + index).padStart(2, '0')}:00`,
      endTime: `${String(9 + index).padStart(2, '0')}:30`,
    })),
  };
}

/** A schedule storage rejects: it has no `date` key. */
const unstorableSchedule = { scheduledTasks: [] } as unknown as DailyScheduleRecord;

/**
 * The `PlanStorage` contract (Repository Seam): every adapter must pass it.
 * Results are read back through `reopen()`, so they are what storage holds.
 */
export function describePlanStorageContract(
  adapterName: string,
  createHarness: () => PlanStorageHarness,
): void {
  describe(`${adapterName} (PlanStorage contract)`, () => {
    it('stores a task a unit of work puts', async () => {
      const { storage, reopen } = createHarness();
      const saved = task('a', '2026-12-01T09:00:00.000Z');

      await storage.transaction((stores) => stores.tasks.put(saved));

      expect(await reopen().transaction((stores) => stores.tasks.getAll(), 'read')).toEqual([
        saved,
      ]);
    });

    it('orders records that tie on their sort key by id', async () => {
      const { storage, reopen } = createHarness();
      const createdAt = '2026-12-01T09:00:00.000Z';

      await storage.transaction(async ({ tasks, windows }) => {
        for (const id of ['c', 'a', 'b']) {
          await tasks.put(task(id, createdAt));
          await windows.put(availabilityWindow(id, '2026-12-03', '09:00', '10:00'));
        }
      });

      const [taskIds, windowIds] = await reopen().transaction(
        async ({ tasks, windows }) => [
          (await tasks.getAll()).map(({ id }) => id),
          (await windows.getByDate('2026-12-03')).map(({ id }) => id),
        ],
        'read',
      );
      expect(taskIds).toEqual(['a', 'b', 'c']);
      expect(windowIds).toEqual(['a', 'b', 'c']);
    });

    describe('tasks', () => {
      it('reads every task oldest first', async () => {
        const { storage, reopen } = createHarness();
        const newest = task('a', '2026-12-03T09:00:00.000Z');
        const oldest = task('b', '2026-12-01T09:00:00.000Z');
        const middle = task('c', '2026-12-02T09:00:00.000Z');

        await storage.transaction(async ({ tasks }) => {
          await tasks.put(newest);
          await tasks.put(oldest);
          await tasks.put(middle);
        });

        expect(await reopen().transaction(({ tasks }) => tasks.getAll(), 'read')).toEqual([
          oldest,
          middle,
          newest,
        ]);
      });

      it('reads a task by id, and nothing for an unknown id', async () => {
        const { storage, reopen } = createHarness();
        const saved = task('a', '2026-12-01T09:00:00.000Z', { description: 'Notes' });
        await storage.transaction(({ tasks }) => tasks.put(saved));

        const [found, unknown] = await reopen().transaction(
          ({ tasks }) => Promise.all([tasks.getById('a'), tasks.getById('missing')]),
          'read',
        );

        expect(found).toEqual(saved);
        expect(unknown).toBeUndefined();
      });

      it('replaces the stored task with the same id', async () => {
        const { storage, reopen } = createHarness();
        await storage.transaction(({ tasks }) => tasks.put(task('a', '2026-12-01T09:00:00.000Z')));
        const edited = task('a', '2026-12-01T09:00:00.000Z', {
          title: 'Edited',
          isCompleted: true,
        });

        await storage.transaction(({ tasks }) => tasks.put(edited));

        expect(await reopen().transaction(({ tasks }) => tasks.getAll(), 'read')).toEqual([edited]);
      });

      it('deletes a task by id, and an unknown id is not an error', async () => {
        const { storage, reopen } = createHarness();
        const kept = task('b', '2026-12-02T09:00:00.000Z');
        await storage.transaction(async ({ tasks }) => {
          await tasks.put(task('a', '2026-12-01T09:00:00.000Z'));
          await tasks.put(kept);
        });

        await storage.transaction(async ({ tasks }) => {
          await tasks.delete('a');
          await tasks.delete('missing');
        });

        expect(await reopen().transaction(({ tasks }) => tasks.getAll(), 'read')).toEqual([kept]);
      });
    });

    describe('availability windows', () => {
      it("reads a date's windows only, earliest start first, then earliest end", async () => {
        const { storage, reopen } = createHarness();
        const afternoon = availabilityWindow('a', '2026-12-03', '14:00', '16:00');
        const longMorning = availabilityWindow('b', '2026-12-03', '09:00', '12:00');
        const shortMorning = availabilityWindow('c', '2026-12-03', '09:00', '10:00');
        const otherDate = availabilityWindow('d', '2026-12-04', '08:00', '09:00');

        await storage.transaction(async ({ windows }) => {
          for (const window of [afternoon, longMorning, shortMorning, otherDate]) {
            await windows.put(window);
          }
        });

        expect(
          await reopen().transaction(({ windows }) => windows.getByDate('2026-12-03'), 'read'),
        ).toEqual([shortMorning, longMorning, afternoon]);
      });

      it('reads every window, earliest date first, then earliest start, then earliest end', async () => {
        const { storage, reopen } = createHarness();
        const laterDate = availabilityWindow('a', '2026-12-04', '08:00', '09:00');
        const afternoon = availabilityWindow('b', '2026-12-03', '14:00', '16:00');
        const longMorning = availabilityWindow('c', '2026-12-03', '09:00', '12:00');
        const shortMorning = availabilityWindow('d', '2026-12-03', '09:00', '10:00');

        await storage.transaction(async ({ windows }) => {
          for (const window of [laterDate, afternoon, longMorning, shortMorning]) {
            await windows.put(window);
          }
        });

        expect(await reopen().transaction(({ windows }) => windows.getAll(), 'read')).toEqual([
          shortMorning,
          longMorning,
          afternoon,
          laterDate,
        ]);
      });

      it('reads a window by id, and nothing for an unknown id or a date without windows', async () => {
        const { storage, reopen } = createHarness();
        const saved = availabilityWindow('a', '2026-12-03', '09:00', '10:00');
        await storage.transaction(({ windows }) => windows.put(saved));

        const [found, unknown, emptyDate] = await reopen().transaction(
          ({ windows }) =>
            Promise.all([
              windows.getById('a'),
              windows.getById('missing'),
              windows.getByDate('2026-12-04'),
            ]),
          'read',
        );

        expect(found).toEqual(saved);
        expect(unknown).toBeUndefined();
        expect(emptyDate).toEqual([]);
      });

      it('replaces the stored window with the same id, moving it to its new date', async () => {
        const { storage, reopen } = createHarness();
        await storage.transaction(({ windows }) =>
          windows.put(availabilityWindow('a', '2026-12-03', '09:00', '10:00')),
        );
        const moved = availabilityWindow('a', '2026-12-04', '11:00', '12:00');

        await storage.transaction(({ windows }) => windows.put(moved));

        const [oldDate, newDate] = await reopen().transaction(
          ({ windows }) =>
            Promise.all([windows.getByDate('2026-12-03'), windows.getByDate('2026-12-04')]),
          'read',
        );
        expect(oldDate).toEqual([]);
        expect(newDate).toEqual([moved]);
      });

      it('deletes a window by id, and an unknown id is not an error', async () => {
        const { storage, reopen } = createHarness();
        const kept = availabilityWindow('b', '2026-12-03', '14:00', '15:00');
        await storage.transaction(async ({ windows }) => {
          await windows.put(availabilityWindow('a', '2026-12-03', '09:00', '10:00'));
          await windows.put(kept);
        });

        await storage.transaction(async ({ windows }) => {
          await windows.delete('a');
          await windows.delete('missing');
        });

        expect(
          await reopen().transaction(({ windows }) => windows.getByDate('2026-12-03'), 'read'),
        ).toEqual([kept]);
      });
    });

    describe('daily schedules', () => {
      it('reads every schedule earliest date first', async () => {
        const { storage, reopen } = createHarness();
        const nextYear = schedule('2027-01-05', 'a');
        const december = schedule('2026-12-03', 'b');
        const november = schedule('2026-11-30', 'c');

        await storage.transaction(({ schedules }) =>
          schedules.putAll([nextYear, december, november]),
        );

        expect(await reopen().transaction(({ schedules }) => schedules.getAll(), 'read')).toEqual([
          november,
          december,
          nextYear,
        ]);
      });

      it('reads the schedules from a date onward, the date included, earliest first', async () => {
        const { storage, reopen } = createHarness();
        const later = schedule('2026-12-10', 'c');
        const start = schedule('2026-12-03', 'b');
        await storage.transaction(({ schedules }) =>
          schedules.putAll([later, schedule('2026-12-02', 'a'), start]),
        );

        const [fromStart, fromEmpty] = await reopen().transaction(
          ({ schedules }) =>
            Promise.all([schedules.getFromDate('2026-12-03'), schedules.getFromDate('2027-01-01')]),
          'read',
        );

        expect(fromStart).toEqual([start, later]);
        expect(fromEmpty).toEqual([]);
      });

      it('keeps one schedule per date: putting one again replaces the whole schedule', async () => {
        const { storage, reopen } = createHarness();
        const otherDate = schedule('2026-12-04', 'x');
        await storage.transaction(({ schedules }) =>
          schedules.putAll([schedule('2026-12-03', 'a', 'b', 'c'), otherDate]),
        );
        const replacement = schedule('2026-12-03', 'd');

        await storage.transaction(({ schedules }) => schedules.putAll([replacement]));

        expect(await reopen().transaction(({ schedules }) => schedules.getAll(), 'read')).toEqual([
          replacement,
          otherDate,
        ]);
      });

      it('puts no schedule when given none', async () => {
        const { storage, reopen } = createHarness();

        await storage.transaction(({ schedules }) => schedules.putAll([]));

        expect(await reopen().transaction(({ schedules }) => schedules.getAll(), 'read')).toEqual(
          [],
        );
      });
    });

    describe('atomic units of work', () => {
      /** One record of each kind, stored before the unit of work under test. */
      async function seed(storage: PlanStorage) {
        const before = {
          task: task('a', '2026-12-01T09:00:00.000Z'),
          window: availabilityWindow('w', '2026-12-03', '09:00', '12:00'),
          schedule: schedule('2026-12-03', 'a'),
        };
        await storage.transaction(async ({ tasks, windows, schedules }) => {
          await tasks.put(before.task);
          await windows.put(before.window);
          await schedules.putAll([before.schedule]);
        });
        return before;
      }

      /** Changes one record of each kind and adds one more, then runs `finish`. */
      async function changeEverything(stores: PlanStores, finish: () => Promise<void>) {
        await stores.tasks.put(task('a', '2026-12-01T09:00:00.000Z', { title: 'Changed' }));
        await stores.tasks.put(task('b', '2026-12-02T09:00:00.000Z'));
        await stores.windows.delete('w');
        await stores.schedules.putAll([schedule('2026-12-03'), schedule('2026-12-04', 'b')]);
        await finish();
      }

      function readEverything(storage: PlanStorage) {
        return storage.transaction(
          async ({ tasks, windows, schedules }) => ({
            tasks: await tasks.getAll(),
            windows: await windows.getByDate('2026-12-03'),
            schedules: await schedules.getAll(),
          }),
          'read',
        );
      }

      it('resolves to what the unit of work returns', async () => {
        const { storage } = createHarness();

        expect(await storage.transaction(async () => 42)).toBe(42);
      });

      it('stores nothing when the unit of work throws, and rejects with its error', async () => {
        const { storage, reopen } = createHarness();
        const before = await seed(storage);
        const ruleBroken = new Error('A rule failed.');

        await expect(
          storage.transaction((stores) =>
            changeEverything(stores, () => Promise.reject(ruleBroken)),
          ),
        ).rejects.toBe(ruleBroken);

        expect(await readEverything(reopen())).toEqual({
          tasks: [before.task],
          windows: [before.window],
          schedules: [before.schedule],
        });
      });

      it('stores nothing when a storage call fails midway, and rejects with a PersistenceError', async () => {
        const { storage, reopen } = createHarness();
        const before = await seed(storage);

        await expect(
          storage.transaction((stores) =>
            changeEverything(stores, () => stores.schedules.putAll([unstorableSchedule])),
          ),
        ).rejects.toBeInstanceOf(PersistenceError);

        expect(await readEverything(reopen())).toEqual({
          tasks: [before.task],
          windows: [before.window],
          schedules: [before.schedule],
        });
      });

      it('rejects a write in a read unit of work with a PersistenceError, storing nothing', async () => {
        const { storage, reopen } = createHarness();
        const before = await seed(storage);

        await expect(
          storage.transaction(
            ({ tasks }) => tasks.put(task('b', '2026-12-02T09:00:00.000Z')),
            'read',
          ),
        ).rejects.toBeInstanceOf(PersistenceError);

        expect((await readEverything(reopen())).tasks).toEqual([before.task]);
      });

      it('applies overlapping units of work one after the other, losing neither', async () => {
        const { storage, reopen } = createHarness();
        await storage.transaction(async ({ tasks }) => {
          await tasks.put(task('a', '2026-12-01T09:00:00.000Z'));
          await tasks.put(task('b', '2026-12-02T09:00:00.000Z'));
          await tasks.put(task('c', '2026-12-03T09:00:00.000Z'));
        });

        await Promise.all([
          storage.transaction(({ tasks }) => tasks.delete('a')),
          storage.transaction(({ tasks }) => tasks.delete('b')),
        ]);

        expect(
          (await reopen().transaction(({ tasks }) => tasks.getAll(), 'read')).map(({ id }) => id),
        ).toEqual(['c']);
      });

      it('rejects every read and write with a PersistenceError when storage fails', async () => {
        const { storage, breakStorage } = createHarness();
        await seed(storage);
        breakStorage();

        const calls: ((stores: PlanStores) => Promise<unknown>)[] = [
          ({ tasks }) => tasks.getAll(),
          ({ tasks }) => tasks.getById('a'),
          ({ tasks }) => tasks.put(task('b', '2026-12-02T09:00:00.000Z')),
          ({ tasks }) => tasks.delete('a'),
          ({ windows }) => windows.getByDate('2026-12-03'),
          ({ windows }) => windows.getById('w'),
          ({ windows }) => windows.put(availabilityWindow('v', '2026-12-03', '13:00', '14:00')),
          ({ windows }) => windows.delete('w'),
          ({ schedules }) => schedules.getAll(),
          ({ schedules }) => schedules.getFromDate('2026-12-03'),
          ({ schedules }) => schedules.putAll([schedule('2026-12-04')]),
        ];
        for (const call of calls) {
          await expect(storage.transaction(call)).rejects.toBeInstanceOf(PersistenceError);
        }
      });
    });
  });
}
