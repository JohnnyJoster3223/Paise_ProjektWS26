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

const TESTS = 'src/**/*.test.{ts,tsx}';

// The Plan module's folder; only its entry point is importable from outside.
const PLAN_MODULE = 'src/application/plan';

// Storage boundary for the Presentation and Application tiers: only the
// composition root (src/main.tsx) picks the Dexie adapters.
const storageRestrictions = (subject, extraPatterns) => ({
  patterns: [
    {
      regex: '^dexie(/|$)',
      message: `${subject} never import Dexie; storage goes through the Repository Seam.`,
    },
    {
      regex: '(^|/)repositories/dexie(/|$)',
      message: `${subject} never import the Dexie adapters; only src/main.tsx wires them in.`,
    },
    ...extraPatterns,
  ],
});

export default defineConfig([
  globalIgnores(['dist', 'coverage', '.claude']),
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
    ignores: [TESTS],
    rules: {
      'no-restricted-imports': [
        'error',
        storageRestrictions('Presentation components', [
          {
            regex: '(^|/)repositories(/|$)',
            message:
              'The Presentation tier never imports the Persistence tier; use the Application tier hooks.',
          },
        ]),
      ],
    },
  },
  {
    // Application: depends on the repository contracts, never on an implementation.
    files: ['src/application/**/*.{ts,tsx}'],
    ignores: [TESTS],
    rules: {
      'no-restricted-imports': [
        'error',
        storageRestrictions('Application modules', [
          {
            regex: '(^|/)repositories/memory(/|$)',
            message:
              'The in-memory repositories are for tests; the Application tier uses the contract in repositories/planStorage.',
          },
        ]),
      ],
    },
  },
  {
    // Presentation and Application tests may wire in the in-memory repositories.
    files: ['src/components/**/*.test.{ts,tsx}', 'src/application/**/*.test.{ts,tsx}'],
    rules: { 'no-restricted-imports': ['error', storageRestrictions('Tests', [])] },
  },
  {
    // The Plan module's one interleaving test (#47) runs on the Dexie adapter:
    // the overwrite it guards against needs real IndexedDB transactions.
    files: [`${PLAN_MODULE}/planOnDexie.test.ts`],
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: [storageRestrictions('Tests', []).patterns[0]] },
      ],
    },
  },
  {
    // The Plan module's internals stay behind its entry point (#43). A separate
    // rule from `no-restricted-imports`, so this block may overlap the tier
    // blocks above without replacing their options.
    files: ['src/**/*.{ts,tsx}'],
    ignores: [`${PLAN_MODULE}/**`],
    rules: {
      '@typescript-eslint/no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              // Any path into the folder (`@/application/plan/x`, or `../plan/x`
              // from a sibling Application folder), except the entry point
              // itself (`@/application/plan`, `.../plan/index`).
              regex: '((^|/)application/|^(\.\./)+)plan/(?!index$)',
              message: 'Import the Plan module only through its entry point, @/application/plan.',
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
