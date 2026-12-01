import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  base: './',
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        newtab: 'index.html',
      },
      output: {
        manualChunks: {
          pinyin: ['pinyin-pro'],
          vendor: ['react', 'react-dom', 'zustand', 'lucide-react'],
        },
      },
    },
  },
});
