import type { PlanRecords } from '@/domain/scheduling/viewDailySchedule';
import { applyCommitted, EMPTY_RECORDS, type Committed } from './records';

/** What callers read: the held records, readiness, and the last failure. */
export interface PlanSnapshot {
  /** Every task, availability window and daily schedule, as storage last confirmed them. */
  records: PlanRecords;
  /** True until the start-up load succeeded or failed. */
  isLoading: boolean;
  /** True once the start-up load succeeded; every operation is refused until then. */
  isReady: boolean;
  /** The last storage failure, with a user-facing message; null when none. */
  error: Error | null;
}

/** The held snapshot, its subscribers, and the only ways it changes. */
export interface PlanState {
  getSnapshot(): PlanSnapshot;
  /** Calls `listener` after every change; returns the unsubscribe function. */
  subscribe(listener: () => void): () => void;
  /** Holds the start-up load and opens the gate. */
  loaded(records: PlanRecords): void;
  /** Ends the start-up load without opening the gate, and sets `error`. */
  loadFailed(message: string): void;
  /** Applies what storage confirmed and clears `error`. */
  commit(committed: Committed): void;
  /** Sets `error` and leaves the records as they are. */
  fail(message: string): void;
  dismissError(): void;
}

export function createPlanState(): PlanState {
  let snapshot: PlanSnapshot = {
    records: EMPTY_RECORDS,
    isLoading: true,
    isReady: false,
    error: null,
  };
  const listeners = new Set<() => void>();

  // A new snapshot object per change, so `useSyncExternalStore` sees it.
  function update(change: Partial<PlanSnapshot>) {
    snapshot = { ...snapshot, ...change };
    for (const listener of [...listeners]) listener();
  }

  return {
    getSnapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    loaded: (records) => update({ records, isLoading: false, isReady: true, error: null }),
    loadFailed: (message) => update({ isLoading: false, error: new Error(message) }),
    commit: (committed) =>
      update({ records: applyCommitted(snapshot.records, committed), error: null }),
    fail: (message) => update({ error: new Error(message) }),
    dismissError() {
      if (snapshot.error !== null) update({ error: null });
    },
  };
}
