import { describe, expect, it } from 'vitest';
import { emptyTaskInput, validateTaskInput, type TaskInput } from './validateTaskInput';

const valid: TaskInput = { title: 'Write report', description: '', durationMinutes: '30' };

describe('validateTaskInput: title', () => {
  it('accepts a title and trims surrounding whitespace', () => {
    const result = validateTaskInput({ ...valid, title: '  Write report  ' });

    expect(result).toEqual({
      ok: true,
      value: { title: 'Write report', durationMinutes: 30 },
    });
  });

  it.each(['', '   ', '\t\n'])('rejects a title that is empty after trimming (%j)', (title) => {
    const result = validateTaskInput({ ...valid, title });

    expect(result).toEqual({ ok: false, errors: { title: 'Enter a title.' } });
  });

  it('accepts a title of exactly 200 characters', () => {
    const title = 'a'.repeat(200);

    expect(validateTaskInput({ ...valid, title })).toMatchObject({ ok: true, value: { title } });
  });

  it('rejects a title longer than 200 characters after trimming', () => {
    const result = validateTaskInput({ ...valid, title: ` ${'a'.repeat(201)} ` });

    expect(result).toEqual({
      ok: false,
      errors: { title: 'Keep the title to 200 characters or fewer.' },
    });
  });
});

describe('validateTaskInput: description', () => {
  it('treats an empty or whitespace-only description as absent', () => {
    const result = validateTaskInput({ ...valid, description: '   ' });

    expect(result).toEqual({ ok: true, value: { title: 'Write report', durationMinutes: 30 } });
  });

  it('keeps a description, trimmed', () => {
    const result = validateTaskInput({ ...valid, description: '  Chapter 2 only \n' });

    expect(result).toMatchObject({ ok: true, value: { description: 'Chapter 2 only' } });
  });

  it('accepts a description of exactly 2000 characters', () => {
    const description = 'd'.repeat(2000);

    expect(validateTaskInput({ ...valid, description })).toMatchObject({
      ok: true,
      value: { description },
    });
  });

  it('rejects a description longer than 2000 characters', () => {
    const result = validateTaskInput({ ...valid, description: 'd'.repeat(2001) });

    expect(result).toEqual({
      ok: false,
      errors: { description: 'Keep the description to 2000 characters or fewer.' },
    });
  });
});

describe('validateTaskInput: duration', () => {
  it('pre-fills new task input with a 30-minute duration', () => {
    expect(emptyTaskInput()).toEqual({ title: '', description: '', durationMinutes: '30' });
  });

  it.each([
    ['1', 1],
    ['1440', 1440],
    [' 45 ', 45],
  ])('accepts %j minutes', (durationMinutes, expected) => {
    expect(validateTaskInput({ ...valid, durationMinutes })).toMatchObject({
      ok: true,
      value: { durationMinutes: expected },
    });
  });

  it.each([
    ['0', 'Enter a duration of at least 1 minute.'],
    ['-5', 'Enter a duration of at least 1 minute.'],
    ['1441', 'Enter a duration of at most 1440 minutes (one day).'],
    ['1.5', 'Enter the duration in whole minutes.'],
    ['30.0', 'Enter the duration in whole minutes.'],
    ['abc', 'Enter the duration as a number of minutes.'],
    ['', 'Enter the duration as a number of minutes.'],
    ['1e2', 'Enter the duration as a number of minutes.'],
    ['0x1F', 'Enter the duration as a number of minutes.'],
  ])('rejects %j', (durationMinutes, message) => {
    expect(validateTaskInput({ ...valid, durationMinutes })).toEqual({
      ok: false,
      errors: { durationMinutes: message },
    });
  });

  it('reports every invalid field at once', () => {
    const result = validateTaskInput({ title: ' ', description: '', durationMinutes: '0' });

    expect(result).toEqual({
      ok: false,
      errors: {
        title: 'Enter a title.',
        durationMinutes: 'Enter a duration of at least 1 minute.',
      },
    });
  });
});
