// M2 - Hạng bằng lái (CRUD). Route đã chặn quyền admin ở licenseType.routes.js.
import { isValidObjectId } from 'mongoose';
import { asyncHandler } from '../utils/asyncHandler.js';
import { LicenseType } from '../models/LicenseType.js';
import { Question } from '../models/Question.js';
import { ExamEvent } from '../models/ExamEvent.js';

const invalidId = (res) => res.status(400).json({ message: 'Id hạng bằng không hợp lệ.' });

// Kiểm tra dữ liệu gửi lên; trả về câu báo lỗi, hoặc null nếu hợp lệ.
function checkBody(body) {
  const { code, name, numQuestions, durationMinutes, passScore } = body;
  if (typeof code !== 'string' || typeof name !== 'string' || !code.trim() || !name.trim()) {
    return 'Vui lòng nhập mã hạng và tên hạng.';
  }
  if (!(numQuestions > 0) || !(durationMinutes > 0) || !(passScore > 0)) {
    return 'Số câu, thời gian và điểm đỗ phải lớn hơn 0.';
  }
  if (Number(passScore) > Number(numQuestions)) return 'Điểm đỗ không được lớn hơn số câu mỗi đề.';
  return null;
}

// Cấu trúc đề (structure) phải cộng với số câu điểm liệt đúng bằng số câu mỗi đề,
// nếu lệch thì lúc thí sinh vào thi, buildShuffledExam sẽ báo lỗi và không sinh được đề.
// Mỗi dòng phải có chủ đề hợp lệ, số câu nguyên >= 1, và không trùng chủ đề
// (trùng thì shuffle bốc 2 lần cùng chương, dễ ra câu lặp).
export function checkStructure(structure, numQuestions, criticalCount) {
  if (structure === undefined || structure === null) return null;
  if (!Array.isArray(structure)) return 'Cấu trúc đề không hợp lệ.';
  if (structure.length === 0) return null;
  const seen = new Set();
  for (const s of structure) {
    if (!s || !isValidObjectId(s.category)) return 'Vui lòng chọn chủ đề cho mọi dòng trong cấu trúc đề.';
    const count = Number(s.count);
    if (!Number.isInteger(count) || count < 1) return 'Số câu của mỗi chủ đề phải là số nguyên lớn hơn 0.';
    if (seen.has(String(s.category))) return 'Mỗi chủ đề chỉ được xuất hiện một lần trong cấu trúc đề.';
    seen.add(String(s.category));
  }
  const normal = structure.reduce((sum, s) => sum + Number(s.count || 0), 0);
  const total = normal + Number(criticalCount);
  if (total === Number(numQuestions)) return null;
  return `Cấu trúc đề hiện có ${normal} câu thường + ${criticalCount} câu điểm liệt = ${total} câu, không khớp số câu mỗi đề (${numQuestions}).`;
}

// Chỉ lấy các trường được phép, bỏ qua trường lạ client gửi lên.
function pickFields(body) {
  const { code, name, numQuestions, durationMinutes, passScore, criticalCount, structure } = body;
  return { code, name, numQuestions, durationMinutes, passScore, criticalCount, structure };
}

// Lấy danh sách hạng bằng.
export const list = asyncHandler(async (req, res) => {
  const licenseTypes = await LicenseType.find().sort({ createdAt: 1 });
  res.json(licenseTypes);
});

// Thêm hạng bằng mới.
export const create = asyncHandler(async (req, res) => {
  const error =
    checkBody(req.body) ||
    checkStructure(req.body.structure, req.body.numQuestions, req.body.criticalCount ?? 1);
  if (error) return res.status(400).json({ message: error });

  // code là unique: trùng mã thì báo lỗi.
  if (await LicenseType.exists({ code: req.body.code })) {
    return res.status(409).json({ message: 'Mã hạng này đã tồn tại.' });
  }
  const licenseType = await LicenseType.create(pickFields(req.body));
  res.status(201).json(licenseType);
});

// Sửa hạng bằng (số câu, thời gian, điểm đỗ...).
export const update = asyncHandler(async (req, res) => {
  if (!isValidObjectId(req.params.id)) return invalidId(res);
  const error = checkBody(req.body);
  if (error) return res.status(400).json({ message: error });

  const current = await LicenseType.findById(req.params.id);
  if (!current) {
    return res.status(404).json({ message: 'Không tìm thấy hạng bằng.' });
  }

  // Không gửi structure (ví dụ gọi API thẳng) thì dùng structure đang lưu để kiểm tra.
  const structureError = checkStructure(
    req.body.structure ?? current.structure,
    req.body.numQuestions,
    req.body.criticalCount ?? current.criticalCount
  );
  if (structureError) return res.status(400).json({ message: structureError });

  // Trùng mã với hạng KHÁC thì báo lỗi.
  const same = await LicenseType.findOne({ code: req.body.code });
  if (same && String(same._id) !== req.params.id) {
    return res.status(409).json({ message: 'Mã hạng này đã tồn tại.' });
  }
  const licenseType = await LicenseType.findByIdAndUpdate(req.params.id, pickFields(req.body), {
    new: true,
    runValidators: true,
  });
  res.json(licenseType);
});

// Xóa hạng bằng.
export const remove = asyncHandler(async (req, res) => {
  if (!isValidObjectId(req.params.id)) return invalidId(res);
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
