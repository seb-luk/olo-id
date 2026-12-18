import * as path from 'node:path';
import dts from 'vite-plugin-dts';
import { defineConfig } from 'vitest/config';

const { NX_WORKSPACE_ROOT } = process.env;

export default defineConfig({
  root: import.meta.dirname,
  cacheDir: NX_WORKSPACE_ROOT ? '../../node_modules/.vite/packages/olo-id' : './node_modules/.vite',
  plugins: [dts({ tsconfigPath: path.join(import.meta.dirname, 'tsconfig.lib.json') })],
  build: {
    outDir: NX_WORKSPACE_ROOT ? '../../dist/packages/olo-id' : './dist',
    emptyOutDir: true,
    sourcemap: true,
    target: 'es2022',
    lib: {
      entry: 'src/index.ts',
      fileName: 'index',
      formats: ['es'],
    },
  },
  test: {
    name: 'olo-id',
    watch: false,
    environment: 'node',
    include: ['src/**/*.spec.ts'],
    coverage: {
      reportsDirectory: NX_WORKSPACE_ROOT ? '../../coverage/packages/olo-id' : './coverage',
      provider: 'v8',
    },
  },
});
