// M4 - Làm bài (lõi: trộn đề + đếm giờ + chấm điểm). Khung, chưa implement.
import { notImplemented } from '../utils/notImplemented.js';

// POST /api/attempts/join - thí sinh nhập mã kỳ thi để vào thi.
// TODO: kiểm tra kỳ thi joinable, nếu đã có attempt thì trả lại, chưa có thì
// TODO: dùng services/shuffle.buildShuffledExam để tạo đề đã trộn rồi lưu attempt.
export const join = notImplemented('vào thi bằng mã + tạo đề đã trộn');

// GET /api/attempts/:id - lấy đề đang làm (đã bỏ correctKey).
// TODO: dùng services/shuffle.toClientExam để ẩn đáp án đúng.
export const getExam = notImplemented('lấy đề đang làm (ẩn đáp án đúng)');

// PATCH /api/attempts/:id/answer - lưu đáp án thí sinh chọn cho 1 câu.
export const saveAnswer = notImplemented('lưu selectedKey cho 1 câu');

// POST /api/attempts/:id/submit - nộp bài và chấm điểm.
// TODO: dùng services/grading.gradeAttempt, cập nhật score/passed/status.
export const submit = notImplemented('nộp bài + chấm điểm');
