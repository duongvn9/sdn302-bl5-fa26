// M2 - Hạng bằng lái (CRUD). Route đã chặn quyền admin ở licenseType.routes.js.
import { asyncHandler } from '../utils/asyncHandler.js';
import { LicenseType } from '../models/LicenseType.js';
import { Question } from '../models/Question.js';
import { ExamEvent } from '../models/ExamEvent.js';

// Kiểm tra dữ liệu gửi lên; trả về câu báo lỗi, hoặc null nếu hợp lệ.
function checkBody(body) {
  const { code, name, numQuestions, durationMinutes, passScore } = body;
  if (!code || !name) return 'Vui lòng nhập mã hạng và tên hạng.';
  if (!(numQuestions > 0) || !(durationMinutes > 0) || !(passScore > 0)) {
    return 'Số câu, thời gian và điểm đỗ phải lớn hơn 0.';
  }
  if (passScore > numQuestions) return 'Điểm đỗ không được lớn hơn số câu mỗi đề.';
  return null;
}

// Lấy danh sách hạng bằng.
export const list = asyncHandler(async (req, res) => {
  const licenseTypes = await LicenseType.find().sort({ createdAt: 1 });
  res.json(licenseTypes);
});

// Thêm hạng bằng mới.
export const create = asyncHandler(async (req, res) => {
  const error = checkBody(req.body);
  if (error) return res.status(400).json({ message: error });

  // code là unique: trùng mã thì báo lỗi.
  if (await LicenseType.exists({ code: req.body.code })) {
    return res.status(409).json({ message: 'Mã hạng này đã tồn tại.' });
  }
  const licenseType = await LicenseType.create(req.body);
  res.status(201).json(licenseType);
});

// Sửa hạng bằng (số câu, thời gian, điểm đỗ...).
export const update = asyncHandler(async (req, res) => {
  const error = checkBody(req.body);
  if (error) return res.status(400).json({ message: error });

  // Trùng mã với hạng KHÁC thì báo lỗi.
  const same = await LicenseType.findOne({ code: req.body.code });
  if (same && String(same._id) !== req.params.id) {
    return res.status(409).json({ message: 'Mã hạng này đã tồn tại.' });
  }
  const licenseType = await LicenseType.findByIdAndUpdate(req.params.id, req.body, { new: true });
  if (!licenseType) {
    return res.status(404).json({ message: 'Không tìm thấy hạng bằng.' });
  }
  res.json(licenseType);
});

// Xóa hạng bằng.
export const remove = asyncHandler(async (req, res) => {
  // Còn kỳ thi hoặc câu hỏi dùng hạng này thì không cho xóa.
  const inEvent = await ExamEvent.exists({ licenseType: req.params.id });
  const inQuestion = await Question.exists({ licenseTypes: req.params.id });
  if (inEvent || inQuestion) {
    return res.status(409).json({ message: 'Hạng bằng đang được sử dụng, không thể xóa.' });
  }
  const licenseType = await LicenseType.findByIdAndDelete(req.params.id);
  if (!licenseType) {
    return res.status(404).json({ message: 'Không tìm thấy hạng bằng.' });
  }
  res.json({ message: 'Đã xóa hạng bằng.' });
});
