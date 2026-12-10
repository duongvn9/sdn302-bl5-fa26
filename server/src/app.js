// Khởi tạo ứng dụng Express: middleware chung + gắn router + xử lý lỗi.
import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import { env } from './config/env.js';
import { apiRouter } from './routes/index.js';
import { notFound, errorHandler } from './middleware/error.js';

export function createApp() {
  const app = express();

  // Middleware chung
  app.use(cors({ origin: env.clientOrigin, credentials: true }));
  app.use(express.json()); // đọc body JSON
  app.use(morgan('dev')); // log request cho dễ theo dõi

  // Kiểm tra server sống
  app.get('/health', (req, res) => res.json({ ok: true }));

  // Toàn bộ API đặt dưới /api
  app.use('/api', apiRouter);

  // Xử lý 404 và lỗi (đặt cuối cùng)
  app.use(notFound);
  app.use(errorHandler);

  return app;
}
