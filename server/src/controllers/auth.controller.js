import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { env } from '../config/env.js';
import { User } from '../models/User.js';

const credentialsSchema = z.object({
  email: z.string().trim().toLowerCase().email('Email không hợp lệ.'),
  password: z.string().min(1),
});

const registrationSchema = credentialsSchema.extend({
  fullName: z.string().trim().min(1, 'Vui lòng nhập họ và tên.'),
  // bcrypt chỉ dùng tối đa 72 byte của mật khẩu.
  password: z.string().min(8, 'Mật khẩu phải có ít nhất 8 ký tự.').refine(
    (password) => Buffer.byteLength(password, 'utf8') <= 72,
    'Mật khẩu không được vượt quá 72 byte.'
  ),
});

function createSession(user) {
  const token = jwt.sign({ id: user.id, role: user.role }, env.jwtSecret, {
    algorithm: 'HS256',
    expiresIn: env.jwtExpiresIn,
  });
  return { token, user: user.toSafeJSON() };
}

export async function register(req, res) {
  const result = registrationSchema.safeParse(req.body);
  if (!result.success) {
    return res.status(400).json({ message: result.error.issues[0].message });
  }

  let user;
  try {
    // Chỉ nhận các trường đã khai báo, vai trò do schema User mặc định là candidate.
    user = await User.createWithPassword(result.data);
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ message: 'Email này đã được đăng ký.' });
    }
    throw error;
  }
  return res.status(201).json(createSession(user));
}

export async function login(req, res) {
  const result = credentialsSchema.safeParse(req.body);
  if (!result.success) {
    return res.status(400).json({ message: 'Vui lòng nhập email hợp lệ và mật khẩu.' });
  }

  const { email, password } = result.data;
  const user = await User.findOne({ email });
  if (!user || !(await user.checkPassword(password))) {
    return res.status(401).json({ message: 'Email hoặc mật khẩu không đúng.' });
  }
  return res.json(createSession(user));
}

export async function me(req, res) {
  const user = await User.findById(req.user.id);
  if (!user) {
    return res.status(401).json({ message: 'Tài khoản không còn tồn tại.' });
  }
  return res.json({ user: user.toSafeJSON() });
}
