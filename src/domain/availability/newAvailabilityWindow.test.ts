import { describe, expect, it } from 'vitest';
import { newAvailabilityWindow } from './newAvailabilityWindow';

describe('newAvailabilityWindow', () => {
  it('creates a window on the given date from validated times', () => {
    expect(
      newAvailabilityWindow({ startTime: '09:00', endTime: '12:30' }, 'window-1', '2026-12-03'),
    ).toEqual({ id: 'window-1', date: '2026-12-03', startTime: '09:00', endTime: '12:30' });
  });
});
