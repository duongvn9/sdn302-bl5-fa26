// Kết nối tới MongoDB Atlas bằng Mongoose.
import mongoose from 'mongoose';

export async function connectDB(uri) {
  if (!uri) {
    throw new Error('Thiếu MONGODB_URI trong file .env');
  }
  // Mongoose tự quản lý pool kết nối, chỉ cần gọi connect một lần khi khởi động.
  await mongoose.connect(uri);
  console.log('✓ Đã kết nối MongoDB');
}
