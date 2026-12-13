import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';

/**
 * Rules shared by all code that runs inside the sandboxed toy iframe. The
 * iframe has an opaque origin, so web storage and cookies would throw; toys
 * persist through the PocketPlay bridge instead. Syntax is pinned to ES2019
 * for older Android WebViews.
 */
const sandboxRules = {
  'no-restricted-globals': [
    'error',
    { name: 'localStorage', message: 'Use PPKit.store / window.PocketPlay.storage.' },
    { name: 'sessionStorage', message: 'Use PPKit.store / window.PocketPlay.storage.' },
    { name: 'indexedDB', message: 'Use PPKit.store / window.PocketPlay.storage.' },
    { name: 'parent', message: 'Toys must not reach the embedding window.' },
    { name: 'top', message: 'Toys must not reach the embedding window.' },
  ],
  'no-restricted-properties': [
    'error',
    { object: 'window', property: 'localStorage' },
    { object: 'window', property: 'sessionStorage' },
    { object: 'window', property: 'parent' },
    { object: 'window', property: 'top' },
    { object: 'document', property: 'cookie' },
  ],
  'no-eval': 'error',
  'no-implied-eval': 'error',
  'no-new-func': 'error',
  // ES2019 has no optional catch binding, so `catch (e) {}` is the idiom.
  'no-unused-vars': ['error', { caughtErrors: 'none' }],
  'no-empty': ['error', { allowEmptyCatch: true }],
};

export default tseslint.config(
  { ignores: ['dist', 'android', 'coverage', 'playwright-report', 'test-results', '*.local.*'] },

  // Host application (TypeScript + React).
  {
    files: ['**/*.{ts,tsx}'],
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    languageOptions: { globals: globals.browser },
    plugins: { 'react-hooks': reactHooks },
    rules: {
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',
    },
  },

  // Node scripts and config files.
  {
    files: ['scripts/**/*.mjs', '*.config.{js,ts}'],
    languageOptions: { globals: globals.node },
  },

  // Service worker.
  {
    files: ['public/sw.js'],
    extends: [js.configs.recommended],
    languageOptions: { sourceType: 'script', globals: globals.serviceworker },
  },

  // In-iframe runtime: the kit is a self-contained classic script.
  {
    files: ['src/engine/iframe-runtime/kit.js'],
    extends: [js.configs.recommended],
    languageOptions: { ecmaVersion: 2019, sourceType: 'script', globals: globals.browser },
    rules: sandboxRules,
  },

  // Single-file engine bodies, wrapped in a function that binds `K`.
  {
    files: ['src/engine/iframe-runtime/engines/*.js'],
    extends: [js.configs.recommended],
    languageOptions: {
      ecmaVersion: 2019,
      sourceType: 'script',
      parserOptions: { ecmaFeatures: { globalReturn: true } },
      globals: { ...globals.browser, K: 'readonly' },
    },
    rules: sandboxRules,
  },

  // Multi-file engines: fragments share one closure, so cross-file names
  // cannot be resolved per file. Everything else is still checked.
  {
    files: ['src/engine/iframe-runtime/engines/*/*.js'],
    extends: [js.configs.recommended],
    languageOptions: {
      ecmaVersion: 2019,
      sourceType: 'script',
      parserOptions: { ecmaFeatures: { globalReturn: true } },
      globals: { ...globals.browser, K: 'readonly' },
    },
    rules: { ...sandboxRules, 'no-undef': 'off', 'no-unused-vars': 'off' },
  },

  // Starter games: fragments joined into one strict-mode IIFE per game, so
  // cross-file names cannot be resolved per file. `__BOOT__` is replaced with
  // the build config before the script is inlined.
  {
    files: ['src/starters/*/game/*.js'],
    extends: [js.configs.recommended],
    languageOptions: {
      ecmaVersion: 2019,
      sourceType: 'script',
      globals: { ...globals.browser, __BOOT__: 'readonly' },
    },
    rules: { ...sandboxRules, 'no-undef': 'off', 'no-unused-vars': 'off' },
  },
);
