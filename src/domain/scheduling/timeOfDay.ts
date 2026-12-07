/** Minutes from midnight of a 24-hour `HH:mm` time (ADR-0003, "Integer Minutes Representation"). */
export function toMinutes(time: string): number {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

/** The zero-padded 24-hour `HH:mm` text for minutes from midnight. */
export function toTimeString(minutes: number): string {
  const hours = String(Math.floor(minutes / 60)).padStart(2, '0');
  const rest = String(minutes % 60).padStart(2, '0');
  return `${hours}:${rest}`;
}
