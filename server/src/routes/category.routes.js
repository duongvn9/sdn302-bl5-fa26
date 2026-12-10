import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';
import * as category from '../controllers/category.controller.js';

const router = Router();

router.get('/', category.list);
// Thêm/sửa/xóa chủ đề: chỉ admin.
router.post('/', requireAuth, requireRole('admin'), category.create);
router.put('/:id', requireAuth, requireRole('admin'), category.update);
router.delete('/:id', requireAuth, requireRole('admin'), category.remove);

export default router;
