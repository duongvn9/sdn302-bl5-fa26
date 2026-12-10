// M5 - Kết quả & thống kê. Khung, chưa implement.
import { notImplemented } from '../utils/notImplemented.js';

// GET /api/attempts/:id/result - kết quả chi tiết 1 lượt thi (sau khi nộp).
export const myResult = notImplemented('xem kết quả chi tiết của thí sinh');

// GET /api/stats/events/:eventId - bảng điểm của một kỳ thi (admin).
// TODO: aggregation gom theo kỳ thi: số thí sinh, tỉ lệ đỗ, điểm trung bình...
export const eventScoreboard = notImplemented('bảng điểm theo kỳ thi (aggregation)');

// GET /api/stats/overview - thống kê tổng quan (admin).
export const overview = notImplemented('thống kê tổng quan');
