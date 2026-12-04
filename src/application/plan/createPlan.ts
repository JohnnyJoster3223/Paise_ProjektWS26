import type { PlanStorage } from '@/repositories/planStorage';
import type { Clock } from '../clock';
import { MESSAGES } from './outcomes';
import { createPlanState, type PlanSnapshot } from './planState';
import { scheduleOperations, type ScheduleOperations } from './scheduleOperations';
import { taskOperations, type TaskOperations } from './taskOperations';
import { windowOperations, type WindowOperations } from './windowOperations';

/**
 * The Plan module: owns every task, availability window and daily schedule
 * and every write to them. Each write runs as one storage transaction, and
 * the held records change only once it commits (NFR-04).
 */
export interface Plan extends TaskOperations, WindowOperations, ScheduleOperations {
  /** The current snapshot; a new object after every change. */
  getSnapshot(): PlanSnapshot;
  /** Calls `listener` after every change; returns the unsubscribe function. */
  subscribe(listener: () => void): () => void;
  dismissError(): void;
  /** The clock the Plan was created with, so readers derive from the same time source. */
  readonly clock: Clock;
}

export interface PlanOptions {
  storage: PlanStorage;
  /** The only source of the current time (docs/implementation.md §2.7). */
  clock: Clock;
}

/** Creates the Plan module and starts loading every record in one read transaction. */
export function createPlan({ storage, clock }: PlanOptions): Plan {
  const state = createPlanState();

  storage
    .transaction(
      async ({ tasks, windows, schedules }) => ({
        tasks: await tasks.getAll(),
        windows: await windows.getAll(),
        schedules: await schedules.getAll(),
      }),
      'read',
    )
    .then(state.loaded, () => state.loadFailed(MESSAGES.loadFailed));

  return {
    getSnapshot: state.getSnapshot,
    subscribe: state.subscribe,
    dismissError: state.dismissError,
    clock,
    ...taskOperations({ storage, clock, state }),
    ...windowOperations({ storage, clock, state }),
    ...scheduleOperations({ storage, clock, state }),
  };
}
