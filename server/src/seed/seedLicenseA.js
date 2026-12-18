// Gắn hạng A cho 250 câu thuộc bộ đề xe máy (data/questions/moto-a-250.json).
// Chạy: npm run seed:license-a (trong thư mục server), sau khi đã có hạng mã "A" trong DB
// (tạo ở trang admin Hạng bằng) và đã chạy npm run seed để có đủ 600 câu.
//
// Field "number" trong moto-a-250.json là số câu trong bộ 600 (đã đối chiếu nội dung, đáp án
// trùng khớp 250/250), nên chỉ cần thêm id hạng A vào licenseTypes của các câu cùng số.
// $addToSet: câu vẫn giữ hạng B, chạy lại nhiều lần không bị gắn trùng.
// Lưu ý: isCritical là của chung câu hỏi nên giữ theo bộ 600 (bộ A đánh dấu ít câu điểm liệt hơn).
import { readFileSync } from 'fs';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { connectDB } from '../config/db.js';
import { LicenseType } from '../models/LicenseType.js';
import { Question } from '../models/Question.js';

const motoFile = new URL('../../../data/questions/moto-a-250.json', import.meta.url);

async function run() {
  await connectDB(env.mongoUri);

  const licenseA = await LicenseType.findOne({ code: 'A' });
  if (!licenseA) throw new Error('Chưa có hạng mã "A". Tạo ở trang admin Hạng bằng trước.');

  const numbers = JSON.parse(readFileSync(motoFile, 'utf8')).map((q) => q.number);
  const found = await Question.countDocuments({ number: { $in: numbers } });
  if (found !== numbers.length) {
    throw new Error(`DB chỉ có ${found}/${numbers.length} câu cần gắn. Chạy npm run seed trước.`);
  }

  const result = await Question.updateMany(
    { number: { $in: numbers } },
    { $addToSet: { licenseTypes: licenseA._id } }
  );
  const total = await Question.countDocuments({ licenseTypes: licenseA._id });
  console.log(`✓ Gắn hạng A: cập nhật ${result.modifiedCount} câu, hạng A hiện có ${total} câu.`);
  await mongoose.disconnect();
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
