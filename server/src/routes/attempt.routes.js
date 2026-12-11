import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';
import * as attempt from '../controllers/attempt.controller.js';
import * as stats from '../controllers/stats.controller.js';

const router = Router();

// Thí sinh làm bài (chỉ tài khoản vai trò candidate).
router.post('/join', requireAuth, requireRole('candidate'), attempt.join); // vào ca thi được phân công
router.get('/:id', requireAuth, requireRole('candidate'), attempt.getExam); // lấy đề đang làm
router.patch('/:id/answer', requireAuth, requireRole('candidate'), attempt.saveAnswer); // lưu đáp án
router.post('/:id/submit', requireAuth, requireRole('candidate'), attempt.submit); // nộp bài
router.post('/:id/violate', requireAuth, requireRole('candidate'), attempt.violateTab); // rời tab -> tự nộp + đánh trượt
router.get('/:id/result', requireAuth, stats.myResult); // xem kết quả (M5)

export default router;
