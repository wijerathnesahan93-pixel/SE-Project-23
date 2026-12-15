import tseslint from 'typescript-eslint';

export default tseslint.config(
  {
    ignores: [
      '**/node_modules/**',
      '**/dist/**',
      '**/.next/**',
      'playwright-report/**',
      'test-results/**',
      'apps/web/next-env.d.ts',
      'apps/api/src/db/migrate_classes.js',
      'apps/api/src/scripts/**',
    ],
  },
  ...tseslint.configs.recommended,
  {
    files: ['apps/api/src/**/*.ts', 'packages/shared/src/**/*.ts'],
    rules: {
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-unused-vars': ['warn', { argsIgnorePattern: '^_' }],
      '@typescript-eslint/no-namespace': 'off',
      'no-empty': ['error', { allowEmptyCatch: true }],
    },
  }
);
