import { describe, expect, it } from 'vitest';
import { clipWindowsToNow } from './clipWindowsToNow';

const today = '2026-12-03';

function window(startTime: string, endTime: string) {
  return { startTime, endTime };
}

const morning = window('09:00', '12:00');
const afternoon = window('14:00', '17:00');

/** `start-end` for each window, to read the result at a glance. */
function describeWindows(windows: { startTime: string; endTime: string }[]) {
  return windows.map((w) => `${w.startTime}-${w.endTime}`);
}

describe('clipWindowsToNow: today', () => {
  it('starts a window that is under way at now, rounded up to the next 5 minutes', () => {
    const now = new Date(2026, 11, 3, 14, 2);

    expect(describeWindows(clipWindowsToNow([morning, afternoon], today, now))).toEqual([
      '14:05-17:00',
    ]);
  });

  it('keeps a later window whole when now falls between windows', () => {
    const now = new Date(2026, 11, 3, 12, 31);

    expect(describeWindows(clipWindowsToNow([morning, afternoon], today, now))).toEqual([
      '14:00-17:00',
    ]);
  });

  it('leaves no window after the last one has ended', () => {
    const now = new Date(2026, 11, 3, 17, 0);

    expect(clipWindowsToNow([morning, afternoon], today, now)).toEqual([]);
  });

  it('does not round up a time exactly on a 5-minute mark', () => {
    const now = new Date(2026, 11, 3, 10, 15);

    expect(describeWindows(clipWindowsToNow([morning], today, now))).toEqual(['10:15-12:00']);
  });

  it('rounds up a time seconds past a 5-minute mark', () => {
    const now = new Date(2026, 11, 3, 10, 15, 1);

    expect(describeWindows(clipWindowsToNow([morning], today, now))).toEqual(['10:20-12:00']);
  });

  it('drops a window that rounding leaves without time', () => {
    const now = new Date(2026, 11, 3, 11, 56);

    expect(clipWindowsToNow([morning], today, now)).toEqual([]);
  });

  it('drops every window when rounding reaches midnight', () => {
    const now = new Date(2026, 11, 3, 23, 58);

    expect(clipWindowsToNow([window('22:00', '23:59')], today, now)).toEqual([]);
  });
});

describe('clipWindowsToNow: other dates', () => {
  it('leaves the windows of another date as they are', () => {
    const now = new Date(2026, 11, 3, 14, 2);
    const windows = [morning, afternoon];

    expect(clipWindowsToNow(windows, '2026-12-04', now)).toEqual(windows);
    expect(clipWindowsToNow(windows, '2026-12-02', now)).toEqual(windows);
  });
});
