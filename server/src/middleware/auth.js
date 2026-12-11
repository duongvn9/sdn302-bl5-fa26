import jwt from 'jsonwebtoken';
import { isObjectIdOrHexString } from 'mongoose';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const requireSession = asyncHandler(async (req, res, next) => {
  const bearer = /^Bearer\s+(\S+)$/i.exec(req.get('Authorization') ?? '');
  if (!bearer) {
    return res.status(401).json({ message: 'Vui lòng đăng nhập.' });
  }

  let payload;
  try {
    payload = jwt.verify(bearer[1], env.jwtSecret, { algorithms: ['HS256'] });
  } catch {
    return res.status(401).json({ message: 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.' });
  }
  const { id, role, version = 0 } = payload;
  if (!isObjectIdOrHexString(id) || !['admin', 'candidate'].includes(role)) {
    return res.status(401).json({ message: 'Phiên đăng nhập không hợp lệ.' });
  }

  // JWT cũ tương đương phiên 0. Khi khóa hoặc đổi mật khẩu, phiên cũ bị thu hồi.
  const account = await User.findById(id).select('-passwordHash');
  if (!account || account.locked || account.sessionVersion !== version || account.role !== role) {
    return res.status(401).json({ message: 'Phiên đăng nhập đã hết hiệu lực.' });
  }
  req.account = account;
  req.user = { id, role: account.role };
  return next();
});

export function requireAuth(req, res, next) {
  return requireSession(req, res, (error) => {
    if (error) return next(error);
    if (req.account.mustChangePassword) {
      return res.status(403).json({ message: 'Bạn cần đổi mật khẩu tạm để tiếp tục.' });
    }
    return next();
  });
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user?.role)) {
      return res.status(403).json({ message: 'Bạn không có quyền thực hiện thao tác này.' });
    }
    return next();
  };
}
