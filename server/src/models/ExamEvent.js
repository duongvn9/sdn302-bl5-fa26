// Kỳ thi do admin mở. Có mã để thí sinh nhập vào, khung giờ, và hạng bằng.
// Nhiều thí sinh cùng nhập 1 mã để thi đồng thời; mỗi người là 1 lượt thi riêng.
import mongoose from 'mongoose';

const examEventSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    code: { type: String, required: true, unique: true, uppercase: true, trim: true }, // mã vào thi
    licenseType: { type: mongoose.Schema.Types.ObjectId, ref: 'LicenseType', required: true },
    startAt: { type: Date, required: true }, // thời điểm mở
    endAt: { type: Date, required: true }, // thời điểm đóng
    status: { type: String, enum: ['scheduled', 'open', 'closed'], default: 'scheduled' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

// Kỳ thi có đang nhận thí sinh vào hay không (dựa trên trạng thái + khung giờ).
examEventSchema.methods.isJoinable = function () {
  const now = new Date();
  return this.status === 'open' && now >= this.startAt && now <= this.endAt;
};

export const ExamEvent = mongoose.model('ExamEvent', examEventSchema);
