// Người dùng: thí sinh (candidate) hoặc quản trị (admin).
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

export const usernamePattern = /^[a-z0-9][a-z0-9._-]{0,63}$/;
export const nameWithoutNumbers = [/^[^\p{N}]*$/u, 'Họ và tên không được chứa chữ số.'];

export function joinName({ familyName, middleName, givenName }) {
  return [familyName, middleName, givenName].filter(Boolean).join(' ');
}

const userSchema = new mongoose.Schema(
  {
    familyName: { type: String, trim: true, match: nameWithoutNumbers },
    middleName: { type: String, trim: true, match: nameWithoutNumbers },
    givenName: {
      type: String,
      trim: true,
      match: nameWithoutNumbers,
      required() {
        return !this.get('fullName');
      },
    },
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
    mustChangePassword: { type: Boolean, default: false },
    sessionVersion: { type: Number, default: 0 },
  },
  { timestamps: true }
);

// Hàm tiện ích: tạo user mới từ mật khẩu thô (tự băm bằng bcrypt).
userSchema.statics.hashPassword = function (password) {
  return bcrypt.hash(password, 10);
};

userSchema.statics.createWithPassword = async function ({
  familyName, middleName, givenName, username, email, phoneNumber, password, role,
}) {
  const passwordHash = await this.hashPassword(password);
  return this.create({ familyName, middleName, givenName, username, email, phoneNumber, passwordHash, role });
};

// So khớp mật khẩu khi đăng nhập.
userSchema.methods.checkPassword = function (password) {
  return bcrypt.compare(password, this.passwordHash);
};

// Khi trả về client thì bỏ passwordHash cho an toàn.
userSchema.methods.toSafeJSON = function () {
  return {
    id: this._id,
    // Chỉ ghép tên khi trả API. Hồ sơ cũ có thể vẫn lưu tên trong trường fullName.
    fullName: joinName(this) || this.get('fullName'),
    familyName: this.familyName,
    middleName: this.middleName,
    givenName: this.givenName,
    username: this.username,
    email: this.email,
    phoneNumber: this.phoneNumber,
    role: this.role,
    locked: this.locked,
    mustChangePassword: this.mustChangePassword,
  };
};

export const User = mongoose.model('User', userSchema);
