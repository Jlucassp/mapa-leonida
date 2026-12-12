import js from '@eslint/js'
import prettier from 'eslint-config-prettier/flat'
import { defineConfig, globalIgnores } from 'eslint/config'
import jsxA11y from 'eslint-plugin-jsx-a11y'
import react from 'eslint-plugin-react'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import globals from 'globals'
import tseslint from 'typescript-eslint'

export default defineConfig([
  globalIgnores([
    'dist',
    'dist-e2e',
    'dist-e2e-supabase',
    'coverage',
    'playwright-report',
    'test-results',
    'test-results-supabase',
    'prototype',
  ]),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      react.configs.flat.recommended,
      react.configs.flat['jsx-runtime'],
      reactHooks.configs.flat['recommended-latest'],
      reactRefresh.configs.vite,
      jsxA11y.flatConfigs.recommended,
    ],
    languageOptions: {
      ecmaVersion: 2023,
      globals: globals.browser,
    },
    settings: {
      react: { version: 'detect' },
    },
    rules: {
      // Regras do CLAUDE.md
      '@typescript-eslint/no-explicit-any': 'error',
      'react/no-danger': 'error', // texto do usuário é sempre texto
      'no-console': ['error', { allow: ['warn', 'error'] }],
      // O TypeScript já confere as props
      'react/prop-types': 'off',
    },
  },
  // Por último: desliga as regras de estilo que brigam com o Prettier.
  prettier,
])
