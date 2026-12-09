import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig(({ mode }) => {
  const environment = loadEnv(mode, process.cwd(), '');
  const proxyTarget = environment.VITE_API_PROXY_TARGET?.trim();

  return {
    plugins: [react(), tailwindcss()],
    server: {
      proxy: proxyTarget
        ? { '/api': { target: proxyTarget, changeOrigin: true } }
        : {},
    },
  };
});
