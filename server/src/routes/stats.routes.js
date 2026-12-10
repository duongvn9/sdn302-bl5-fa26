import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';
import * as stats from '../controllers/stats.controller.js';

const router = Router();

// Thống kê cho admin.
router.get('/overview', requireAuth, requireRole('admin'), stats.overview);
router.get('/events/:eventId', requireAuth, requireRole('admin'), stats.eventScoreboard);

export default router;
