import { describe, expect, it } from 'vitest';

// Every domain file sits beside its test (AGENTS.md, Code map). Vite's glob
// lists the files without importing them, so this test needs no Node import.
// `models/` holds plain type declarations and needs no test.
const domainFiles = Object.keys(import.meta.glob(['./**/*.ts', '!./**/*.test.ts', '!./models/**']));
const testFiles = new Set(Object.keys(import.meta.glob('./**/*.test.ts')));

describe('Domain Core', () => {
  it('finds the domain files to check', () => {
    expect(domainFiles.length).toBeGreaterThan(0);
  });

  it('has a <name>.test.ts beside every domain file', () => {
    const untested = domainFiles.filter(
      (file) => !testFiles.has(file.replace(/\.ts$/, '.test.ts')),
    );
    expect(untested, 'domain files without a test beside them').toEqual([]);
  });
});
