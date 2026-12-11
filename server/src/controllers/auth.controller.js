import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { env } from '../config/env.js';
import { User, usernamePattern } from '../models/User.js';
import { newPasswordSchema } from '../utils/passwordRules.js';

const credentialsSchema = z.object({
  username: z.string().trim().toLowerCase().regex(usernamePattern),
  password: z.string().min(1),
});
const changePasswordSchema = z.object({ password: newPasswordSchema });

function createSession(user) {
  const token = jwt.sign({ id: user.id, role: user.role, version: user.sessionVersion }, env.jwtSecret, {
    algorithm: 'HS256',
    expiresIn: env.jwtExpiresIn,
  });
  return { token, user: user.toSafeJSON() };
}

export async function login(req, res) {
  const result = credentialsSchema.safeParse(req.body);
  if (!result.success) {
    return res.status(400).json({ message: 'Vui lòng nhập tên tài khoản hợp lệ và mật khẩu.' });
  }

  const { username, password } = result.data;
  const user = await User.findOne({ username });
  if (!user || !(await user.checkPassword(password))) {
    return res.status(401).json({ message: 'Tên tài khoản hoặc mật khẩu không đúng.' });
  }
  if (user.locked) {
    return res.status(403).json({ message: 'Tài khoản đã bị khóa.' });
  }
  return res.json(createSession(user));
}

export function me(req, res) {
  return res.json({ user: req.account.toSafeJSON() });
}

export async function changeTemporaryPassword(req, res) {
  const result = changePasswordSchema.safeParse(req.body);
  if (!result.success) {
    return res.status(400).json({ message: result.error.issues[0].message });
  }
  if (!req.account.mustChangePassword) {
    return res.status(409).json({ message: 'Tài khoản không còn yêu cầu đổi mật khẩu tạm.' });
  }

  const { password } = result.data;
  // Dùng cùng điều kiện khi đọc và ghi để không ghi đè nếu admin cấp lại mật khẩu giữa chừng.
  const filter = {
    _id: req.account.id,
    mustChangePassword: true,
    sessionVersion: req.account.sessionVersion,
    locked: { $ne: true },
  };
  const account = await User.findOne(filter);
  if (!account) return res.status(401).json({ message: 'Phiên đăng nhập đã hết hiệu lực.' });
  if (await account.checkPassword(password)) {
    return res.status(400).json({ message: 'Mật khẩu mới phải khác mật khẩu tạm.' });
  }
  const user = await User.findOneAndUpdate(filter, {
    $set: { passwordHash: await User.hashPassword(password), mustChangePassword: false },
    $inc: { sessionVersion: 1 },
  }, { new: true });
  if (!user) return res.status(401).json({ message: 'Phiên đăng nhập đã hết hiệu lực.' });
  return res.set('Cache-Control', 'no-store').json(createSession(user));
}
