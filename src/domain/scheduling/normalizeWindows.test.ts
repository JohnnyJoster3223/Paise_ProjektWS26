import { describe, expect, it } from 'vitest';
import { normalizeWindows } from './normalizeWindows';

function window(startTime: string, endTime: string) {
  return { startTime, endTime };
}

describe('normalizeWindows', () => {
  it('returns disjoint intervals in minutes, earliest first', () => {
    expect(normalizeWindows([window('14:00', '15:00'), window('09:00', '10:00')])).toEqual([
      { start: 540, end: 600 },
      { start: 840, end: 900 },
    ]);
  });

  it('merges overlapping windows', () => {
    expect(normalizeWindows([window('10:30', '12:00'), window('09:00', '11:00')])).toEqual([
      { start: 540, end: 720 },
    ]);
  });

  it('merges windows that touch', () => {
    expect(normalizeWindows([window('09:00', '10:00'), window('10:00', '11:00')])).toEqual([
      { start: 540, end: 660 },
    ]);
  });

  it('merges a window contained in another one', () => {
    expect(normalizeWindows([window('09:00', '17:00'), window('10:00', '11:00')])).toEqual([
      { start: 540, end: 1020 },
    ]);
  });

  it('drops windows that end at or before they start', () => {
    expect(
      normalizeWindows([
        window('14:00', '12:00'),
        window('08:00', '08:00'),
        window('09:00', '10:00'),
      ]),
    ).toEqual([{ start: 540, end: 600 }]);
  });

  it('returns nothing when there are no windows', () => {
    expect(normalizeWindows([])).toEqual([]);
  });
});
