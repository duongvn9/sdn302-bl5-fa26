# DriveReady

Phần mềm thi sát hạch lý thuyết GPLX (đồ án SDN302) — MERN: MongoDB Atlas, Express, React (Vite + React-Bootstrap), Node, JWT.

Quy ước code và quy trình làm việc: xem [`CLAUDE.md`](./CLAUDE.md) và [`AGENT.md`](./AGENT.md).

## Chạy dự án

> **Mọi lệnh `npm run ...` dưới đây chạy ở thư mục gốc `sdn302-bl5-fa26`** (nơi có `package.json` gốc,
> cùng cấp với `server/` và `client/`), không `cd` vào `server/` hay `client/`.

### 0. Cần có

- **Node.js ≥ 20** (`node -v`)
- **Git**

### 1. Lấy code

```bash
git clone https://github.com/duongvn9/sdn302-bl5-fa26.git
cd sdn302-bl5-fa26
```

Đã clone rồi thì chỉ cần `git pull origin main`.

### 2. Cài thư viện

Cài một lần cho cả thư mục gốc, `server/` và `client/`:

```bash
npm run install:all
```

### 3. Tạo `server/.env`

```bash
cp server/.env.example server/.env          # PowerShell: Copy-Item server/.env.example server/.env
```

Mở `server/.env`, sửa dòng `MONGODB_URI` bằng chuỗi kết nối **xin riêng từ trưởng nhóm** (không đưa lên git):

```
MONGODB_URI=mongodb+srv://driveready:<mật khẩu>@cluster0.eghrmfz.mongodb.net/driveready?retryWrites=true&w=majority&appName=Cluster0
```

Thay cả `<mật khẩu>` (gồm dấu `<>`) bằng mật khẩu thật. Nên đổi `JWT_SECRET` thành chuỗi ngẫu nhiên.
Client không cần `.env` (mặc định gọi API qua `/api`).

### 4. Chạy

Ở thư mục gốc `sdn302-bl5-fa26`:

```bash
npm run dev
```

Lệnh này bật cùng lúc server và client. Muốn chạy riêng: `cd server` rồi `npm run dev` (chỉ server) hoặc `cd client` rồi `npm run dev` (chỉ client).

- Server: http://localhost:5000 — client: http://localhost:5173 (mở cái này trên trình duyệt)
- Terminal hiện `✓ Đã kết nối MongoDB` và `✓ Server chạy tại http://localhost:5000` là được.

### 5. Kiểm tra nhanh

- http://localhost:5000/health → `{"ok":true}`
- http://localhost:5000/images/q036.webp → hiện ảnh câu hỏi
- Đăng nhập admin bằng tên tài khoản trong `SEED_ADMIN_USERNAME` (mặc định là `admin`) và mật khẩu hiện tại.

## Dữ liệu

Database `driveready` trên Atlas **đã seed sẵn**: hạng B (30 câu, 20 phút, đỗ ≥ 27), 6 chương (`categories`), 600 câu hỏi (60 câu điểm liệt), 1 admin.
Nếu admin đã được seed trước khi dự án chuyển sang đăng nhập bằng tên tài khoản, chạy `npm --prefix server run seed:admin` một lần để gán `SEED_ADMIN_USERNAME`. Giữ `SEED_ADMIN_EMAIL` trùng với email đã dùng khi seed để gán đúng tài khoản. Mật khẩu hiện tại được giữ nguyên.

Sau khi đăng nhập admin, vào **Quản lý tài khoản** (`/admin/accounts`) để cấp tài khoản, đặt lại mật khẩu hoặc khóa và mở khóa. Với tài khoản cũ chưa có tên đăng nhập, nhập tên tài khoản khi đặt lại mật khẩu.

- Dữ liệu gốc: `data/questions/questions.json`, ảnh: `data/questions/images/` (server phục vụ tại `/images/<file>`).
- Key đáp án theo bộ đề gốc là `"1".."4"`; ảnh của câu hỏi nằm trong mảng `images` (có câu 2 ảnh).

### Xem database

Cài [MongoDB Compass](https://www.mongodb.com/try/download/compass) (hoặc extension **MongoDB for VS Code**), **New connection**, dán cùng chuỗi `MONGODB_URI`, vào database `driveready`.

## Lỗi hay gặp

| Lỗi | Cách xử lý |
|-----|-----------|
| `querySrv ECONNREFUSED` | DNS máy không tra được SRV. Server tự thử lại bằng DNS 8.8.8.8; Compass thì dùng chuỗi `mongodb://` dạng thường (bên dưới). |
| `bad auth` / `Password contains unescaped characters` | Sai mật khẩu hoặc còn nguyên `<mật khẩu>` trong chuỗi. Mật khẩu có `@ : / ? # %` thì phải mã hóa (`@` → `%40`). |
| Cổng 5000/5173 đang bị dùng | Tắt terminal cũ đang chạy dự án. |

Chuỗi kết nối dạng thường (không cần SRV):

```
mongodb://driveready:<mật khẩu>@ac-c7hpvmo-shard-00-00.eghrmfz.mongodb.net:27017,ac-c7hpvmo-shard-00-01.eghrmfz.mongodb.net:27017,ac-c7hpvmo-shard-00-02.eghrmfz.mongodb.net:27017/driveready?ssl=true&authSource=admin&replicaSet=atlas-1041xn-shard-0
```

## Làm tính năng mới

Không code thẳng trên `main`:

```bash
git checkout main && git pull
git checkout -b feature/m1-auth
# code, commit ... rồi push và mở PR vào main
```
