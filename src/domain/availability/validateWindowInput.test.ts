import { describe, expect, it } from 'vitest';
import { validateWindowInput } from './validateWindowInput';

describe('validateWindowInput', () => {
  it('accepts a window whose end is later than its start', () => {
    expect(validateWindowInput({ startTime: '09:00', endTime: '12:30' })).toEqual({
      ok: true,
      value: { startTime: '09:00', endTime: '12:30' },
    });
  });

  it.each([
    ['09:00', '09:00'],
    ['12:30', '09:00'],
  ])('rejects %s–%s because the end is not later than the start', (startTime, endTime) => {
    expect(validateWindowInput({ startTime, endTime })).toEqual({
      ok: false,
      errors: { endTime: 'The end time must be later than the start time.' },
    });
  });

  it('accepts the first and last minute of the day, trimmed', () => {
    expect(validateWindowInput({ startTime: ' 00:00', endTime: '23:59 ' })).toEqual({
      ok: true,
      value: { startTime: '00:00', endTime: '23:59' },
    });
  });

  it.each(['', '9:00', '09:5', '24:00', '12:60', '09:00:00', 'noon', '-1:00'])(
    'rejects %j as not a 24-hour HH:mm time',
    (time) => {
      expect(validateWindowInput({ startTime: time, endTime: '23:00' })).toEqual({
        ok: false,
        errors: { startTime: 'Enter the start time as HH:mm (24-hour).' },
      });
      expect(validateWindowInput({ startTime: '08:00', endTime: time })).toEqual({
        ok: false,
        errors: { endTime: 'Enter the end time as HH:mm (24-hour).' },
      });
    },
  );

  it('reports both fields when neither is a valid time', () => {
    expect(validateWindowInput({ startTime: '', endTime: '' })).toEqual({
      ok: false,
      errors: {
        startTime: 'Enter the start time as HH:mm (24-hour).',
        endTime: 'Enter the end time as HH:mm (24-hour).',
      },
    });
  });
});
