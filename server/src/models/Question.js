// Câu hỏi trong ngân hàng đề.
// Mỗi đáp án (option) có 1 "key" CỐ ĐỊNH (A/B/C/D). Dù sau này trộn thứ tự
// đáp án thế nào thì vẫn biết đáp án đúng nhờ so theo key, không so theo vị trí.
import mongoose from 'mongoose';

const optionSchema = new mongoose.Schema(
  {
    key: { type: String, required: true }, // 'A' | 'B' | 'C' | 'D' - không đổi
    text: { type: String, required: true },
  },
  { _id: false }
);

const questionSchema = new mongoose.Schema(
  {
    content: { type: String, required: true }, // nội dung câu hỏi
    imageUrl: { type: String, default: '' }, // ảnh biển báo (nếu có), lưu URL
    options: {
      type: [optionSchema],
      validate: (v) => v.length >= 2, // tối thiểu 2 đáp án
    },
    correctKey: { type: String, required: true }, // key của đáp án đúng, ví dụ 'B'
    category: { type: mongoose.Schema.Types.ObjectId, ref: 'Category' },
    licenseTypes: [{ type: mongoose.Schema.Types.ObjectId, ref: 'LicenseType' }],
    isCritical: { type: Boolean, default: false }, // câu điểm liệt
  },
  { timestamps: true }
);

export const Question = mongoose.model('Question', questionSchema);
