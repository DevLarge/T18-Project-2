import react, { reactCompilerPreset } from '@vitejs/plugin-react';
import babel from '@rolldown/plugin-babel';
import { defineConfig } from 'vite';

export default defineConfig({
  base: '/project2/',
  plugins: [react(), babel({ presets: [reactCompilerPreset()] })],
  server: {
    proxy: {
      '/api/hello': {
        target: 'http://localhost:3001',
        rewrite: () => '/',
      },
      '/graphql': 'http://localhost:3001',
    },
  },
});
