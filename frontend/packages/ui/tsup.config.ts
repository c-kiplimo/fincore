import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['src/index.ts'],
  format: ['cjs', 'esm'],
  dts: true,
  external: ['react'],
  // Components use hooks; mark the bundle as client-only for Next.js App Router.
  banner: { js: '"use client";' },
});
