import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';
import * as licenseType from '../controllers/licenseType.controller.js';

const router = Router();

router.get('/', licenseType.list);
router.post('/', requireAuth, requireRole('admin'), licenseType.create);
router.put('/:id', requireAuth, requireRole('admin'), licenseType.update);
router.delete('/:id', requireAuth, requireRole('admin'), licenseType.remove);

export default router;
