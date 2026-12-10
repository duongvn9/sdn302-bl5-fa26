// Người dùng: thí sinh (candidate) hoặc quản trị (admin).
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const userSchema = new mongoose.Schema(
  {
    fullName: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['admin', 'candidate'], default: 'candidate' },
  },
  { timestamps: true }
);

// Hàm tiện ích: tạo user mới từ mật khẩu thô (tự băm bằng bcrypt).
userSchema.statics.createWithPassword = async function ({ fullName, email, password, role }) {
  const passwordHash = await bcrypt.hash(password, 10);
  return this.create({ fullName, email, passwordHash, role });
};

// So khớp mật khẩu khi đăng nhập.
userSchema.methods.checkPassword = function (password) {
  return bcrypt.compare(password, this.passwordHash);
};

// Khi trả về client thì bỏ passwordHash cho an toàn.
userSchema.methods.toSafeJSON = function () {
  return {
    id: this._id,
    fullName: this.fullName,
    email: this.email,
    role: this.role,
  };
};

export const User = mongoose.model('User', userSchema);
