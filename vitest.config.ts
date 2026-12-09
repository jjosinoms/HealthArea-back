import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    setupFiles: ['./src/__tests__/integration.setup.ts'],
    globals: true,
    include: ['src/__tests__/**/*.test.ts'],
  },
});
