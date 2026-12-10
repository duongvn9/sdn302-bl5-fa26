// Bọc handler async để lỗi tự động chuyển sang middleware xử lý lỗi,
// khỏi phải viết try/catch lặp lại ở mọi controller.
export const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);
