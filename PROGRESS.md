# PROGRESS — Tiến độ dự án DriveReady

File này theo dõi toàn bộ task của nhóm: ai làm, phụ thuộc task nào, đã xong chưa.

**Cách dùng**

- `[x]` = đã xong (đã chạy thử được và đã merge vào `main`). `[ ]` = chưa xong.
- Một task **làm được ngay** khi mọi task ở cột "Phụ thuộc" đã `[x]`.
- Làm xong task nào thì tick `[x]` **trong cùng PR** với code của task đó, rồi cập nhật
  mục [Làm được ngay](#làm-được-ngay) nếu có task mới được mở khóa.
- Đổi người làm hoặc thêm task thì sửa trực tiếp ở đây, giữ đúng mã task.

**Thành viên:** Dương (trưởng nhóm) · Đạt · Hiếu · Bảo · Nhất

---

## Làm được ngay

Những task không phải chờ ai (phụ thuộc đã xong hết). Ưu tiên làm từ trên xuống.

| Task | Người làm | Ghi chú |
|------|-----------|---------|
| **M2.1** API chủ đề (categories) | Hiếu | |
| **M2.2** API hạng bằng (license-types) | Hiếu | |
| **M2.3** API danh sách / chi tiết câu hỏi | Hiếu | |
| **M2.4** API thêm / sửa / xóa câu hỏi | Hiếu | |
| **M2.5** Upload ảnh câu hỏi | Hiếu | |
| **M5.0** Dữ liệu lượt thi mẫu để test thống kê | Nhất | Giúp M5 không phải chờ M4 |

---

## Sơ đồ phụ thuộc

```
T0 (khung + DB) ──┬─> M1.1 ─> M1.2 ─> M1.3 ─> M1.4 ─> M1.5
                  │                    │
                  │        (mọi trang cần đăng nhập đều chờ M1.4)
                  │
                  ├─> M2.1, M2.2 ─────────────> M2.6
                  ├─> M2.3, M2.4, M2.5 ────────> M2.7
                  │
                  ├─> M3.1 ─> M3.2 ─> M3.3
                  │
                  ├─> M4.1 ─> M4.2 ─> M4.3 ─> M4.4 ─> M4.5
                  │             ▲ cần M1.2, M3.1    │
                  │             └──────────── M3.4  │
                  │                                 ▼
                  └─> M5.0 ─> M5.1, M5.2, M5.3 ─> M5.4, M5.5
                                                   (M5.1 chốt format với M4.4)

Tất cả ─> I.1 ─> I.2 ─> I.3
```

---

## T0 — Nền tảng

- [x] **T0.1** Khung dự án MERN (thư mục, route, trang placeholder) — Dương
- [x] **T0.2** MongoDB Atlas + seed 600 câu, admin, hạng B, 6 chương — Dương, Hiếu

## M1 — Xác thực (Đạt)

- [x] **M1.1** API `POST /auth/login`: đăng nhập bằng tên tài khoản được cấp, kiểm tra mật khẩu bcrypt, phát JWT.
  Phụ thuộc: T0.2
- [x] **M1.2** Middleware `requireAuth` (đọc `Bearer` token, gắn `req.user`, sai thì 401) và
  `requireRole` (sai quyền thì 403). Phụ thuộc: M1.1
- [x] **M1.3** API `GET /auth/me`. Phụ thuộc: M1.2
- [x] **M1.4** Client: interceptor gắn token trong `api/axios.js`; `AuthContext` login / logout,
  lưu token, khôi phục đăng nhập khi F5. Phụ thuộc: M1.1, M1.3
- [x] **M1.5** Trang Login; Navbar hiện menu theo vai trò. Phụ thuộc: M1.4
- [x] **M1.6** Trang và API quản lý tài khoản cho admin: xem danh sách, cấp tài khoản, đặt lại mật khẩu,
  khóa và mở khóa. Thu hồi phiên cũ khi khóa hoặc đặt lại mật khẩu. Phụ thuộc: M1.2, M1.4
- [x] **M1.7** Bố cục quản trị dùng chung sidebar, tiêu đề và khung nội dung. Sidebar đánh dấu mục hiện tại
  và hỗ trợ menu trên điện thoại.
  Phụ thuộc: M1.6
- [x] **M1.8** Tìm kiếm, lọc theo vai trò và trạng thái, sắp xếp theo tên và phân trang có STT.
  Phụ thuộc: M1.6
- [x] **M1.9** Cấp tài khoản với họ, tên đệm, tên và thông tin liên hệ (email, số điện thoại).
  Phụ thuộc: M1.6
- [x] **M1.10** Hộp thoại chi tiết tài khoản và các thao tác quản lý, giữ bộ lọc và phân trang trên danh sách.
  Phụ thuộc: M1.8, M1.9
- [x] **M1.11** Tự sinh tên đăng nhập từ tên, chữ cái đầu của họ và tên đệm, kèm số thứ tự từ 1. Hiển thị mật khẩu tạm khi cấp.
  Phụ thuộc: M1.9
- [x] **M1.12** Điều hướng sau đăng nhập theo vai trò (`/admin`, `/candidate`), bỏ route và liên kết đến các trang giữ chỗ.
  Phụ thuộc: M1.5
- [x] **M1.13** Giao diện trang thí sinh với hồ sơ tài khoản, trạng thái vào thi và điều hướng đăng xuất.
  Phụ thuộc: M1.12
- [x] **M1.14** Lưu họ, tên đệm và tên riêng trong model User. Ghép tên hiển thị khi trả API và hỗ trợ hồ sơ cũ.
  Phụ thuộc: M1.9
- [x] **M1.15** Bắt buộc đổi mật khẩu tạm ngay trên trang đăng nhập, kiểm tra mật khẩu mới và thu hồi phiên cũ sau khi đổi.
  Phụ thuộc: M1.11, M1.12

## M2 — Ngân hàng câu hỏi & quản trị (Hiếu)

- [x] **M2.1** API CRUD chủ đề `/categories`. Phụ thuộc: T0.2
- [x] **M2.2** API CRUD hạng bằng `/license-types`. Phụ thuộc: T0.2
- [x] **M2.3** API `GET /questions` (lọc theo chương, tìm theo nội dung, phân trang) và
  `GET /questions/:id`. Phụ thuộc: T0.2
- [x] **M2.4** API thêm / sửa / xóa câu hỏi (kiểm tra `correctKey` nằm trong `options`).
  Phụ thuộc: T0.2
- [ ] **M2.5** Upload ảnh bằng multer vào `data/questions/images`, trả URL `/images/...`.
  Phụ thuộc: T0.2
- [x] **M2.6** Trang admin Categories, LicenseTypes. Phụ thuộc: M2.1, M2.2, M1.4
- [x] **M2.7** Trang admin Questions (bảng, lọc, form thêm/sửa, upload ảnh).
  Phụ thuộc: M2.3, M2.4, M2.5, M1.4
- [ ] **M2.8** Sửa cấu trúc đề (chủ đề + số câu) trong form hạng bằng, server kiểm tra từng dòng
  và tổng câu. Phụ thuộc: M2.2, M2.6
- [ ] **M2.9** Ô chọn hạng bằng (`licenseTypes`) trong form câu hỏi; gắn hạng A cho 250 câu xe máy
  (`npm run seed:license-a`). Phụ thuộc: M2.4, M2.7

## M3 — Quản lý kỳ thi (Bảo)

- [x] **M3.1** API CRUD `/exam-events`, tự sinh mã kỳ thi không trùng, phân công danh sách thí sinh. Phụ thuộc: T0.2
- [x] **M3.2** API mở / đóng kỳ thi, tự động kích hoạt ca theo khung giờ (`isJoinable`), xử lý thí sinh vắng mặt (chuyển ca / đánh trượt). Phụ thuộc: M3.1
- [x] **M3.3** Trang admin ExamEvents (lên lịch ca, phân công thí sinh, theo dõi kết quả & vi phạm, xử lý vắng mặt). Phụ thuộc: M3.1, M3.2, M1.4
- [x] **M3.4** Trang JoinExam & danh sách ca được phân công: vào phòng thi → gọi `POST /attempts/join` → chuyển sang phòng thi.
  Phụ thuộc: M4.2, M1.4
- [ ] **M3.5** Chọn hạng thi khi lên lịch / sửa ca thi (chặn đổi hạng khi ca đã có lượt làm bài).
  Phụ thuộc: M3.1, M3.3, M2.2

## M4 — Làm bài, phần lõi (Dương)

- [x] **M4.1** `buildShuffledExam` (chọn câu theo cấu trúc đề hạng B, có câu điểm liệt; trộn câu
  và trộn đáp án giữ `key`) và `toClientExam` (bỏ `correctKey`). Phụ thuộc: T0.2
- [x] **M4.2** API `POST /attempts/join`: kiểm tra kỳ thi mở, mỗi thí sinh 1 lượt, tạo attempt
  đã trộn, đặt `deadlineAt`. Phụ thuộc: M4.1, M1.2, M3.1
- [x] **M4.3** API `GET /attempts/:id` và `PATCH /attempts/:id/answer`: chỉ chủ lượt thi, chặn
  khi đã nộp hoặc quá giờ. Phụ thuộc: M4.2
- [x] **M4.4** `gradeAttempt` và API `POST /attempts/:id/submit`; quá `deadlineAt` thì tự chấm
  (không tin đồng hồ client). Phụ thuộc: M4.3
- [x] **M4.5** Trang ExamRoom: hiển thị đề, ảnh, đếm ngược, chọn đáp án, nộp bài.
  Phụ thuộc: M4.3, M4.4, M1.4

## M5 — Kết quả & thống kê (Nhất)

- [x] **M5.0** Script tạo vài kỳ thi + lượt thi mẫu (đã chấm) để test thống kê khi M4 chưa xong.
  Phụ thuộc: T0.2
- [x] **M5.1** API `GET /attempts/:id/result`: điểm, đỗ/trượt, chi tiết từng câu (lúc này mới
  trả đáp án đúng). Phụ thuộc: M5.0 (chốt format với M4.4)
- [x] **M5.2** API `GET /stats/events/:eventId`: bảng điểm theo kỳ thi bằng aggregation
  (số thí sinh, tỉ lệ đỗ, điểm TB). Phụ thuộc: M5.0
- [x] **M5.3** API `GET /stats/overview`: thống kê tổng quan. Phụ thuộc: M5.0
- [x] **M5.4** Trang Result. Phụ thuộc: M5.1, M1.4
- [x] **M5.5** Trang Scoreboard, Dashboard admin. Phụ thuộc: M5.2, M5.3, M1.4

## I — Tích hợp & demo (cả nhóm)

- [x] **I.1** Ghép luồng đầy đủ: admin tạo kỳ thi → thí sinh vào thi → nộp → xem kết quả →
  admin xem bảng điểm. Phụ thuộc: M1–M5
- [x] **I.2** Test nhiều tài khoản thi cùng lúc một kỳ thi, sửa lỗi. Phụ thuộc: I.1
- [x] **I.3** Chuẩn bị dữ liệu demo, slide, kịch bản trình bày. Phụ thuộc: I.1
