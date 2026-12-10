// LÕI CỦA ỨNG DỤNG (chưa implement) — trộn đề cho từng thí sinh.
//
// Ý tưởng sẽ làm:
// 1. Lấy ngẫu nhiên N câu từ ngân hàng theo hạng bằng.
// 2. Trộn thứ tự các câu (mỗi thí sinh một thứ tự khác nhau).
// 3. Trong mỗi câu, trộn thứ tự các đáp án NHƯNG giữ nguyên "key" (A/B/C/D)
//    đi theo từng đáp án -> vẫn biết đáp án đúng qua correctKey, không theo vị trí.
// 4. Lưu đề đã trộn (kèm correctKey) vào exam_attempts để chấm sau.
// 5. Khi gửi về client thì bỏ correctKey (chống lộ đáp án trước khi nộp).

// TODO: trộn ngẫu nhiên N câu từ danh sách câu hỏi (gợi ý: Fisher-Yates).
export function buildShuffledExam(questions, count) {
  // TODO: chọn ngẫu nhiên `count` câu, trộn câu, trộn đáp án, trả về mảng câu đã trộn.
  throw new Error('buildShuffledExam: chưa implement');
}

// TODO: bỏ correctKey trước khi trả đề về client.
export function toClientExam(attempt) {
  // TODO: map lại questions, chỉ giữ content/imageUrl/options(key,text)/selectedKey.
  throw new Error('toClientExam: chưa implement');
}
