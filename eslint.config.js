import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import { defineConfig, globalIgnores } from 'eslint/config';
import globals from 'globals';
import tseslint from 'typescript-eslint';

// Tier boundaries (ADR-0004). Each tier gets its own `no-restricted-imports`
// block; ESLint replaces a rule's options per matching block, so the blocks
// must not overlap.
const otherTiers = '(^|/)(application|components|repositories)(/|$)';

// Only the clock module may read the system time (docs/implementation.md §2.7).
const CLOCK_MODULE = 'src/application/clock.ts';
const systemTimeMessage = `Read the time through the injected clock (${CLOCK_MODULE}), never the system clock.`;

// Domain Core boundary. `extraAllowed` is a regex alternative (e.g. '|vitest$')
// for further permitted import paths.
const DOMAIN_TESTS = 'src/domain/**/*.test.{ts,tsx}';
const domainImportRestrictions = (extraAllowed) => ({
  patterns: [
    {
      // Anything that is neither a relative path nor `@/domain/...`.
      regex: `^(?![.]|@/domain(/|$)${extraAllowed})`,
      message:
        'The Domain Core imports nothing outside itself: no React, Dexie, or third-party package, and no other tier.',
    },
    {
      regex: otherTiers,
      message:
        'The Domain Core must not import the Application, Presentation, or Persistence tier.',
    },
  ],
});

export default defineConfig([
  globalIgnores(['dist', 'coverage']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      ecmaVersion: 2023,
      globals: globals.browser,
    },
  },
  {
    // shadcn/ui primitives export their variant helpers next to the component.
    files: ['src/components/ui/**/*.tsx'],
    rules: { 'react-refresh/only-export-components': 'off' },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: [CLOCK_MODULE],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: "CallExpression[callee.object.name='Date'][callee.property.name='now']",
          message: systemTimeMessage,
        },
        {
          selector: "NewExpression[callee.name='Date'][arguments.length=0]",
          message: systemTimeMessage,
        },
        {
          selector: "CallExpression[callee.name='Date']",
          message: systemTimeMessage,
        },
        // The same reads through `globalThis.Date` or `window.Date`.
        {
          selector: "MemberExpression[object.property.name='Date'][property.name='now']",
          message: systemTimeMessage,
        },
        {
          selector: "NewExpression[callee.property.name='Date'][arguments.length=0]",
          message: systemTimeMessage,
        },
      ],
    },
  },
  {
    // Domain Core: pure TypeScript, imports only from within the Domain Core.
    files: ['src/domain/**/*.{ts,tsx}'],
    ignores: [DOMAIN_TESTS],
    rules: { 'no-restricted-imports': ['error', domainImportRestrictions('')] },
  },
  {
    // Domain Core tests: the same boundary, plus the test runner.
    files: [DOMAIN_TESTS],
    rules: { 'no-restricted-imports': ['error', domainImportRestrictions('|vitest$')] },
  },
  {
    // Presentation: talks to storage only through the Application tier.
    files: ['src/components/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: '^dexie(/|$)',
              message: 'The Presentation tier never imports Dexie; use the Application tier hooks.',
            },
            {
              regex: '(^|/)repositories/dexie(/|$)',
              message:
                "The Presentation tier never imports the Persistence tier's adapters; use the Application tier hooks.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ['*.{js,ts}'],
    languageOptions: { globals: globals.node },
  },
  prettier,
]);
