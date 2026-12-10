// Kết nối tới MongoDB Atlas bằng Mongoose.
import dns from 'dns';
import mongoose from 'mongoose';

export async function connectDB(uri) {
  if (!uri) {
    throw new Error('Thiếu MONGODB_URI trong file .env');
  }
  // Mongoose tự quản lý pool kết nối, chỉ cần gọi connect một lần khi khởi động.
  try {
    await mongoose.connect(uri);
  } catch (err) {
    // Chuỗi mongodb+srv:// cần tra bản ghi DNS SRV. Một số máy Windows (VPN, proxy, DNS router)
    // từ chối loại truy vấn này -> lỗi "querySrv ECONNREFUSED". Khi đó đổi sang DNS công cộng rồi thử lại.
    if (err.syscall !== 'querySrv') throw err;
    console.warn('! DNS hệ thống không tra được SRV, thử lại bằng DNS 8.8.8.8 / 1.1.1.1');
    dns.setServers(['8.8.8.8', '1.1.1.1']);
    await mongoose.connect(uri);
  }
  console.log('✓ Đã kết nối MongoDB');
}
