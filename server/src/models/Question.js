// Câu hỏi trong ngân hàng đề.
// Mỗi đáp án (option) có 1 "key" CỐ ĐỊNH ("1".."4" theo bộ đề gốc). Dù sau này trộn thứ tự
// đáp án thế nào thì vẫn biết đáp án đúng nhờ so theo key, không so theo vị trí.
import mongoose from 'mongoose';

const optionSchema = new mongoose.Schema(
  {
    key: { type: String, required: true }, // '1' | '2' | '3' | '4' - không đổi
    text: { type: String, required: true },
  },
  { _id: false }
);

const questionSchema = new mongoose.Schema(
  {
    number: { type: Number, unique: true, sparse: true }, // số thứ tự trong bộ 600 câu gốc (câu admin tự thêm thì bỏ trống)
    content: { type: String, required: true }, // nội dung câu hỏi
    images: [{ type: String }], // URL ảnh biển báo/sa hình, ví dụ '/images/q036.webp' (có câu 2 ảnh)
    options: {
      type: [optionSchema],
      validate: (v) => v.length >= 2, // tối thiểu 2 đáp án
    },
    correctKey: { type: String, required: true }, // key của đáp án đúng, ví dụ '2'
    category: { type: mongoose.Schema.Types.ObjectId, ref: 'Category' }, // = chương trong bộ đề
    licenseTypes: [{ type: mongoose.Schema.Types.ObjectId, ref: 'LicenseType' }],
    isCritical: { type: Boolean, default: false }, // câu điểm liệt
  },
  { timestamps: true }
);

export const Question = mongoose.model('Question', questionSchema);
