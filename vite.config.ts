import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'node:path';
import fs from 'node:fs';

function copySqlJsWasm() {
  return {
    name: 'copy-sqljs-wasm',
    buildStart() {
      const src = path.resolve(process.cwd(), 'node_modules/sql.js/dist/sql-wasm.wasm');
      const dstDir = path.resolve(process.cwd(), 'client/public/vendor/sqljs');
      if (fs.existsSync(src)) {
        fs.mkdirSync(dstDir, { recursive: true });
        fs.copyFileSync(src, path.join(dstDir, 'sql-wasm.wasm'));
      }
    },
  };
}

export default defineConfig({
  root: path.resolve(__dirname, 'client'),
  publicDir: path.resolve(__dirname, 'client/public'),
  plugins: [react(), tailwindcss(), copySqlJsWasm()],
  resolve: {
    alias: {
      '@shared': path.resolve(__dirname, 'shared'),
      '@client': path.resolve(__dirname, 'client/src'),
    },
  },
  build: {
    outDir: path.resolve(__dirname, 'dist/client'),
    emptyOutDir: true,
    target: 'es2022',
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/three')) return 'three-explorer';
          if (id.includes('node_modules/pixi.js')) return 'pixi-engine';
          if (id.includes('node_modules/@xyflow')) return 'xyflow-dag';
          if (id.includes('node_modules/@codemirror') || id.includes('node_modules/codemirror')) return 'codemirror-editor';
          if (id.includes('node_modules/quickjs-emscripten')) return 'quickjs-sandbox';
          if (id.includes('node_modules/sql.js')) return 'sqljs-sandbox';
          return undefined;
        },
      },
    },
  },
  worker: {
    format: 'es',
  },
  server: {
    port: 5173,
    host: '0.0.0.0',
    proxy: {
      '/api': 'http://127.0.0.1:3000',
    },
  },
});
