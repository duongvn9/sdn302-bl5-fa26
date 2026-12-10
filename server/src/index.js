// Điểm khởi động server: kết nối DB rồi lắng nghe cổng.
import { env } from './config/env.js';
import { connectDB } from './config/db.js';
import { createApp } from './app.js';

async function start() {
  try {
    await connectDB(env.mongoUri);
    const app = createApp();
    app.listen(env.port, () => {
      console.log(`✓ Server chạy tại http://localhost:${env.port}`);
    });
  } catch (err) {
    console.error('✗ Không khởi động được server:', err.message);
    process.exit(1);
  }
}

start();
