// Một lượt thi của một thí sinh trong một kỳ thi.
// Đây là nơi lưu ĐỀ ĐÃ TRỘN riêng cho thí sinh đó: thứ tự câu đã trộn,
// thứ tự đáp án đã trộn, và correctKey của từng câu để chấm chính xác.
// Lưu ý: correctKey chỉ dùng ở server, KHÔNG gửi về client trước khi nộp bài.
import mongoose from 'mongoose';

// Một đáp án đã trộn trong đề của thí sinh (giữ nguyên key gốc "1".."4").
const attemptOptionSchema = new mongoose.Schema(
  {
    key: { type: String, required: true },
    text: { type: String, required: true },
  },
  { _id: false }
);

// Một câu hỏi đã trộn trong đề của thí sinh.
const attemptQuestionSchema = new mongoose.Schema(
  {
    question: { type: mongoose.Schema.Types.ObjectId, ref: 'Question', required: true },
    content: { type: String, required: true },
    images: [{ type: String }],
    isCritical: { type: Boolean, default: false },
    options: [attemptOptionSchema], // đã trộn thứ tự
    correctKey: { type: String, required: true }, // chỉ dùng để chấm ở server
    selectedKey: { type: String, default: null }, // đáp án thí sinh chọn
  },
  { _id: false }
);

const examAttemptSchema = new mongoose.Schema(
  {
    event: { type: mongoose.Schema.Types.ObjectId, ref: 'ExamEvent', required: true },
    candidate: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    questions: [attemptQuestionSchema], // đề đã trộn
    status: { type: String, enum: ['in_progress', 'submitted'], default: 'in_progress' },
    startedAt: { type: Date, default: Date.now },
    deadlineAt: { type: Date, required: true }, // hết giờ thì tự nộp
    submittedAt: { type: Date, default: null },
    score: { type: Number, default: 0 }, // số câu đúng
    passed: { type: Boolean, default: false },
    missedCritical: { type: Boolean, default: false }, // sai hoặc bỏ trống câu điểm liệt -> trượt
    // Lý do bị đánh trượt đặc biệt: 'tab_switch' (thoát khỏi tab thi) hoặc 'absent' (vắng mặt trong ca).
    failReason: {
      type: String,
      enum: [null, 'tab_switch', 'absent'],
      default: null,
    },
  },
  { timestamps: true }
);

// Mỗi thí sinh chỉ có 1 lượt thi cho mỗi kỳ thi.
examAttemptSchema.index({ event: 1, candidate: 1 }, { unique: true });

export const ExamAttempt = mongoose.model('ExamAttempt', examAttemptSchema);
