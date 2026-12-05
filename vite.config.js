import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const backendTarget = (
    env.VITE_API_URL ||
    env.VITE_API_BASE_URL ||
    'http://localhost:8084'
  ).replace(/\/api\/?$/, '');

  return {
    plugins: [react()],
    server: {
      host: true,
      port: 3000,
      proxy: {
        '/backend': {
          target: backendTarget,
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/backend/, ''),
        },
      },
    },
  };
});