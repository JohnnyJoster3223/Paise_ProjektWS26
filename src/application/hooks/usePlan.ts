import { useContext } from 'react';
import { PlanContext, type PlanContextValue, type UsePlanResult } from '../context/PlanContext';

export type { PlanOperations, UsePlanResult } from '../context/PlanContext';
export type {
  AddWindowOutcome,
  CompleteTaskOutcome,
  DeleteTaskOutcome,
  GenerateOutcome,
  RemoveWindowOutcome,
  SaveTaskOutcome,
} from '../plan';

/** The context value; throws outside a `PlanProvider`. */
export function usePlanContext(hook: string): PlanContextValue {
  const value = useContext(PlanContext);
  if (value === null) {
    throw new Error(`${hook} must be used inside a PlanProvider.`);
  }
  return value;
}

/** Tasks, windows, readiness, the last error, `today`, and every Plan operation. */
export function usePlan(): UsePlanResult {
  return usePlanContext('usePlan').state;
}
