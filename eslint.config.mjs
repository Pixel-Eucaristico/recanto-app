import { dirname } from 'path';
import { fileURLToPath } from 'url';
import js from '@eslint/js';
import { FlatCompat } from '@eslint/eslintrc';
import vitest from '@vitest/eslint-plugin';
import eslintConfigPrettier from 'eslint-config-prettier/flat';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const compat = new FlatCompat({
  baseDirectory: __dirname,
});

const noModuleMocksMessage =
  'Module mocks and spies are banned in tests (see AGENTS.md). Use dependency injection, pure helpers, or in-memory implementations instead.';

const eslintConfig = [
  {
    ignores: [
      'node_modules/**',
      '.next/**',
      'out/**',
      'build/**',
      'next-env.d.ts',
      'coverage/**',
      '.agents/**',
      '.agentsroom/**',
      '.claude/**',
      '.grok/**',
      '_bmad/**',
      '_bmad-output/**',
      '.trunk/**',
      '.vercel/**',
    ],
  },
  js.configs.recommended,
  ...compat.extends('next/core-web-vitals', 'next/typescript'),
  {
    files: ['*.js', '*.cjs', 'scripts/**/*.js', 'scripts/**/*.cjs'],
    rules: {
      '@typescript-eslint/no-require-imports': 'off',
    },
  },
  {
    files: [
      'src/__tests__/**/*.{test,spec}.{ts,tsx,js,jsx}',
      'tests/**/*.{test,spec}.{ts,tsx,js,jsx}',
    ],
    plugins: {
      vitest,
    },
    rules: {
      'vitest/no-mocks-import': 'error',
      'vitest/no-restricted-vi-methods': [
        'error',
        {
          mock: noModuleMocksMessage,
          doMock: noModuleMocksMessage,
          importActual: noModuleMocksMessage,
          importMock: noModuleMocksMessage,
          spyOn: noModuleMocksMessage,
          mocked: noModuleMocksMessage,
        },
      ],
      'no-restricted-properties': [
        'error',
        { object: 'jest', property: 'mock', message: noModuleMocksMessage },
        { object: 'jest', property: 'doMock', message: noModuleMocksMessage },
        { object: 'jest', property: 'dontMock', message: noModuleMocksMessage },
        { object: 'jest', property: 'setMock', message: noModuleMocksMessage },
        { object: 'jest', property: 'unmock', message: noModuleMocksMessage },
        { object: 'jest', property: 'createMockFromModule', message: noModuleMocksMessage },
        { object: 'jest', property: 'spyOn', message: noModuleMocksMessage },
        { object: 'jest', property: 'mocked', message: noModuleMocksMessage },
      ],
    },
  },
  eslintConfigPrettier,
];

export default eslintConfig;
