// Kỳ thi / ca thi do admin lên lịch theo ngày giờ và ca ấn định, gắn danh sách thí sinh được phân công.
// Khi đến khung giờ [startAt, endAt], ca thi tự động kích hoạt (open); hết endAt tự động đóng (closed).
import mongoose from 'mongoose';

const assignedCandidateSchema = new mongoose.Schema(
  {
    candidate: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    assignedAt: { type: Date, default: Date.now },
    // Cách xử lý khi thí sinh không vào thi trong ca được phân công:
    // null = chưa xử lý / bình thường, 'reassigned' = chuyển sang ca khác, 'absent_failed' = đánh trượt vắng thi
    absenceResolution: {
      type: String,
      enum: [null, 'reassigned', 'absent_failed'],
      default: null,
    },
    reassignedToEvent: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ExamEvent',
      default: null,
    },
    resolvedAt: { type: Date, default: null },
  },
  { _id: false }
);

const examEventSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    shift: {
      type: String,
      enum: ['morning', 'afternoon', 'evening', 'custom'],
      default: 'morning',
    },
    code: { type: String, required: true, unique: true, uppercase: true, trim: true }, // mã ca thi tự sinh
    licenseType: { type: mongoose.Schema.Types.ObjectId, ref: 'LicenseType', required: true },
    startAt: { type: Date, required: true }, // thời điểm bắt đầu ca
    endAt: { type: Date, required: true }, // thời điểm kết thúc ca
    status: { type: String, enum: ['scheduled', 'open', 'closed'], default: 'scheduled' },
    // Đánh dấu khi admin chủ động đóng ca sớm để không bị tự mở lại trong khung giờ cũ.
    manuallyClosed: { type: Boolean, default: false },
    // Danh sách thí sinh (role = candidate) được admin phân công vào ca thi này.
    assignedCandidates: { type: [assignedCandidateSchema], default: [] },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

// Tính trạng thái thực tế theo thời gian hiện tại (đến giờ ca thi tự kích hoạt sang 'open').
examEventSchema.methods.computeEffectiveStatus = function (now = new Date()) {
  if (this.manuallyClosed) return 'closed';
  if (now > new Date(this.endAt)) return 'closed';
  if (this.status === 'open' || now >= new Date(this.startAt)) return 'open';
  return 'scheduled';
};

// Ca thi đang mở cho thí sinh vào làm bài hay không.
examEventSchema.methods.isJoinable = function (now = new Date()) {
  return this.computeEffectiveStatus(now) === 'open';
};

// Đồng bộ trường status trong DB theo giờ hiện tại để các truy vấn thống kê luôn khớp thực tế.
examEventSchema.statics.syncStatuses = async function (now = new Date()) {
  await Promise.all([
    this.updateMany(
      { manuallyClosed: { $ne: true }, status: { $ne: 'closed' }, endAt: { $lt: now } },
      { $set: { status: 'closed' } }
    ),
    this.updateMany(
      {
        manuallyClosed: { $ne: true },
        status: 'scheduled',
        startAt: { $lte: now },
        endAt: { $gte: now },
      },
      { $set: { status: 'open' } }
    ),
  ]);
};

export const ExamEvent = mongoose.model('ExamEvent', examEventSchema);
