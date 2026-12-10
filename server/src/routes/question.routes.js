import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';
import * as question from '../controllers/question.controller.js';

const router = Router();

// Quản lý ngân hàng câu hỏi: chỉ admin.
router.get('/', requireAuth, requireRole('admin'), question.list);
router.get('/:id', requireAuth, requireRole('admin'), question.getOne);
router.post('/', requireAuth, requireRole('admin'), question.create);
router.put('/:id', requireAuth, requireRole('admin'), question.update);
router.delete('/:id', requireAuth, requireRole('admin'), question.remove);
// Upload ảnh biển báo cho câu hỏi.
router.post('/upload-image', requireAuth, requireRole('admin'), question.uploadImage);

export default router;
