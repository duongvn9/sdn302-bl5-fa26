# CLAUDE.md

Hướng dẫn cho Claude Code (và coding agent khác) khi làm việc trong repo này.

## Dự án là gì

DriveReady — phần mềm **thi sát hạch lý thuyết GPLX**, đồ án môn SDN302. Stack **MERN**
(MongoDB Atlas, Express, React + React-Bootstrap, Node), xác thực **JWT**. Hiện trạng:
mới có **khung dự án**; nghiệp vụ để trống, đánh dấu `TODO`, API trả `501`.

Giả định hiện tại: thi **hạng B** (30 câu, 20 phút, đỗ ≥ 27, có câu điểm liệt).
Nếu đổi hạng, chỉ cần thêm bản ghi trong `license_types`.

## Bố cục & nơi đặt code

- Backend ở `server/src`, dùng **ES modules** (`"type": "module"`, import/export).
- Thêm một endpoint: tạo handler trong `controllers/<module>.controller.js`, khai báo
  trong `routes/<module>.routes.js`, và route đã được gắn ở `routes/index.js` dưới `/api`.
- Logic nghiệp vụ nặng (trộn đề, chấm điểm) đặt trong `services/`, không nhét vào controller.
- Truy cập DB qua các model trong `models/`. Giữ **6 collection** hiện có, đừng tự thêm
  collection mới nếu chưa thống nhất trong nhóm.
- Frontend ở `client/src`: trang trong `pages/` (và `pages/admin/`), gọi API qua
  `api/axios.js`, trạng thái đăng nhập qua `context/AuthContext.jsx`.

## Quy ước code

- **Giữ đơn giản, dễ đọc.** Ưu tiên luồng rõ ràng hơn là trừu tượng hóa. Đây là đồ án
  để người khác đọc hiểu, nên viết thẳng, ít tầng.
- **Chú thích bằng tiếng Việt**, giải thích *tại sao* ở những chỗ dễ hiểu nhầm
  (nhất là trộn đề và chấm điểm).
- Controller async nên bọc bằng `utils/asyncHandler.js` để lỗi tự về middleware lỗi.
- Khi làm xong một việc, thay `notImplemented(...)` / `throw new Error('... chưa implement')`
  bằng logic thật và bỏ `TODO` tương ứng.
- Đặt tên route tiếng Anh, số nhiều: `/api/questions`, `/api/exam-events`, `/api/attempts`.

## Nguyên tắc quan trọng của nghiệp vụ (đừng phá vỡ)

1. **Không gửi `correctKey`/đáp án đúng về client trước khi thí sinh nộp bài.** Khi trả đề
   cho client phải lọc bỏ `correctKey` (xem `services/shuffle.js → toClientExam`).
2. **Trộn đáp án nhưng key đi theo đáp án.** Chấm bằng cách so `selectedKey` với
   `correctKey`, không bao giờ so theo vị trí/chỉ số.
3. **Lưu đề đã trộn trong `exam_attempts`.** Mỗi thí sinh một đề riêng; chấm dựa trên bản
   đã lưu, không trộn lại lúc nộp.
4. Phân quyền: thao tác quản trị (câu hỏi, kỳ thi, thống kê) yêu cầu `requireRole('admin')`.

## Chạy & kiểm tra

- Cài: `npm run install:all`. Chạy: `npm run dev` (server :5000, client :5173).
- Cần `server/.env` (xem `.env.example`): `MONGODB_URI`, `JWT_SECRET`.
- Test: `npm test` trong `server/` (dùng `node:test` có sẵn, file `*.test.js`). Khi thêm logic lõi
  (shuffle, grading) nên viết test cho nó trước.
- Kiểm tra nhanh server sống: `GET /health`.

## Theo dõi tiến độ (`PROGRESS.md`)

- Trước khi làm, mở `PROGRESS.md` để xem task của mình, phụ thuộc và mục "Làm được ngay".
  Chỉ nhận task mà mọi phụ thuộc đã `[x]`.
- **Làm xong và kiểm tra chạy được một task thì tick `[x]` cho task đó trong `PROGRESS.md`**
  cùng với thay đổi code. Đồng thời cập nhật mục "Làm được ngay": bỏ task vừa xong,
  thêm các task vừa được mở khóa.
- Không tick task chưa chạy được hoặc mới làm một phần. Phát sinh task mới thì thêm vào đúng
  module, giữ cách đặt mã (ví dụ `M2.8`) và ghi phụ thuộc.

## Git

Quy trình bắt buộc khi làm tính năng mới (chi tiết trong `AGENT.md`):

1. Đọc code và kiểm tra trạng thái Git trên nhánh người dùng đang mở.
2. Lên kế hoạch (file sửa, API/model/trang ảnh hưởng, các bước) rồi mới code.
3. Giữ nguyên nhánh hiện tại trong suốt quá trình làm việc và khi bàn giao. Chỉ tạo, chuyển,
   cập nhật hoặc xóa nhánh khi người dùng yêu cầu rõ thao tác đó.
4. Kiểm tra code và để lại thay đổi trong workspace. Chỉ stage, commit, push, mở PR hoặc merge
   khi người dùng yêu cầu rõ thao tác đó.

Khác:

- Commit gọn, mô tả bằng tiếng Việt. Không push thẳng lên `main`.
- **Không ghi công AI.** Commit và PR không có dòng `Co-Authored-By: Claude`,
  `Claude-Session` hay "Generated with Claude Code"; tác giả chỉ là thành viên nhóm.
  `.claude/settings.json` đã tắt sẵn phần ghi công tự động này.
