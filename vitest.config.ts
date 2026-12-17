import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: './src/setupTests.ts',
    css: { include: /PlayQueue\.css$/ },
    exclude: ['**/node_modules/**', '**/dist/**', 'src/Tests/e2e/**'],
  },
});
