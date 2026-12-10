// Middleware xác thực & phân quyền (khung — chưa implement).
//
// requireAuth: đọc JWT từ header Authorization, xác minh, gắn req.user.
// requireRole: kiểm tra req.user.role có nằm trong danh sách cho phép không.

export function requireAuth(req, res, next) {
  // TODO: lấy token "Bearer <token>" từ req.headers.authorization,
  // TODO: jwt.verify bằng env.jwtSecret, gắn req.user = { id, role },
  // TODO: nếu thiếu/sai token thì trả 401.
  return res.status(501).json({ message: 'TODO: requireAuth chưa implement' });
}

export function requireRole(...roles) {
  return (req, res, next) => {
    // TODO: nếu req.user.role không thuộc `roles` thì trả 403, ngược lại next().
    return res.status(501).json({ message: 'TODO: requireRole chưa implement' });
  };
}
