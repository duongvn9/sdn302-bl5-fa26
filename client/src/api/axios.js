// Một client axios dùng chung cho cả app.
// TODO: tự gắn token vào header Authorization khi đã đăng nhập.
import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
});

// TODO: interceptor đọc token từ localStorage và thêm vào mỗi request.
// api.interceptors.request.use((config) => { ... });

export default api;
