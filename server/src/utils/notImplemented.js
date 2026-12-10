// Dùng tạm cho các endpoint chưa làm: trả 501 kèm tên việc cần implement.
// Khi làm tính năng thật thì thay handler này bằng logic thực tế.
export const notImplemented = (what) => (req, res) => {
  res.status(501).json({ message: `TODO: chưa implement - ${what}` });
};
