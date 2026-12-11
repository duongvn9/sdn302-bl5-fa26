// Chấm điểm một lượt thi dựa trên bản đề đã trộn lưu trong exam_attempts.
//
// Nguyên tắc:
// - So selectedKey với correctKey của từng câu (tuyệt đối không so theo vị trí đáp án).
// - Đáp án bỏ trống (null/undefined) được tính là sai; nếu là câu điểm liệt thì trượt ngay.
// - Không hard-code ngưỡng điểm: luôn đọc passScore từ hạng bằng (licenseType).

// Trả về { score, total, passScore, passed, missedCritical }.
export function gradeAttempt(attempt, licenseType) {
  const questions = attempt.questions ?? [];
  const total = questions.length;
  const passScore = licenseType.passScore;

  // Mỗi câu chỉ đúng khi thí sinh có chọn và key trùng correctKey đã lưu lúc sinh đề.
  const isQuestionCorrect = (q) =>
    q.selectedKey !== null &&
    q.selectedKey !== undefined &&
    String(q.selectedKey) === String(q.correctKey);

  const score = questions.reduce((sum, q) => sum + (isQuestionCorrect(q) ? 1 : 0), 0);

  // Sai hoặc bỏ trống bất kỳ câu điểm liệt nào đều trượt, kể cả khi đủ điểm tổng.
  const missedCritical = questions.some((q) => Boolean(q.isCritical) && !isQuestionCorrect(q));
  const passed = score >= passScore && !missedCritical;

  return {
    score,
    total,
    passScore,
    passed,
    missedCritical,
  };
}
