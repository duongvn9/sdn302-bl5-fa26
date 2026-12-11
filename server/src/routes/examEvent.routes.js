import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';
import * as event from '../controllers/examEvent.controller.js';

const router = Router();

// Thí sinh xem danh sách các ca thi được phân công cho mình.
router.get('/my', requireAuth, requireRole('candidate'), event.myEvents);

// Quản lý ca thi, phân công thí sinh và xử lý vắng mặt: chỉ admin.
router.get('/', requireAuth, requireRole('admin'), event.list);
router.get('/:id', requireAuth, requireRole('admin'), event.getOne);
router.post('/', requireAuth, requireRole('admin'), event.create);
router.put('/:id', requireAuth, requireRole('admin'), event.update);
router.post('/:id/open', requireAuth, requireRole('admin'), event.open);
router.post('/:id/close', requireAuth, requireRole('admin'), event.close);
router.post('/:id/absent/:candidateId/fail', requireAuth, requireRole('admin'), event.failAbsent);
router.post('/:id/absent/:candidateId/reassign', requireAuth, requireRole('admin'), event.reassignAbsent);
router.delete('/:id', requireAuth, requireRole('admin'), event.remove);

export default router;
