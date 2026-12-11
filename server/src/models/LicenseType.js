// Hạng bằng lái, ví dụ hạng B. Quy định số câu, thời gian, điểm đỗ, số câu điểm liệt.
import mongoose from 'mongoose';

const licenseTypeSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, trim: true }, // ví dụ "B"
    name: { type: String, required: true, trim: true }, // "Hạng B"
    numQuestions: { type: Number, required: true }, // số câu mỗi đề, ví dụ 30
    durationMinutes: { type: Number, required: true }, // thời gian làm bài, ví dụ 20
    passScore: { type: Number, required: true }, // số câu đúng tối thiểu để đỗ, ví dụ 27
    // Cấu trúc đề: mỗi chương (category) lấy bao nhiêu câu THƯỜNG (không tính câu điểm liệt).
    // Tổng các count + criticalCount phải bằng numQuestions (shuffle.js sẽ kiểm tra).
    structure: [
      {
        _id: false,
        category: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', required: true },
        count: { type: Number, required: true },
      },
    ],
    criticalCount: { type: Number, default: 1 }, // số câu điểm liệt trong mỗi đề
  },
  { timestamps: true }
);

export const LicenseType = mongoose.model('LicenseType', licenseTypeSchema);
