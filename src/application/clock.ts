/** Returns the current instant. Injected into providers so tests can fix the time. */
export type Clock = () => Date;

/**
 * The only place that reads the system time (docs/implementation.md §2.7).
 * Everything else receives a `Clock` or a `now: Date`.
 */
export const systemClock: Clock = () => new Date();
