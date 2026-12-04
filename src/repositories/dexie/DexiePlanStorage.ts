import { PersistenceError } from '../errors';
import type { PlanStorage, PlanStores, TransactionMode } from '../planStorage';
import { byWindowDateAndStart, byWindowStart } from '../recordOrder';
import type { SmartTaskManagerDb } from './db';
import { translateErrors } from './translateErrors';

/** `PlanStorage` backed by IndexedDB through Dexie. */
export class DexiePlanStorage implements PlanStorage {
  private readonly db: SmartTaskManagerDb;
  private readonly stores: PlanStores;

  constructor(db: SmartTaskManagerDb) {
    this.db = db;
    // Thin views over the tables: inside `transaction`, each call joins the
    // current transaction automatically.
    this.stores = {
      tasks: {
        getAll: () =>
          translateErrors('read the tasks', () => db.tasks.orderBy('createdAt').toArray()),
        getById: (id) => translateErrors('read the task', () => db.tasks.get(id)),
        put: (task) =>
          translateErrors('save the task', async () => {
            await db.tasks.put(task);
          }),
        delete: (id) => translateErrors('delete the task', () => db.tasks.delete(id)),
      },
      windows: {
        getAll: () =>
          translateErrors('read the availability windows', async () =>
            (await db.availabilityWindows.toArray()).sort(byWindowDateAndStart),
          ),
        getByDate: (date) =>
          translateErrors('read the availability windows', async () =>
            (await db.availabilityWindows.where('date').equals(date).toArray()).sort(byWindowStart),
          ),
        getById: (id) =>
          translateErrors('read the availability window', () => db.availabilityWindows.get(id)),
        put: (availabilityWindow) =>
          translateErrors('save the availability window', async () => {
            await db.availabilityWindows.put(availabilityWindow);
          }),
        delete: (id) =>
          translateErrors('delete the availability window', () =>
            db.availabilityWindows.delete(id),
          ),
      },
      schedules: {
        getAll: () =>
          translateErrors('read the daily schedules', () => db.dailySchedules.toArray()),
        getFromDate: (date) =>
          translateErrors('read the daily schedules', () =>
            db.dailySchedules.where('date').aboveOrEqual(date).toArray(),
          ),
        putAll: (schedules) =>
          translateErrors('save the daily schedules', async () => {
            await db.dailySchedules.bulkPut(schedules);
          }),
      },
    };
  }

  async transaction<T>(
    work: (stores: PlanStores) => Promise<T>,
    mode: TransactionMode = 'write',
  ): Promise<T> {
    const { db } = this;
    // Store calls already reject with a `PersistenceError`; what `work` throws
    // passes through unchanged. Anything else (opening or committing the
    // transaction) is a storage failure too.
    let thrownByWork: { error: unknown } | undefined;
    try {
      return await db.transaction(
        mode === 'read' ? 'r' : 'rw',
        db.tasks,
        db.availabilityWindows,
        db.dailySchedules,
        async () => {
          try {
            return await work(this.stores);
          } catch (error) {
            thrownByWork = { error };
            throw error;
          }
        },
      );
    } catch (error) {
      if (thrownByWork !== undefined && thrownByWork.error === error) {
        throw error;
      }
      throw new PersistenceError('Could not complete the storage transaction.', { cause: error });
    }
  }
}
