import { describe, expect, it } from 'vitest';
import { compareWindowsByStart } from './compareWindowsByStart';

const span = (startTime: string, endTime: string) => ({ startTime, endTime });

describe('compareWindowsByStart', () => {
  it('orders windows earliest start first, then earliest end', () => {
    const windows = [
      span('14:00', '16:00'),
      span('09:00', '12:00'),
      span('09:00', '10:00'),
      span('00:00', '23:59'),
    ];

    expect(windows.sort(compareWindowsByStart)).toEqual([
      span('00:00', '23:59'),
      span('09:00', '10:00'),
      span('09:00', '12:00'),
      span('14:00', '16:00'),
    ]);
  });

  it('treats windows with the same times as equal', () => {
    expect(compareWindowsByStart(span('09:00', '10:00'), span('09:00', '10:00'))).toBe(0);
  });
});
