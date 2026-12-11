// Nạp dữ liệu mẫu cho M5 (kết quả & thống kê) để test mà không cần chờ M3/M4.
// Chạy tại thư mục server:
//   node src/seed/seedSampleStats.js          -> tạo/cập nhật dữ liệu mẫu
//   node src/seed/seedSampleStats.js --clean  -> xóa sạch dữ liệu mẫu M5 (không đụng dữ liệu thật)
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { connectDB } from '../config/db.js';
import { User } from '../models/User.js';
import { LicenseType } from '../models/LicenseType.js';
import { Question } from '../models/Question.js';
import { ExamEvent } from '../models/ExamEvent.js';
import { ExamAttempt } from '../models/ExamAttempt.js';
import { buildShuffledExam } from '../services/shuffle.js';

const SAMPLE_CANDIDATES = [
  { username: 'm5_sv1', email: 'm5.sv1@driveready.vn', familyName: 'Nguyễn', middleName: 'Minh', givenName: 'An' },
  { username: 'm5_sv2', email: 'm5.sv2@driveready.vn', familyName: 'Trần', middleName: 'Thị', givenName: 'Bình' },
  { username: 'm5_sv3', email: 'm5.sv3@driveready.vn', familyName: 'Lê', middleName: 'Hoàng', givenName: 'Cường' },
  { username: 'm5_sv4', email: 'm5.sv4@driveready.vn', familyName: 'Phạm', middleName: 'Thu', givenName: 'Dung' },
  { username: 'm5_sv5', email: 'm5.sv5@driveready.vn', familyName: 'Đỗ', middleName: 'Quang', givenName: 'Hải' },
];

const SAMPLE_PASSWORD = 'Sample@123';

// Dọn sạch dữ liệu có tiền tố M5 để không ảnh hưởng tài khoản/kỳ thi thật của nhóm.
async function cleanSampleData() {
  const sampleUsers = await User.find({ username: /^m5_sv/ }).select('_id');
  const sampleEvents = await ExamEvent.find({ code: /^M5DEMO/ }).select('_id');
  const userIds = sampleUsers.map((u) => u._id);
  const eventIds = sampleEvents.map((e) => e._id);

  const attemptRes = await ExamAttempt.deleteMany({
    $or: [{ candidate: { $in: userIds } }, { event: { $in: eventIds } }],
  });
  const eventRes = await ExamEvent.deleteMany({ _id: { $in: eventIds } });
  const userRes = await User.deleteMany({ _id: { $in: userIds } });

  console.log(
    `✓ Đã dọn dữ liệu mẫu M5: ${attemptRes.deletedCount} lượt thi, ` +
      `${eventRes.deletedCount} kỳ thi, ${userRes.deletedCount} thí sinh`
  );
}

// Điền selectedKey cho từng câu để khớp kịch bản đỗ / trượt thiếu điểm / trượt điểm liệt.
function fillAnswers(shuffledQuestions, targetCorrect, passScore, failCritical = false) {
  const total = shuffledQuestions.length;
  const wrongTarget = Math.max(0, Math.min(total, total - targetCorrect));
  const wrongIndices = new Set();

  if (failCritical) {
    const criticalIdx = shuffledQuestions.findIndex((q) => q.isCritical);
    if (criticalIdx !== -1) wrongIndices.add(criticalIdx);
  }

  for (let i = 0; i < total && wrongIndices.size < wrongTarget; i++) {
    // Nếu không cố tình sai điểm liệt thì bỏ qua câu điểm liệt khi chọn câu làm sai.
    if (!failCritical && shuffledQuestions[i].isCritical) continue;
    wrongIndices.add(i);
  }

  const questions = shuffledQuestions.map((q, idx) => {
    const pickWrong = wrongIndices.has(idx);
    const wrongOption = q.options.find((o) => o.key !== q.correctKey);
    const selectedKey = pickWrong && wrongOption ? wrongOption.key : q.correctKey;
    return { ...q, selectedKey };
  });

  const score = questions.filter((q) => q.selectedKey === q.correctKey).length;
  const missedCritical = questions.some((q) => q.isCritical && q.selectedKey !== q.correctKey);
  const passed = score >= passScore && !missedCritical;

  return { questions, score, passed, missedCritical };
}

async function upsertCandidate(info) {
  let user = await User.findOne({ username: info.username });
  if (!user) {
    user = await User.createWithPassword({
      familyName: info.familyName,
      middleName: info.middleName,
      givenName: info.givenName,
      username: info.username,
      email: info.email,
      password: SAMPLE_PASSWORD,
      role: 'candidate',
    });
  }
  return user;
}

async function seedSampleStats() {
  await connectDB(env.mongoUri);

  if (process.argv.includes('--clean')) {
    await cleanSampleData();
    await mongoose.disconnect();
    return;
  }

  const admin = await User.findOne({ role: 'admin' });
  const licenseB = await LicenseType.findOne({ code: 'B' });
  if (!licenseB) {
    throw new Error('Chưa có hạng B trong DB. Hãy chạy npm run seed trước.');
  }

  const questions = await Question.find({ licenseTypes: licenseB._id }).lean();
  if (questions.length < licenseB.numQuestions) {
    throw new Error(`Không đủ câu hỏi hạng B (có ${questions.length}, cần ${licenseB.numQuestions}).`);
  }

  // 1. Tạo 5 thí sinh mẫu.
  const candidates = [];
  for (const info of SAMPLE_CANDIDATES) {
    candidates.push(await upsertCandidate(info));
  }
  console.log(`✓ Sẵn sàng ${candidates.length} thí sinh mẫu (m5_sv1..m5_sv5 / ${SAMPLE_PASSWORD})`);

  // 2. Tạo 2 kỳ thi mẫu (1 đã đóng, 1 đang mở).
  const now = Date.now();
  const durationMs = licenseB.durationMinutes * 60 * 1000;

  const event1 = await ExamEvent.findOneAndUpdate(
    { code: 'M5DEMO1' },
    {
      title: 'Kỳ thi thử Hạng B - Đợt 1 (M5)',
      code: 'M5DEMO1',
      licenseType: licenseB._id,
      startAt: new Date(now - 3 * 24 * 60 * 60 * 1000),
      endAt: new Date(now - 2 * 24 * 60 * 60 * 1000),
      status: 'closed',
      createdBy: admin?._id,
    },
    { upsert: true, new: true }
  );

  const event2 = await ExamEvent.findOneAndUpdate(
    { code: 'M5DEMO2' },
    {
      title: 'Kỳ thi thử Hạng B - Đợt 2 (M5)',
      code: 'M5DEMO2',
      licenseType: licenseB._id,
      startAt: new Date(now - 60 * 60 * 1000),
      endAt: new Date(now + 24 * 60 * 60 * 1000),
      status: 'open',
      createdBy: admin?._id,
    },
    { upsert: true, new: true }
  );

  // 3. Tạo lượt thi đã chấm cho từng kịch bản (đỗ, trượt thiếu điểm, trượt điểm liệt).
  const scenarios = [
    { event: event1, candidate: candidates[0], target: 29, failCritical: false, label: 'Đợt 1 - Đỗ (29/30)' },
    { event: event1, candidate: candidates[1], target: 27, failCritical: false, label: 'Đợt 1 - Đỗ sát nút (27/30)' },
    { event: event1, candidate: candidates[2], target: 24, failCritical: false, label: 'Đợt 1 - Trượt thiếu điểm (24/30)' },
    { event: event1, candidate: candidates[3], target: 28, failCritical: true, label: 'Đợt 1 - Trượt điểm liệt (28/30)' },
    { event: event1, candidate: candidates[4], target: 30, failCritical: false, label: 'Đợt 1 - Đỗ tuyệt đối (30/30)' },
    { event: event2, candidate: candidates[0], target: 28, failCritical: false, label: 'Đợt 2 - Đỗ (28/30)' },
    { event: event2, candidate: candidates[2], target: 22, failCritical: false, label: 'Đợt 2 - Trượt thiếu điểm (22/30)' },
  ];

  console.log(`\n✓ Kỳ thi M5DEMO1 (closed): _id = ${event1._id}`);
  console.log(`✓ Kỳ thi M5DEMO2 (open):   _id = ${event2._id}`);
  console.log('\n--- Lượt thi mẫu để test M5.1 ---');

  for (let i = 0; i < scenarios.length; i++) {
    const s = scenarios[i];
    const shuffled = buildShuffledExam(questions, licenseB);
    const { questions: answered, score, passed, missedCritical } = fillAnswers(
      shuffled,
      s.target,
      licenseB.passScore,
      s.failCritical
    );

    const startedAt = new Date(s.event.startAt.getTime() + (i + 1) * 5 * 60 * 1000);
    const deadlineAt = new Date(startedAt.getTime() + durationMs);
    const submittedAt = new Date(startedAt.getTime() + (10 + i) * 60 * 1000);

    const attempt = await ExamAttempt.findOneAndUpdate(
      { event: s.event._id, candidate: s.candidate._id },
      {
        event: s.event._id,
        candidate: s.candidate._id,
        questions: answered,
        status: 'submitted',
        startedAt,
        deadlineAt,
        submittedAt,
        score,
        passed,
      },
      { upsert: true, new: true }
    );

    console.log(
      `- ${s.label} | ${s.candidate.username} | score=${score}, passed=${passed}, ` +
        `missedCritical=${missedCritical} | attemptId=${attempt._id}`
    );
  }

  await mongoose.disconnect();
}

seedSampleStats().catch((err) => {
  console.error(err);
  process.exit(1);
});
