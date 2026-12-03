import { describe, expect, it } from 'vitest';
import { toMinutes, toTimeString } from './timeOfDay';

describe('timeOfDay', () => {
  it('reads an HH:mm time as minutes from midnight', () => {
    expect(toMinutes('00:00')).toBe(0);
    expect(toMinutes('09:30')).toBe(570);
    expect(toMinutes('23:59')).toBe(1439);
  });

  it('writes minutes from midnight as a zero-padded HH:mm time', () => {
    expect(toTimeString(0)).toBe('00:00');
    expect(toTimeString(65)).toBe('01:05');
    expect(toTimeString(1439)).toBe('23:59');
  });
});
