import react, { reactCompilerPreset } from '@vitejs/plugin-react';
import babel from '@rolldown/plugin-babel';
import { defineConfig } from 'vite';

// The backend the dev server and `vite preview` send API requests to. The end-to-end tests
// against the real backend set BACKEND_URL to their own backend (playwright.api.config.ts).
const backend = process.env.BACKEND_URL ?? 'http://localhost:3001';

export default defineConfig({
  base: '/project2/',
  plugins: [react(), babel({ presets: [reactCompilerPreset()] })],
  server: {
    proxy: {
      '/api/hello': {
        target: backend,
        rewrite: () => '/',
      },
      // BASE_URL is part of the path, so the frontend calls /project2/graphql.
      '/project2/graphql': {
        target: backend,
        rewrite: () => '/graphql',
      },
    },
  },
});
