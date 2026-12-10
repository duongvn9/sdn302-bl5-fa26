# AGENT.md

Hướng dẫn chung cho mọi AI coding agent làm việc trong repo DriveReady.
Nội dung chi tiết hơn về quy ước nằm trong [`CLAUDE.md`](./CLAUDE.md) — đọc cả hai.

## Tóm tắt dự án

- **Mục tiêu:** phần mềm thi sát hạch lý thuyết GPLX (đồ án SDN302), hạn ~1 tuần.
- **Stack:** MERN — MongoDB Atlas (M0), Express, React (Vite + React-Bootstrap), JWT.
- **Hiện trạng:** mới là KHUNG. Nghiệp vụ để `TODO`, API trả `501 Not Implemented`.
- **5 module:** M1 Xác thực · M2 Ngân hàng câu hỏi & quản trị · M3 Quản lý kỳ thi
  (thi đồng thời) · M4 Làm bài (trộn đề + chấm điểm — lõi) · M5 Kết quả & thống kê.

## Quy trình bắt buộc khi làm tính năng mới

1. **Lấy code mới nhất trước.** Clone repo (hoặc `git pull` trên `main`) và đọc phần code
   liên quan để nắm hiện trạng, không làm dựa trên trí nhớ hay bản cũ.
2. **Lên kế hoạch trước khi code.** Liệt kê file sẽ sửa, API/model/trang bị ảnh hưởng và
   các bước làm. Chỉ bắt đầu code khi kế hoạch đã rõ.
3. **Tạo nhánh riêng từ `main` mới nhất** rồi mới code, ví dụ `feature/m1-auth`.
   Không code thẳng trên `main`.
4. **Xong thì merge luôn nếu được.** Kiểm tra chạy được, push nhánh, mở PR vào `main` và
   merge ngay khi không có xung đột (và CI xanh nếu có). Merge xong thì xóa nhánh.
   Nếu có xung đột hoặc lỗi thì sửa trước, không ép merge.
5. **Cập nhật `PROGRESS.md`.** Xong task nào thì tick `[x]` task đó (cùng PR) và cập nhật
   mục "Làm được ngay". Trước khi bắt đầu cũng xem file này để chọn task không bị chặn.

## Agent nên làm gì

1. Đọc `CLAUDE.md` để nắm cấu trúc và quy ước.
2. Làm từng module một. Mỗi lần: thay handler `TODO` bằng logic thật, cập nhật frontend
   tương ứng, rồi kiểm tra chạy được.
3. Giữ code **đơn giản, nhiều chú thích tiếng Việt**, luồng dễ theo dõi.
4. Không thay đổi 4 nguyên tắc nghiệp vụ trong `CLAUDE.md` (bảo mật đáp án, trộn theo key,
   lưu đề đã trộn, phân quyền admin).

## Agent KHÔNG nên làm

- Không commit file `.env` hay bí mật (JWT secret, chuỗi kết nối Atlas).
- Không đổi stack, không thêm collection/thư viện lớn khi nhóm chưa thống nhất.
- Không "code sẵn" toàn bộ khi chỉ được yêu cầu dựng khung — hỏi lại nếu phạm vi chưa rõ.
- Không push thẳng lên `main`; luôn đi qua nhánh riêng + PR.
- Không thêm dòng ghi công AI (Co-Authored-By, "Generated with ...") vào commit hay PR.

## Bản đồ nhanh

| Cần sửa gì | Vào đâu |
|------------|---------|
| Thêm/sửa API | `server/src/routes/*.routes.js` + `controllers/*.controller.js` |
| Logic trộn đề / chấm điểm | `server/src/services/shuffle.js`, `grading.js` |
| Schema dữ liệu | `server/src/models/*.js` |
| Xác thực / phân quyền | `server/src/middleware/auth.js` |
| Trang giao diện | `client/src/pages/` (và `pages/admin/`) |
| Gọi API từ client | `client/src/api/axios.js` |
| Trạng thái đăng nhập | `client/src/context/AuthContext.jsx` |
