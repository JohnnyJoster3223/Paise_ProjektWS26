import { useContext } from 'react';
import { TasksContext, type UseTasksResult } from '../context/TasksContext';

export type {
  CompleteTaskResult,
  DeleteTaskResult,
  SaveTaskResult,
  UseTasksResult,
} from '../context/TasksContext';

/** The tasks state and its actions. Must be used inside a `TasksProvider`. */
export function useTasks(): UseTasksResult {
  const state = useContext(TasksContext);
  if (state === null) {
    throw new Error('useTasks must be used inside a TasksProvider.');
  }
  return state;
}
