import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/tests/setup.js'],
    css: true,
    exclude: [
      'node_modules/**',
      'dist/**',
      'src/tests/ModerationFlows.test.jsx',
    ],
  },
});
