// LÕI CỦA ỨNG DỤNG — trộn đề ngẫu nhiên riêng cho từng thí sinh.
//
// 1. Chọn câu theo CẤU TRÚC ĐỀ của hạng bằng (licenseType.structure): mỗi chương lấy đúng số câu
//    thường quy định (hạng B chuẩn Cục CSGT: Ch1:8, Ch2:1, Ch3:1, Ch4:1, Ch5:9, Ch6 Sa hình:9),
//    cộng thêm criticalCount câu điểm liệt (lấy từ bộ 60 câu điểm liệt). Nếu hạng bằng không khai
//    báo structure chi tiết thì bốc ngẫu nhiên đủ numQuestions từ ngân hàng câu hỏi.
// 2. Khi truyền { minImageCount } (ví dụ 3), đảm bảo đề luôn có ít nhất bấy nhiêu câu có hình ảnh
//    sa hình thật (ưu tiên câu sa hình Chương 6 có ảnh).
// 3. Trộn thứ tự các câu (mỗi thí sinh một thứ tự khác nhau).
// 4. Trong mỗi câu, trộn thứ tự các đáp án NHƯNG giữ nguyên "key" ("1".."4")
//    đi theo từng đáp án -> vẫn biết đáp án đúng qua correctKey, không theo vị trí.
// 5. Khi gửi về client thì dùng toClientExam để bỏ correctKey và isCritical.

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

function hasImage(q) {
  return Array.isArray(q.images) && q.images.length > 0;
}

// Nhận diện câu sa hình có ảnh thật (bộ 600 câu: câu 486..600 thuộc Chương 6 Sa hình).
function isSaHinhWithImage(q) {
  if (!hasImage(q)) return false;
  if (typeof q.number === 'number') return q.number >= 486;
  return true;
}

// questions: toàn bộ câu hỏi của hạng bằng (document hoặc object thường, có category, isCritical).
// licenseType: { numQuestions, structure: [{ category, count }], criticalCount }.
// options: { minImageCount = 0 } — số câu có ảnh sa hình tối thiểu bắt buộc trong mỗi đề.
export function buildShuffledExam(questions, licenseType, { minImageCount = 0 } = {}) {
  const { numQuestions, structure = [], criticalCount = 1 } = licenseType;
  const normalCount = numQuestions - criticalCount;
  if (normalCount < 0) {
    throw new Error(`criticalCount (${criticalCount}) vượt quá numQuestions (${numQuestions})`);
  }

  const normal = questions.filter((q) => !q.isCritical);
  const criticalPool = questions.filter((q) => q.isCritical);
  let pickedNormal;

  if (Array.isArray(structure) && structure.length > 0) {
    const total = structure.reduce((sum, s) => sum + s.count, 0) + criticalCount;
    if (total !== numQuestions) {
      throw new Error(`Cấu trúc đề có ${total} câu, không khớp numQuestions = ${numQuestions}`);
    }

    // category có thể là ObjectId nên so bằng String(), không so ===.
    pickedNormal = structure.flatMap((s) =>
      pick(
        normal.filter((q) => String(q.category) === String(s.category)),
        s.count,
        `chương ${s.category}`
      )
    );
  } else {
    // Hạng bằng không cấu hình structure theo chương -> bốc ngẫu nhiên từ toàn bộ câu thường.
    pickedNormal = pick(normal, normalCount, 'câu hỏi thường');
  }

  // Đảm bảo tối thiểu `minImageCount` câu có hình ảnh sa hình thật trong đề.
  if (minImageCount > 0) {
    if (normalCount < minImageCount) {
      throw new Error(
        `Số câu thường của đề (${normalCount}) nhỏ hơn số câu hình ảnh sa hình tối thiểu (${minImageCount})`
      );
    }

    const saHinhCandidates = normal.filter(isSaHinhWithImage);
    const imagePool = saHinhCandidates.length >= minImageCount ? saHinhCandidates : normal.filter(hasImage);
    if (imagePool.length < minImageCount) {
      throw new Error(
        `Ngân hàng không đủ câu có hình ảnh sa hình: cần ít nhất ${minImageCount}, có ${imagePool.length}`
      );
    }

    const imageIds = new Set(imagePool.map((q) => String(q._id)));
    const currentQualifying = pickedNormal.filter((q) => imageIds.has(String(q._id)));
    const deficit = minImageCount - currentQualifying.length;

    if (deficit > 0) {
      const pickedIds = new Set(pickedNormal.map((q) => String(q._id)));
      const replacements = pick(
        imagePool.filter((q) => !pickedIds.has(String(q._id))),
        deficit,
        'câu có hình ảnh sa hình'
      );
      const replaceableIndices = shuffle(
        pickedNormal
          .map((q, idx) => (!imageIds.has(String(q._id)) ? idx : -1))
          .filter((idx) => idx !== -1)
      );
      pickedNormal = [...pickedNormal];
      for (let i = 0; i < deficit; i++) {
        pickedNormal[replaceableIndices[i]] = replacements[i];
      }
    }
  }

  const picked = [...pickedNormal, ...pick(criticalPool, criticalCount, 'câu điểm liệt')];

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
