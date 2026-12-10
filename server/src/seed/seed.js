// Script seed dữ liệu mẫu (khung — chưa implement).
// Chạy: npm run seed (trong thư mục server)
//
// Dự kiến seed:
// - 1 tài khoản admin (lấy từ SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD).
// - Hạng B (numQuestions=30, durationMinutes=22, passScore=27).
// - Vài chủ đề mẫu và một ít câu hỏi mẫu có đủ options + correctKey.
import { env } from '../config/env.js';
import { connectDB } from '../config/db.js';

async function seed() {
  await connectDB(env.mongoUri);

  // TODO: tạo admin nếu chưa có (User.createWithPassword).
  // TODO: tạo LicenseType hạng B.
  // TODO: tạo vài Category.
  // TODO: tạo vài Question mẫu.

  console.log('TODO: seed chưa implement');
  process.exit(0);
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
