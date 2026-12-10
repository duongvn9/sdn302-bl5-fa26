import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Dev server chạy ở cổng 5173; mọi request /api được chuyển tiếp sang backend.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:5000',
      '/images': 'http://localhost:5000', // ảnh câu hỏi do server phục vụ
    },
  },
});
