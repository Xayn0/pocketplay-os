import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    globals: true,
    // Starter stylesheets are imported as text (?raw); without this Vitest
    // stubs every .css import with an empty string.
    css: true,
    include: ['src/**/*.test.{ts,tsx}'],
  },
});
