// Điểm khởi động server: kết nối DB rồi lắng nghe cổng.
import { env } from './config/env.js';
import { connectDB } from './config/db.js';
import { createApp } from './app.js';
import { ExamEvent } from './models/ExamEvent.js';
import { User } from './models/User.js';

async function start() {
  try {
    if (!env.jwtSecret?.trim()) {
      throw new Error('Thiếu JWT_SECRET trong file .env');
    }
    await connectDB(env.mongoUri);
    await User.init();
    await ExamEvent.syncStatuses();
    // Tự động kích hoạt / đóng ca thi định kỳ theo ngày giờ đã lên lịch.
    setInterval(() => {
      ExamEvent.syncStatuses().catch((err) => console.error('Lỗi đồng bộ trạng thái ca thi:', err.message));
    }, 30_000).unref();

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
