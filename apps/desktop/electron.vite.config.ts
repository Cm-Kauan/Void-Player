import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'electron-vite';

export default defineConfig({
  main: {},
  // O preload roda em sandbox, que só aceita CommonJS em arquivo único.
  preload: {
    build: { rollupOptions: { output: { format: 'cjs', entryFileNames: '[name].cjs' } } },
  },
  renderer: {
    plugins: [react(), tailwindcss()],
    // Fontes embutidas como data: seriam bloqueadas pela CSP.
    build: { assetsInlineLimit: 0 },
    server: { port: 5173, strictPort: true },
  },
});
