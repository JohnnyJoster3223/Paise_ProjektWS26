/**
 * A storage operation failed (quota exceeded, I/O error, aborted transaction).
 * Storage adapters translate every storage exception into this type at the seam
 * (ADR-0002, Decision 5); the original exception is kept as `cause`.
 */
export class PersistenceError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = 'PersistenceError';
  }
}
