import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import * as attempt from '../controllers/attempt.controller.js';
import * as stats from '../controllers/stats.controller.js';

const router = Router();

// Thí sinh làm bài (cần đăng nhập).
router.post('/join', requireAuth, attempt.join); // vào thi bằng mã
router.get('/:id', requireAuth, attempt.getExam); // lấy đề đang làm
router.patch('/:id/answer', requireAuth, attempt.saveAnswer); // lưu đáp án
router.post('/:id/submit', requireAuth, attempt.submit); // nộp bài
router.get('/:id/result', requireAuth, stats.myResult); // xem kết quả

export default router;
