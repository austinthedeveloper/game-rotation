import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    projects: [
      { test: { name: 'rules', include: ['test/*.test.ts'] } },
      { test: { name: 'pages', include: ['test/pages/*.test.ts'], globalSetup: 'test/pages/serve.ts', testTimeout: 30_000, hookTimeout: 30_000 } },
    ],
  },
});
