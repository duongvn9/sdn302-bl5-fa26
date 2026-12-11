import jwt from 'jsonwebtoken';
import { isObjectIdOrHexString } from 'mongoose';
import { env } from '../config/env.js';

export function requireAuth(req, res, next) {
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
  const { id, role } = payload;
  if (!isObjectIdOrHexString(id) || !['admin', 'candidate'].includes(role)) {
    return res.status(401).json({ message: 'Phiên đăng nhập không hợp lệ.' });
  }

  req.user = { id, role };
  return next();
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user?.role)) {
      return res.status(403).json({ message: 'Bạn không có quyền thực hiện thao tác này.' });
    }
    return next();
  };
}
