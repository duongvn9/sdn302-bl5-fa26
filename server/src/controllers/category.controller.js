// M2 - Chủ đề câu hỏi (CRUD). Route đã chặn quyền admin ở category.routes.js.
import { isValidObjectId } from 'mongoose';
import { asyncHandler } from '../utils/asyncHandler.js';
import { Category } from '../models/Category.js';
import { Question } from '../models/Question.js';
import { LicenseType } from '../models/LicenseType.js';

// Id sai định dạng thì Mongoose ném lỗi 500, nên chặn sớm bằng 400.
const invalidId = (res) => res.status(400).json({ message: 'Id chủ đề không hợp lệ.' });

// Lấy danh sách chủ đề.
export const list = asyncHandler(async (req, res) => {
  const categories = await Category.find().sort({ createdAt: 1 });
  res.json(categories);
});

// Thêm chủ đề mới.
export const create = asyncHandler(async (req, res) => {
  const { name, description } = req.body;
  if (!name || !name.trim()) {
    return res.status(400).json({ message: 'Vui lòng nhập tên chủ đề.' });
  }
  const category = await Category.create({ name, description });
  res.status(201).json(category);
});

// Sửa chủ đề.
export const update = asyncHandler(async (req, res) => {
  if (!isValidObjectId(req.params.id)) return invalidId(res);
  const { name, description } = req.body;
  if (!name || !name.trim()) {
    return res.status(400).json({ message: 'Vui lòng nhập tên chủ đề.' });
  }
  // new: true -> trả về bản đã sửa.
  const category = await Category.findByIdAndUpdate(
    req.params.id,
    { name, description },
    { new: true }
  );
  if (!category) {
    return res.status(404).json({ message: 'Không tìm thấy chủ đề.' });
  }
  res.json(category);
});

// Xóa chủ đề.
export const remove = asyncHandler(async (req, res) => {
  if (!isValidObjectId(req.params.id)) return invalidId(res);
  // Còn câu hỏi hoặc cấu trúc đề đang dùng chủ đề này thì không cho xóa.
  const inQuestion = await Question.exists({ category: req.params.id });
  const inLicense = await LicenseType.exists({ 'structure.category': req.params.id });
  if (inQuestion || inLicense) {
    return res.status(409).json({ message: 'Chủ đề đang được sử dụng, không thể xóa.' });
  }
  const category = await Category.findByIdAndDelete(req.params.id);
  if (!category) {
    return res.status(404).json({ message: 'Không tìm thấy chủ đề.' });
  }
  res.json({ message: 'Đã xóa chủ đề.' });
});
