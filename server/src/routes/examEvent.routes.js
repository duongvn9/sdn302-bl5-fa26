import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';
import * as event from '../controllers/examEvent.controller.js';

const router = Router();

// Quản lý kỳ thi: chỉ admin.
router.get('/', requireAuth, requireRole('admin'), event.list);
router.post('/', requireAuth, requireRole('admin'), event.create);
router.put('/:id', requireAuth, requireRole('admin'), event.update);
router.post('/:id/open', requireAuth, requireRole('admin'), event.open);
router.post('/:id/close', requireAuth, requireRole('admin'), event.close);
router.delete('/:id', requireAuth, requireRole('admin'), event.remove);

export default router;
