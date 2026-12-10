# DriveReady — Phần mềm thi sát hạch lý thuyết GPLX

Đồ án môn **SDN302** (Nhóm 5). Stack: **MERN** (MongoDB + Express + React + Node),
React dùng **React-Bootstrap**, xác thực bằng **JWT**.

> ⚠️ Đây mới là **KHUNG DỰ ÁN** (scaffold). Cấu trúc thư mục, model, route và trang
> đã dựng sẵn; phần xử lý nghiệp vụ còn để trống, đánh dấu bằng `TODO` và các API trả
> `501 Not Implemented`. Việc code tính năng làm ở các bước sau.

## Phạm vi (5 module)

| Mã | Module | Nội dung chính |
|----|--------|----------------|
| M1 | Xác thực & nền tảng | Đăng ký/đăng nhập, JWT, phân quyền admin/candidate |
| M2 | Ngân hàng câu hỏi & quản trị | CRUD câu hỏi/chủ đề/hạng bằng, upload ảnh biển báo |
| M3 | Quản lý kỳ thi | Admin mở kỳ thi có mã, khung giờ; nhiều thí sinh thi đồng thời |
| M4 | Làm bài (lõi) | Trộn thứ tự câu + trộn đáp án, đếm giờ, nộp & chấm điểm |
| M5 | Kết quả & thống kê | Kết quả từng thí sinh, bảng điểm theo kỳ thi |

## Cấu trúc thư mục

```
.
├── server/                 # Backend Express + Mongoose
│   └── src/
│       ├── config/         # env, kết nối MongoDB
│       ├── models/         # 6 collection: User, Category, LicenseType,
│       │                   #   Question, ExamEvent, ExamAttempt
│       ├── middleware/      # auth (JWT, phân quyền), xử lý lỗi
│       ├── controllers/     # handler từng module (hiện để TODO)
│       ├── routes/          # khai báo endpoint cho 5 module
│       ├── services/        # shuffle (trộn đề) + grading (chấm điểm) — lõi M4
│       ├── seed/            # seed dữ liệu mẫu
│       └── app.js, index.js # khởi tạo app & khởi động server
└── client/                 # Frontend React (Vite)
    └── src/
        ├── api/            # axios dùng chung
        ├── context/        # AuthContext (trạng thái đăng nhập)
        ├── components/     # Navbar, ProtectedRoute, Placeholder
        └── pages/          # trang thí sinh + pages/admin (quản trị)
```

## 6 collection (MongoDB)

- **users** — người dùng (admin / candidate)
- **categories** — chủ đề câu hỏi
- **license_types** — hạng bằng (số câu, thời gian, điểm đỗ)
- **questions** — câu hỏi; mỗi đáp án có `key` cố định (A/B/C/D) + `correctKey`
- **exam_events** — kỳ thi do admin mở (mã, khung giờ)
- **exam_attempts** — lượt thi của thí sinh; lưu **đề đã trộn** + `correctKey` để chấm

## Ý tưởng lõi: trộn đề + chấm điểm

Mỗi thí sinh nhận một đề **trộn riêng** (trộn thứ tự câu và trộn thứ tự đáp án trong
câu). Mỗi đáp án mang theo một `key` cố định nên dù vị trí thay đổi, server vẫn so
`selectedKey` với `correctKey` để chấm đúng. Đề đã trộn (kèm `correctKey`) lưu trong
`exam_attempts`; **không gửi `correctKey` về client trước khi nộp bài**.

Xem chi tiết (hiện là TODO) ở `server/src/services/shuffle.js` và `grading.js`.

## Chạy dự án

Yêu cầu: Node 18+ và một chuỗi kết nối **MongoDB Atlas (M0)**.

```bash
# 1. Cài dependencies cho root, server, client
npm run install:all

# 2. Cấu hình môi trường
cp server/.env.example server/.env   # điền MONGODB_URI, JWT_SECRET
cp client/.env.example client/.env

# 3. (tùy chọn) seed dữ liệu mẫu — hiện để TODO
npm run seed

# 4. Chạy cả server (cổng 5000) và client (cổng 5173)
npm run dev
```

## Tài liệu cho AI coding agent

- [`CLAUDE.md`](./CLAUDE.md) — hướng dẫn cho Claude Code khi làm việc trong repo.
- [`AGENT.md`](./AGENT.md) — hướng dẫn chung cho các coding agent.
