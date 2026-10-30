import { defineConfig, mergeConfig } from 'vitest/config';
import viteConfig from './vite.config.ts';

// Gjenbruker vite.config.ts (plugins, base, React Compiler) slik at testene
// bygger koden på samme måte som appen.
export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      environment: 'jsdom',
      globals: false,
      setupFiles: ['./src/test/setup.ts'],
      include: ['src/**/*.test.{ts,tsx}'],
      css: { modules: { classNameStrategy: 'non-scoped' } },
      coverage: {
        provider: 'v8',
        include: ['src/**/*.{ts,tsx}'],
        exclude: ['src/**/*.test.{ts,tsx}', 'src/test/**', 'src/main.tsx', 'src/**/mock*.ts'],
        // Startterskel. Skru opp mot ~90 % etter hvert som resten av appen kommer på plass.
        thresholds: { lines: 80, functions: 80, branches: 75, statements: 80 },
      },
    },
  }),
);
