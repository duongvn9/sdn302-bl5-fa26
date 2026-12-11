// Điểm khởi động server: kết nối DB rồi lắng nghe cổng.
import { env } from './config/env.js';
import { connectDB } from './config/db.js';
import { createApp } from './app.js';
import { User } from './models/User.js';

async function start() {
  try {
    if (!env.jwtSecret?.trim()) {
      throw new Error('Thiếu JWT_SECRET trong file .env');
    }
    await connectDB(env.mongoUri);
    // Chờ index email duy nhất trước khi nhận các yêu cầu đăng ký.
    await User.init();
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
