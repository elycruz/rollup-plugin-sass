import { defineConfig } from 'eslint/config';
import eslint from '@eslint/js';
import tseslint from 'typescript-eslint';
import avaPlugin from 'eslint-plugin-ava';

export default defineConfig(
  {
    ignores: [
      // Git worktrees for other branches - each carries its own copy of the
      //  paths ignored below (`dist`, `ts3.5`, fixtures, etc.).
      '.claude/worktrees',
      'dist',
      'ts3.5',
      '.tests-output',
      'scripts',
      'test/fixtures',
      'coverage',
      'tmp',
      'eslint.config.mjs',
    ],
  },
  {
    // Scoped to script files - `eslint-plugin-ava` (v18+) also lints
    //  `package.json` (via `@eslint/json`), where JS rules can't run.
    files: ['**/*.{js,cjs,mjs,ts,cts,mts}'],
    extends: [eslint.configs.recommended, tseslint.configs.recommended],
  },
  avaPlugin.configs.recommended,
);
