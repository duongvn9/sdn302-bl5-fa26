import { fileURLToPath } from 'node:url';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  // Dùng cùng cổng với Express khi cấu hình PORT trong server/.env.
  const serverDir = fileURLToPath(new URL('../server', import.meta.url));
  const { PORT = '5000' } = loadEnv(mode, serverDir, 'PORT');
  const target = `http://localhost:${PORT}`;

  return {
    plugins: [react()],
    server: {
      port: 5173,
      // Cho phép mở qua link port forwarding của VS Code (Dev Tunnels) để cả nhóm cùng test.
      allowedHosts: ['.devtunnels.ms'],
      proxy: {
        '/api': target,
        '/images': target,
      },
    },
  };
});
