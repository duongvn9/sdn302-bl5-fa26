import { Router } from 'express';
import { requireSession } from '../middleware/auth.js';
import * as auth from '../controllers/auth.controller.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();

router.post('/login', asyncHandler(auth.login));
router.get('/me', requireSession, auth.me);
router.patch('/password', requireSession, asyncHandler(auth.changeTemporaryPassword));

export default router;
