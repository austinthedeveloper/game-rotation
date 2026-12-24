import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import ts from 'typescript-eslint';

export default defineConfig(
  globalIgnores(['dist', 'data', 'games', 'eslint.config.js']),
  js.configs.recommended,
  ts.configs.strictTypeChecked,
  ts.configs.stylisticTypeChecked,
  {
    languageOptions: { parserOptions: { projectService: true } },
    rules: {
      // `const { setup, ...rest } = level` is how a field is left out
      '@typescript-eslint/no-unused-vars': ['error', { ignoreRestSiblings: true, argsIgnorePattern: '^_' }],
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/switch-exhaustiveness-check': 'error',
      eqeqeq: 'error',
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
      '@typescript-eslint/restrict-plus-operands': ['error', { allowNumberAndString: true }],
      '@typescript-eslint/no-confusing-void-expression': 'off', // `return send(…)` ends a handler early
      '@typescript-eslint/no-misused-spread': 'off', // the text we take apart is plain letters and digits
      '@typescript-eslint/no-unnecessary-type-parameters': 'off', // it says what a caller expects back
      '@typescript-eslint/no-empty-function': 'off', // for handlers that aren't set yet
      '@typescript-eslint/no-unnecessary-condition': 'off', // it takes list[i] for certain to be there
      '@typescript-eslint/prefer-nullish-coalescing': ['error', { ignorePrimitives: true, ignoreMixedLogicalExpressions: true, ignoreConditionalTests: true }],
      'prefer-const': 'error',
    },
  },
  {
    files: ['test/**'],
    rules: {
      '@typescript-eslint/no-floating-promises': 'off', // test() returns one that the runner takes care of
      '@typescript-eslint/no-non-null-assertion': 'off', // a test may as well fail there
      '@typescript-eslint/prefer-nullish-coalescing': 'off',
    },
  },
);
