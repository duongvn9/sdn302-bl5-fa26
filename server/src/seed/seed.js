// Nạp dữ liệu ban đầu vào MongoDB Atlas.
// Chạy: npm run seed (trong thư mục server, hoặc ở thư mục gốc).
//
// Seed gồm:
// - 1 tài khoản admin (SEED_ADMIN_USERNAME / SEED_ADMIN_PASSWORD trong .env).
// - Hạng B: 30 câu, 20 phút, đỗ >= 27 câu, kèm cấu trúc đề theo chương.
// - 6 chủ đề = 6 chương của bộ 600 câu.
// - 600 câu hỏi từ data/questions/questions.json.
//
// Chạy lại nhiều lần vẫn an toàn: mọi thứ đều "upsert" theo khóa tự nhiên
// (email, mã hạng, tên chương, số câu) nên không sinh bản ghi trùng.
import { readFileSync } from 'fs';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { connectDB } from '../config/db.js';
import { User } from '../models/User.js';

const questionsFile = new URL('../../../data/questions/questions.json', import.meta.url);

// Tên 6 chương của bộ 600 câu (số thứ tự chương = field "chapter" trong JSON).
const CHAPTERS = {
  1: 'Quy định chung và quy tắc giao thông đường bộ',
  2: 'Văn hóa giao thông, đạo đức người lái xe, kỹ năng PCCC và cứu hộ cứu nạn',
  3: 'Kỹ thuật lái xe',
  4: 'Cấu tạo và sửa chữa',
  5: 'Báo hiệu đường bộ',
  6: 'Giải các thế sa hình và kỹ năng xử lý tình huống giao thông',
};

async function seed() {
  await connectDB(env.mongoUri);

  // 1. Dùng email để tìm đúng tài khoản seed cũ và giữ nguyên mật khẩu của nó.
  await User.init();
  const adminEmail = env.seedAdminEmail.trim().toLowerCase();
  const existingAdmin = await User.findOne({ email: adminEmail });
  if (existingAdmin && existingAdmin.role !== 'admin') {
    throw new Error('SEED_ADMIN_EMAIL đang thuộc tài khoản không có quyền quản trị.');
  }
  if (!existingAdmin) {
    await User.createWithPassword({
      givenName: 'Quản trị viên',
      username: env.seedAdminUsername,
      email: adminEmail,
      password: env.seedAdminPassword,
      role: 'admin',
    });
    console.log('✓ Tạo tài khoản quản trị.');
  } else if (!existingAdmin.username) {
    existingAdmin.username = env.seedAdminUsername;
    await existingAdmin.save();
    console.log(`✓ Đã cấp tên tài khoản ${existingAdmin.username} cho quản trị viên hiện có.`);
  }
  if (process.argv.includes('--admin-only')) {
    await mongoose.disconnect();
    return;
  }

  const [{ LicenseType }, { Category }, { Question }] = await Promise.all([
    import('../models/LicenseType.js'),
    import('../models/Category.js'),
    import('../models/Question.js'),
  ]);

  // 2. Chủ đề theo chương -> map số chương sang _id để gắn vào câu hỏi.
  const categoryIdByChapter = {};
  for (const [chapter, name] of Object.entries(CHAPTERS)) {
    const cat = await Category.findOneAndUpdate(
      { name },
      { name, description: `Chương ${chapter}` },
      { upsert: true, new: true }
    );
    categoryIdByChapter[chapter] = cat._id;
  }

  // 3. Hạng B theo Thông tư 12/2025/TT-BCA (30 câu, 20 phút, đỗ >= 27) và Công văn 2262/CSGT-P5
  //    ngày 07/5/2025 (cấu trúc đề, áp dụng từ 01/6/2025):
  //    Ch1: 8, Ch2: 1, Ch3: 1, Ch4: 1, Ch5: 9, Ch6: 9 câu thường + 1 câu điểm liệt.
  const B_STRUCTURE = { 1: 8, 2: 1, 3: 1, 4: 1, 5: 9, 6: 9 };
  const licenseB = await LicenseType.findOneAndUpdate(
    { code: 'B' },
    {
      code: 'B',
      name: 'Hạng B',
      numQuestions: 30,
      durationMinutes: 20,
      passScore: 27,
      structure: Object.entries(B_STRUCTURE).map(([chapter, count]) => ({
        category: categoryIdByChapter[chapter],
        count,
      })),
      criticalCount: 1,
    },
    { upsert: true, new: true }
  );

  // 4. Câu hỏi: upsert theo "number" (số câu gốc). Ảnh lưu thành URL do server phục vụ ở /images.
  // Cả 600 câu đều thuộc bộ đề hạng B.
  const raw = JSON.parse(readFileSync(questionsFile, 'utf8'));
  const ops = raw.map((q) => ({
    updateOne: {
      filter: { number: q.number },
      update: {
        $set: {
          number: q.number,
          content: q.text,
          images: q.images.map((file) => `/images/${file}`),
          options: q.options,
          correctKey: q.correctKey,
          category: categoryIdByChapter[q.chapter],
          isCritical: q.isCritical,
        },
        $addToSet: { licenseTypes: licenseB._id },
      },
      upsert: true,
    },
  }));
  await Question.bulkWrite(ops);

  // Đảm bảo index (unique number, ...) đã được tạo trên Atlas.
  await Promise.all([User, LicenseType, Category, Question].map((m) => m.syncIndexes()));

  console.log(
    `✓ Seed xong: ${await Category.countDocuments()} chủ đề, ` +
      `${await Question.countDocuments()} câu hỏi (${await Question.countDocuments({ isCritical: true })} câu điểm liệt)`
  );
  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
