import { defineConfig } from 'tsup';

export default defineConfig([
  // Main entry
  {
    entry: { index: 'src/index.ts' },
    format: ['cjs', 'esm'],
    dts: false,
    external: ['@tanstack/react-query', 'react', 'axios'],
    clean: true,
  },
  // Hooks entry
  {
    entry: { hooks: 'src/hooks/index.ts' },
    banner: { js: '"use client";' },
    format: ['cjs', 'esm'],
    dts: false,
    external: ['@tanstack/react-query', 'react', 'axios'],
  },
]);
