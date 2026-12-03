import { PersistenceError } from '../errors';

/** Runs a storage operation and turns any exception into a `PersistenceError`. */
export async function translateErrors<T>(action: string, operation: () => Promise<T>): Promise<T> {
  try {
    return await operation();
  } catch (cause) {
    throw new PersistenceError(`Could not ${action}.`, { cause });
  }
}
