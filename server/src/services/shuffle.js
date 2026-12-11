// LÕI CỦA ỨNG DỤNG — trộn đề cho từng thí sinh.
//
// 1. Chọn câu theo CẤU TRÚC ĐỀ của hạng bằng (licenseType.structure): mỗi chương lấy đúng số câu
//    thường quy định, cộng thêm criticalCount câu điểm liệt. Câu điểm liệt chỉ lấy ở bước riêng,
//    nên đề luôn có ĐÚNG criticalCount câu điểm liệt (không bị dư khi bốc theo chương).
// 2. Trộn thứ tự các câu (mỗi thí sinh một thứ tự khác nhau).
// 3. Trong mỗi câu, trộn thứ tự các đáp án NHƯNG giữ nguyên "key" ("1".."4")
//    đi theo từng đáp án -> vẫn biết đáp án đúng qua correctKey, không theo vị trí.
// 4. Kết quả được lưu vào exam_attempts (kèm correctKey) để chấm sau, không trộn lại lúc nộp.
// 5. Khi gửi về client thì dùng toClientExam để bỏ correctKey (chống lộ đáp án trước khi nộp).

// Fisher-Yates: trả về MẢNG MỚI đã trộn, không sửa mảng gốc.
function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Lấy ngẫu nhiên `count` phần tử; thiếu câu thì báo lỗi ngay thay vì tạo đề thiếu.
function pick(pool, count, label) {
  if (pool.length < count) {
    throw new Error(`Ngân hàng không đủ câu cho ${label}: cần ${count}, có ${pool.length}`);
  }
  return shuffle(pool).slice(0, count);
}

// questions: toàn bộ câu hỏi của hạng bằng (document hoặc object thường, có category, isCritical).
// licenseType: { numQuestions, structure: [{ category, count }], criticalCount }.
// Trả về mảng câu đã trộn, đúng dạng attemptQuestionSchema trong models/ExamAttempt.js.
export function buildShuffledExam(questions, licenseType) {
  const { numQuestions, structure, criticalCount } = licenseType;

  const total = structure.reduce((sum, s) => sum + s.count, 0) + criticalCount;
  if (total !== numQuestions) {
    throw new Error(`Cấu trúc đề có ${total} câu, không khớp numQuestions = ${numQuestions}`);
  }

  // category có thể là ObjectId nên so bằng String(), không so ===.
  const normal = questions.filter((q) => !q.isCritical);
  const picked = [
    ...structure.flatMap((s) =>
      pick(
        normal.filter((q) => String(q.category) === String(s.category)),
        s.count,
        `chương ${s.category}`
      )
    ),
    ...pick(
      questions.filter((q) => q.isCritical),
      criticalCount,
      'câu điểm liệt'
    ),
  ];

  return shuffle(picked).map((q) => ({
    question: q._id,
    content: q.content,
    images: q.images,
    isCritical: q.isCritical,
    // Trộn vị trí đáp án; mỗi option vẫn mang key gốc của nó.
    options: shuffle(q.options.map((o) => ({ key: o.key, text: o.text }))),
    correctKey: q.correctKey, // chỉ dùng ở server để chấm
    selectedKey: null,
  }));
}

// Đề gửi cho thí sinh: chỉ giữ nội dung, ảnh, đáp án (key + text) và đáp án đã chọn.
// Bỏ correctKey (lộ đáp án) và isCritical (thi thật không cho biết câu nào là điểm liệt).
// Câu được xác định bằng vị trí trong mảng questions (thứ tự đã trộn và đã lưu).
export function toClientExam(attempt) {
  return {
    id: attempt._id,
    event: attempt.event,
    status: attempt.status,
    startedAt: attempt.startedAt,
    deadlineAt: attempt.deadlineAt,
    questions: attempt.questions.map((q) => ({
      content: q.content,
      images: q.images,
      options: q.options.map((o) => ({ key: o.key, text: o.text })),
      selectedKey: q.selectedKey,
    })),
  };
}
