import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    setupFiles: ['./test/setupEnv.ts'],
    include: ['test/**/*.test.ts'],
  },
});
