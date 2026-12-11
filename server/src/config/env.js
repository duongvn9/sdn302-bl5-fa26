// Đọc biến môi trường từ file .env và gom vào một chỗ cho dễ dùng.
import dotenv from 'dotenv';
dotenv.config();

export const env = {
  port: process.env.PORT || 5000,
  mongoUri: process.env.MONGODB_URI,
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  seedAdminUsername: process.env.SEED_ADMIN_USERNAME || 'admin',
  seedAdminEmail: process.env.SEED_ADMIN_EMAIL || 'admin@driveready.vn',
  seedAdminPassword: process.env.SEED_ADMIN_PASSWORD || 'Admin@12345',
};
