import { defineConfig } from 'vitest/config';
// Each test file rebuilds the shared test database, so files run one at a time.
export default defineConfig({ test: { fileParallelism: false } });
