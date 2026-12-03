/** A task's optional importance level; absent means "None" (ranked as Medium). */
export type ImportanceLevel = 'LOW' | 'MEDIUM' | 'HIGH';

/** A task as stored (ADR-0002, amended in docs/implementation.md §2.1–2.2). */
export interface TaskRecord {
  id: string;
  title: string;
  description?: string;
  durationMinutes: number;
  /** ISO 8601 datetime: the end of the entered deadline date, local time. */
  deadline?: string;
  importance?: ImportanceLevel;
  isCompleted: boolean;
  /** ISO 8601 UTC. */
  createdAt: string;
  /** ISO 8601 UTC. */
  updatedAt: string;
}
