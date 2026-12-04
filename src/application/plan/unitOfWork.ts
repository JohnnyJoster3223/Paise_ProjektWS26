import type { PlanStorage, PlanStores } from '@/repositories/planStorage';
import type { Clock } from '../clock';
import type { PlanState } from './planState';
import type { Committed } from './records';

/** The internal seam the operation files receive. */
export interface OperationContext {
  storage: PlanStorage;
  clock: Clock;
  state: PlanState;
}

/** What a unit of work resolves to: its result and the records it stored. */
export type UnitOfWorkResult<T> = { result: T; committed: Committed };

export type WriteOutcome<T> = { ok: true; result: T } | { ok: false };

/**
 * Runs `work` in one storage transaction. Memory follows commits: what it
 * stored is applied once the transaction resolves, in resolution order, with
 * no write queue. A failure leaves memory unchanged and sets `error` to
 * `failedMessage` (NFR-04). `work` must await only its stores' calls, so it
 * receives anything else (such as `now`) read beforehand.
 */
export async function write<T>(
  { storage, state }: OperationContext,
  failedMessage: string,
  work: (stores: PlanStores) => Promise<UnitOfWorkResult<T>>,
): Promise<WriteOutcome<T>> {
  let stored: UnitOfWorkResult<T>;
  try {
    stored = await storage.transaction(work);
  } catch {
    state.fail(failedMessage);
    return { ok: false };
  }
  state.commit(stored.committed);
  return { ok: true, result: stored.result };
}

/** True once the start-up load succeeded; every operation is refused until then. */
export function isReady({ state }: OperationContext): boolean {
  return state.getSnapshot().isReady;
}
