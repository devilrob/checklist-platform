import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['**/dist/**', 'data/**', 'test-results/**', 'playwright-report/**', 'release/**', 'ci-tools/**'] },
  js.configs.recommended,
  tseslint.configs.recommended,
  { languageOptions: { globals: { ...globals.node, ...globals.browser } } },
  {
    files: ['modules/*/src/**'],
    rules: {
      // A module stands on its own: shared code goes in packages/.
      'no-restricted-imports': ['error', { patterns: ['@modules/*', '@platform/api', '@platform/web', '@platform/worker', '../../*'] }],
    },
  },
);
