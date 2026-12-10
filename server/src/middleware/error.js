// Middleware xử lý lỗi tập trung. Mọi lỗi (kể cả từ asyncHandler) dồn về đây.

// Route không tồn tại -> 404.
export function notFound(req, res, next) {
  res.status(404).json({ message: `Không tìm thấy: ${req.method} ${req.originalUrl}` });
}

// Bắt mọi lỗi còn lại -> trả JSON gọn gàng.
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  console.error(err);
  const status = err.status || 500;
  res.status(status).json({
    message: err.message || 'Lỗi máy chủ',
  });
}
