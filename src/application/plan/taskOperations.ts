import type { TaskRecord } from '@/domain/models/task';
import {
  removeTaskFromSchedules,
  schedulesAfterTaskEdit,
} from '@/domain/scheduling/scheduleConsistency';
import { editTask } from '@/domain/tasks/editTask';
import { newTask } from '@/domain/tasks/newTask';
import { setTaskCompletion } from '@/domain/tasks/setTaskCompletion';
import { validateTaskInput, type TaskInput } from '@/domain/tasks/validateTaskInput';
import {
  FAILED,
  MESSAGES,
  type CompleteTaskOutcome,
  type DeleteTaskOutcome,
  type SaveTaskOutcome,
} from './outcomes';
import { isReady, write, type OperationContext } from './unitOfWork';

export interface TaskOperations {
  /** Validates and stores a new task, stamped by the clock. */
  createTask(input: TaskInput): Promise<SaveTaskOutcome>;
  /** Validates and stores changes to a task; a changed duration takes it out of every schedule holding it. */
  updateTask(id: string, input: TaskInput): Promise<SaveTaskOutcome>;
  /** Deletes a task and takes it out of every schedule (FR-TM-03). */
  deleteTask(id: string): Promise<DeleteTaskOutcome>;
  /** Marks an unfinished task completed. */
  completeTask(id: string): Promise<CompleteTaskOutcome>;
  /** Marks a completed task unfinished again (undo). */
  markTaskUnfinished(id: string): Promise<CompleteTaskOutcome>;
}

export function taskOperations(context: OperationContext): TaskOperations {
  const heldTask = (id: string) =>
    context.state.getSnapshot().records.tasks.find((task) => task.id === id);

  /** Stores the changed version of the stored task, with the schedules the change rewrites. */
  async function saveChanged(id: string, change: (stored: TaskRecord) => TaskRecord) {
    const outcome = await write(context, MESSAGES.saveTaskFailed, async ({ tasks, schedules }) => {
      const stored = await tasks.getById(id);
      // Deleted by a transaction that resolved first: nothing to save.
      if (stored === undefined) throw new Error(`Task ${id} no longer exists.`);
      const changed = change(stored);
      const rewritten = schedulesAfterTaskEdit(await schedules.getAll(), stored, changed);
      await tasks.put(changed);
      await schedules.putAll(rewritten);
      return { result: changed, committed: { tasks: [changed], schedules: rewritten } };
    });
    return outcome.ok && outcome.result !== undefined
      ? ({ status: 'saved', task: outcome.result } as const)
      : FAILED;
  }

  async function saveCompletion(id: string, isCompleted: boolean): Promise<CompleteTaskOutcome> {
    const current = heldTask(id);
    if (!isReady(context) || current === undefined) return FAILED;
    // A view that was out of date asked for the state the task already has.
    if (current.isCompleted === isCompleted) return { status: 'saved', task: current };
    const now = context.clock();
    return saveChanged(id, (stored) => setTaskCompletion(stored, isCompleted, now));
  }

  return {
    async createTask(input) {
      if (!isReady(context)) return FAILED;
      const validation = validateTaskInput(input);
      if (!validation.ok) return { status: 'invalid', errors: validation.errors };
      const task = newTask(validation.value, crypto.randomUUID(), context.clock());
      const outcome = await write(context, MESSAGES.saveTaskFailed, async ({ tasks }) => {
        await tasks.put(task);
        return { result: task, committed: { tasks: [task] } };
      });
      return outcome.ok ? { status: 'saved', task } : FAILED;
    },

    async updateTask(id, input) {
      if (!isReady(context) || heldTask(id) === undefined) return FAILED;
      const validation = validateTaskInput(input);
      if (!validation.ok) return { status: 'invalid', errors: validation.errors };
      const now = context.clock();
      return saveChanged(id, (stored) => editTask(stored, validation.value, now));
    },

    async deleteTask(id) {
      if (!isReady(context)) return FAILED;
      const outcome = await write(
        context,
        MESSAGES.deleteTaskFailed,
        async ({ tasks, schedules }) => {
          const rewritten = removeTaskFromSchedules(await schedules.getAll(), id);
          await tasks.delete(id);
          await schedules.putAll(rewritten);
          return { result: undefined, committed: { deletedTaskIds: [id], schedules: rewritten } };
        },
      );
      return outcome.ok ? { status: 'deleted' } : FAILED;
    },

    completeTask: (id) => saveCompletion(id, true),
    markTaskUnfinished: (id) => saveCompletion(id, false),
  };
}
