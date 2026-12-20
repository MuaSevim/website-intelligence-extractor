import { defineConfig } from 'vitest/config';
// Browser tests launch real Chromium; running every file in parallel starves slow CI runners, so cap the pool and allow generous timeouts.
export default defineConfig({ test: { include: ['tests/**/*.test.ts'], testTimeout: 60000, hookTimeout: 60000, maxWorkers: 3 } });
