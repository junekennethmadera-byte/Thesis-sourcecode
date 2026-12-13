import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    lib: {
      entry: 'frontend/analytics-chart.mjs',
      formats: ['iife'],
      name: 'EDataAnalyticsChart',
      fileName: () => 'analytics-chart.js'
    },
    outDir: 'frontend/assets/charts',
    emptyOutDir: true
  }
});
