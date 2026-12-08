import { defineConfig } from 'vitest/config';

// Pengujian otomatis: hanya logika murni (tanpa DOM) sehingga cukup berjalan di Node.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
