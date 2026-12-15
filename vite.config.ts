import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  base: './',
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    modulePreload: {
      resolveDependencies: (_filename, deps) => deps.filter((d) => !d.includes('pinyin')),
    },
    rollupOptions: {
      input: {
        newtab: 'index.html',
      },
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/pinyin-pro')) {
            return 'pinyin';
          }
          if (
            id.includes('node_modules/react') ||
            id.includes('node_modules/zustand') ||
            id.includes('node_modules/lucide-react')
          ) {
            return 'vendor';
          }
          return undefined;
        },
      },
    },
  },
});
