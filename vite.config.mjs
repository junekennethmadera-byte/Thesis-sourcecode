import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // This script is served directly to browsers; library mode leaves NODE_ENV unresolved.
  define: {
    'process.env.NODE_ENV': JSON.stringify('production')
  },
  build: {
    lib: {
      entry: 'frontend/react-department-tabs.jsx',
      formats: ['iife'],
      name: 'EDataDepartmentTabs',
      fileName: () => 'department-tabs.js'
    },
    outDir: 'frontend/assets/react',
    emptyOutDir: true,
    minify: false
  }
});
