// Chủ đề câu hỏi, ví dụ: Khái niệm & quy tắc, Biển báo, Sa hình...
import mongoose from 'mongoose';

const categorySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
  },
  { timestamps: true }
);

export const Category = mongoose.model('Category', categorySchema);
