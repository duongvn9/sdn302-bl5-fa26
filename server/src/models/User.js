// Người dùng: thí sinh (candidate) hoặc quản trị (admin).
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

export const usernamePattern = /^[a-z0-9][a-z0-9._-]{0,63}$/;

const userSchema = new mongoose.Schema(
  {
    fullName: { type: String, required: true, trim: true },
    familyName: { type: String, trim: true },
    middleName: { type: String, trim: true },
    givenName: { type: String, trim: true },
    // Cho phép các tài khoản cũ chưa được cấp tên đăng nhập cùng tồn tại trong DB.
    username: {
      type: String,
      required: true,
      unique: true,
      sparse: true,
      lowercase: true,
      trim: true,
      match: usernamePattern,
    },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phoneNumber: { type: String, trim: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['admin', 'candidate'], default: 'candidate' },
    locked: { type: Boolean, default: false },
    sessionVersion: { type: Number, default: 0 },
  },
  { timestamps: true }
);

// Hàm tiện ích: tạo user mới từ mật khẩu thô (tự băm bằng bcrypt).
userSchema.statics.hashPassword = function (password) {
  return bcrypt.hash(password, 10);
};

userSchema.statics.createWithPassword = async function ({
  fullName, familyName, middleName, givenName, username, email, phoneNumber, password, role,
}) {
  const passwordHash = await this.hashPassword(password);
  return this.create({ fullName, familyName, middleName, givenName, username, email, phoneNumber, passwordHash, role });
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
    familyName: this.familyName,
    middleName: this.middleName,
    givenName: this.givenName,
    username: this.username,
    email: this.email,
    phoneNumber: this.phoneNumber,
    role: this.role,
    locked: this.locked,
  };
};

export const User = mongoose.model('User', userSchema);
