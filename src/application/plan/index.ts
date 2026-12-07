// The Plan module's only entry point: code outside this folder imports from
// here and nowhere else (enforced by ESLint).
export { createPlan, type Plan, type PlanOptions } from './createPlan';
export type { PlanSnapshot } from './planState';
export type {
  AddWindowOutcome,
  CompleteTaskOutcome,
  DeleteTaskOutcome,
  GenerateOutcome,
  RemoveWindowOutcome,
  SaveTaskOutcome,
} from './outcomes';
export type { AddWindowInput } from './windowOperations';
