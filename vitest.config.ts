import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import path from 'path'

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./vitest.setup.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      exclude: [
        'node_modules/',
        '.next/',
        '**/*.config.{js,ts}',
        '**/*.d.ts',
        'dist/',
        'coverage/',
      ],
    },
    include: ['**/__tests__/**/*.test.{ts,tsx}'],
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './'),
      '@prisma/client-tenant': path.resolve(__dirname, './__mocks__/@prisma/client-tenant.ts'),
      '@prisma/client-main': path.resolve(__dirname, './__mocks__/@prisma/client-main.ts'),
    },
  },
  css: {
    postcss: {
      plugins: [],
    },
  },
})
