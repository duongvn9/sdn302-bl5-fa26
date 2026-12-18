// M2 - Ngân hàng câu hỏi. Route đã chặn quyền admin ở question.routes.js.
import { isValidObjectId } from 'mongoose';
import { asyncHandler } from '../utils/asyncHandler.js';
import { notImplemented } from '../utils/notImplemented.js';
import { Question } from '../models/Question.js';

// Id sai định dạng thì Mongoose ném lỗi 500, nên chặn sớm bằng 400.
const invalidId = (res) => res.status(400).json({ message: 'Id câu hỏi không hợp lệ.' });

// Lấy danh sách câu hỏi: lọc theo chương, tìm theo nội dung, phân trang.
// Ví dụ: GET /api/questions?category=<id>&search=biển báo&page=2&limit=20
export const list = asyncHandler(async (req, res) => {
  const page = Math.max(Number(req.query.page) || 1, 1);
  const limit = Math.min(Math.max(Number(req.query.limit) || 20, 1), 100);

  const filter = {};
  if (req.query.category) {
    if (!isValidObjectId(req.query.category)) {
      return res.status(400).json({ message: 'Id chủ đề không hợp lệ.' });
    }
    filter.category = req.query.category;
  }
  if (req.query.isCritical) filter.isCritical = req.query.isCritical === 'true';
  // Chỉ nhận search dạng chuỗi (?search=a&search=b sẽ thành mảng nên bỏ qua).
  if (typeof req.query.search === 'string' && req.query.search) {
    // Thoát ký tự đặc biệt để người dùng gõ "(" hay "?" không làm hỏng regex.
    const keyword = req.query.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.content = { $regex: keyword, $options: 'i' };
  }

  const total = await Question.countDocuments(filter);
  const items = await Question.find(filter)
    .populate('category', 'name') // kèm tên chương để hiện trên bảng
    .sort({ number: 1, createdAt: 1 })
    .skip((page - 1) * limit)
    .limit(limit);

  res.json({ items, total, page, limit, totalPages: Math.ceil(total / limit) });
});

// Xem chi tiết 1 câu hỏi (admin được xem cả đáp án đúng).
export const getOne = asyncHandler(async (req, res) => {
  if (!isValidObjectId(req.params.id)) return invalidId(res);
  const question = await Question.findById(req.params.id).populate('category', 'name');
  if (!question) {
    return res.status(404).json({ message: 'Không tìm thấy câu hỏi.' });
  }
  res.json(question);
});

// Kiểm tra dữ liệu câu hỏi; trả về câu báo lỗi, hoặc null nếu hợp lệ.
export function checkBody(body) {
  const { content, options, correctKey } = body;
  if (typeof content !== 'string' || !content.trim()) return 'Vui lòng nhập nội dung câu hỏi.';
  if (!Array.isArray(options) || options.length < 2) return 'Câu hỏi cần ít nhất 2 đáp án.';
  if (options.some((o) => !o || !o.key || typeof o.text !== 'string' || !o.text.trim())) {
    return 'Mỗi đáp án cần có key và nội dung.';
  }
  if (body.category && !isValidObjectId(body.category)) return 'Id chủ đề không hợp lệ.';
  // Id hạng sai định dạng thì Mongoose ném CastError (500), nên chặn sớm bằng 400.
  if (
    body.licenseTypes !== undefined &&
    (!Array.isArray(body.licenseTypes) || !body.licenseTypes.every((id) => isValidObjectId(id)))
  ) {
    return 'Danh sách hạng bằng không hợp lệ.';
  }

  const keys = options.map((o) => String(o.key));
  if (new Set(keys).size !== keys.length) return 'Các key đáp án không được trùng nhau.';
  // Chấm điểm so theo key, nên correctKey bắt buộc phải là key của một đáp án.
  if (!keys.includes(String(correctKey))) return 'correctKey phải trùng key của một đáp án.';
  return null;
}

// Chỉ lấy các trường được phép, bỏ qua trường lạ client gửi lên.
function pickFields(body) {
  const { content, images, options, correctKey, category, licenseTypes, isCritical } = body;
  // category rỗng -> null để bỏ chủ đề (nếu để undefined thì Mongoose bỏ qua, không xóa được).
  return { content, images, options, correctKey, category: category || null, licenseTypes, isCritical };
}

// Thêm câu hỏi mới (câu admin tự thêm thì không có `number`).
export const create = asyncHandler(async (req, res) => {
  const error = checkBody(req.body);
  if (error) return res.status(400).json({ message: error });

  const question = await Question.create(pickFields(req.body));
  res.status(201).json(question);
});

// Sửa câu hỏi.
export const update = asyncHandler(async (req, res) => {
  if (!isValidObjectId(req.params.id)) return invalidId(res);
  const error = checkBody(req.body);
  if (error) return res.status(400).json({ message: error });

  const question = await Question.findByIdAndUpdate(req.params.id, pickFields(req.body), {
    new: true,
    runValidators: true,
  });
  if (!question) {
    return res.status(404).json({ message: 'Không tìm thấy câu hỏi.' });
  }
  res.json(question);
});

// Xóa câu hỏi. Các lượt thi cũ đã lưu bản đề riêng nên không bị ảnh hưởng.
export const remove = asyncHandler(async (req, res) => {
  if (!isValidObjectId(req.params.id)) return invalidId(res);
  const question = await Question.findByIdAndDelete(req.params.id);
  if (!question) {
    return res.status(404).json({ message: 'Không tìm thấy câu hỏi.' });
  }
  res.json({ message: 'Đã xóa câu hỏi.' });
});

export const uploadImage = notImplemented('upload ảnh biển báo -> trả URL ảnh (Cloudinary/thư mục tĩnh)');
