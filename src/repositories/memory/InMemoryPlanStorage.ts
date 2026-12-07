import type { AvailabilityWindowRecord } from '@/domain/models/availabilityWindow';
import type { DailyScheduleRecord } from '@/domain/models/dailySchedule';
import type { TaskRecord } from '@/domain/models/task';
import { PersistenceError } from '../errors';
import type { PlanStorage, PlanStores, TransactionMode } from '../planStorage';
import { byCreatedAt, byWindowDateAndStart, byWindowStart } from '../recordOrder';

interface Records {
  tasks: Map<string, TaskRecord>;
  windows: Map<string, AvailabilityWindowRecord>;
  schedules: Map<string, DailyScheduleRecord>;
}

export interface InMemoryPlanStorageOptions {
  /** Records the storage starts with. */
  tasks?: TaskRecord[];
  windows?: AvailabilityWindowRecord[];
  schedules?: DailyScheduleRecord[];
  /** Reject every read with a `PersistenceError`. */
  failReads?: boolean;
  /** Reject every write with a `PersistenceError`. */
  failWrites?: boolean;
}

/**
 * `PlanStorage` held in memory, for tests. A unit of work runs against copies
 * of the records, which replace the stored ones only when it succeeds, so a
 * failure is a real rollback. Units of work run one at a time, like IndexedDB
 * read-write transactions over the same stores. Records are copied on the way
 * in and out, like real storage. `failReads` / `failWrites` can be switched at
 * any time to simulate storage failures (NFR-04).
 */
export class InMemoryPlanStorage implements PlanStorage {
  failReads: boolean;
  failWrites: boolean;
  private records: Records;
  private queue: Promise<unknown> = Promise.resolve();

  constructor(options: InMemoryPlanStorageOptions = {}) {
    this.failReads = options.failReads ?? false;
    this.failWrites = options.failWrites ?? false;
    this.records = {
      tasks: keyed(options.tasks ?? [], (task) => task.id),
      windows: keyed(options.windows ?? [], (window) => window.id),
      schedules: keyed(options.schedules ?? [], (schedule) => schedule.date),
    };
  }

  transaction<T>(
    work: (stores: PlanStores) => Promise<T>,
    mode: TransactionMode = 'write',
  ): Promise<T> {
    const run = this.queue.then(async () => {
      const draft: Records = {
        tasks: new Map(this.records.tasks),
        windows: new Map(this.records.windows),
        schedules: new Map(this.records.schedules),
      };
      const result = await work(this.storesOver(draft, mode));
      this.records = draft;
      return result;
    });
    this.queue = run.catch(() => undefined);
    return run;
  }

  private storesOver(records: Records, mode: TransactionMode): PlanStores {
    const read = <R>(produce: () => R) => this.read(produce);
    const write = (change: () => void) => this.write(mode, change);
    return {
      tasks: {
        getAll: () => read(() => [...records.tasks.values()].sort(byCreatedAt)),
        getById: (id) => read(() => records.tasks.get(id)),
        put: (task) => write(() => records.tasks.set(storableKey(task.id), structuredClone(task))),
        delete: (id) => write(() => records.tasks.delete(id)),
      },
      windows: {
        getAll: () => read(() => [...records.windows.values()].sort(byWindowDateAndStart)),
        getByDate: (date) =>
          read(() =>
            [...records.windows.values()]
              .filter((window) => window.date === date)
              .sort(byWindowStart),
          ),
        getById: (id) => read(() => records.windows.get(id)),
        put: (availabilityWindow) =>
          write(() =>
            records.windows.set(
              storableKey(availabilityWindow.id),
              structuredClone(availabilityWindow),
            ),
          ),
        delete: (id) => write(() => records.windows.delete(id)),
      },
      schedules: {
        getAll: () => read(() => byDate([...records.schedules.values()])),
        getFromDate: (date) =>
          read(() =>
            byDate([...records.schedules.values()].filter((schedule) => schedule.date >= date)),
          ),
        putAll: (schedules) =>
          write(() => {
            for (const schedule of schedules) {
              records.schedules.set(storableKey(schedule.date), structuredClone(schedule));
            }
          }),
      },
    };
  }

  private async read<R>(produce: () => R): Promise<R> {
    if (this.failReads) {
      throw new PersistenceError('Simulated read failure.');
    }
    return structuredClone(produce());
  }

  private async write(mode: TransactionMode, change: () => void): Promise<void> {
    if (mode === 'read') {
      throw new PersistenceError('Could not write in a read-only transaction.');
    }
    if (this.failWrites) {
      throw new PersistenceError('Simulated write failure.');
    }
    change();
  }
}

function keyed<R>(records: R[], keyOf: (record: R) => string): Map<string, R> {
  return new Map(records.map((record) => [keyOf(record), structuredClone(record)]));
}

/** Rejects a record without a key, as IndexedDB does. */
function storableKey(key: unknown): string {
  if (typeof key !== 'string') {
    throw new PersistenceError('Could not store a record without a key.');
  }
  return key;
}

/** Earliest date first; `YYYY-MM-DD` strings sort like the dates they name. */
function byDate(schedules: DailyScheduleRecord[]): DailyScheduleRecord[] {
  return schedules.sort((a, b) => a.date.localeCompare(b.date));
}
