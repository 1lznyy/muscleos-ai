import { defineConfig } from 'vitest/config'
import vue from '@vitejs/plugin-vue'
export default defineConfig({
  plugins: [
    vue({ template: { compilerOptions: { isCustomElement: (tag) => tag === 'muscle-map' } } }),
  ],
  esbuild: { jsx: 'automatic' },
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    proxy: { '/api': 'http://127.0.0.1:8787' },
  },
  test: {
    environment: 'jsdom',
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      include: ['src/**/*.{ts,vue,tsx}', 'shared/*.ts', 'server/api.ts'],
      exclude: ['src/geometry.ts', 'src/main.ts'],
      thresholds: { perFile: true, lines: 60, statements: 60, functions: 60, branches: 60 },
    },
  },
})
