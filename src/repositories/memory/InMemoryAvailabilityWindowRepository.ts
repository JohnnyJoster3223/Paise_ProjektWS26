import { compareWindowsByStart } from '@/domain/availability/compareWindowsByStart';
import type { AvailabilityWindowRecord } from '@/domain/models/availabilityWindow';
import { PersistenceError } from '../errors';
import type { AvailabilityWindowRepository } from '../interfaces';

export interface InMemoryAvailabilityWindowRepositoryOptions {
  /** Records the repository starts with. */
  windows?: AvailabilityWindowRecord[];
  /** Reject every read with a `PersistenceError`. */
  failReads?: boolean;
  /** Reject every write with a `PersistenceError`, leaving the stored records untouched. */
  failWrites?: boolean;
}

/**
 * Availability window repository held in memory, for tests. Records are copied
 * on the way in and out, like real storage. `failReads` / `failWrites` can be
 * switched at any time to simulate storage failures (NFR-04).
 */
export class InMemoryAvailabilityWindowRepository implements AvailabilityWindowRepository {
  failReads: boolean;
  failWrites: boolean;
  private readonly windows = new Map<string, AvailabilityWindowRecord>();

  constructor(options: InMemoryAvailabilityWindowRepositoryOptions = {}) {
    this.failReads = options.failReads ?? false;
    this.failWrites = options.failWrites ?? false;
    for (const window of options.windows ?? []) {
      this.windows.set(window.id, structuredClone(window));
    }
  }

  async getByDate(date: string): Promise<AvailabilityWindowRecord[]> {
    if (this.failReads) {
      throw new PersistenceError('Simulated read failure.');
    }
    return [...this.windows.values()]
      .filter((window) => window.date === date)
      .sort(compareWindowsByStart)
      .map((window) => structuredClone(window));
  }

  async save(window: AvailabilityWindowRecord): Promise<void> {
    if (this.failWrites) {
      throw new PersistenceError('Simulated write failure.');
    }
    this.windows.set(window.id, structuredClone(window));
  }

  async delete(id: string): Promise<void> {
    if (this.failWrites) {
      throw new PersistenceError('Simulated write failure.');
    }
    this.windows.delete(id);
  }
}
