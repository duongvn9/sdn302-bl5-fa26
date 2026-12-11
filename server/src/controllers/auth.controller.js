import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { env } from '../config/env.js';
import { User, usernamePattern } from '../models/User.js';

const credentialsSchema = z.object({
  username: z.string().trim().toLowerCase().regex(usernamePattern),
  password: z.string().min(1),
});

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
