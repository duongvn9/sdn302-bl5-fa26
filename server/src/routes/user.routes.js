import { Router } from 'express';
import { isObjectIdOrHexString } from 'mongoose';
import * as users from '../controllers/user.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();

router.use(requireAuth, requireRole('admin'));
router.param('id', (req, res, next, id) => {
  if (!isObjectIdOrHexString(id)) {
    return res.status(400).json({ message: 'Mã tài khoản không hợp lệ.' });
  }
  return next();
});

router.get('/', asyncHandler(users.list));
router.post('/', asyncHandler(users.create));
router.get('/:id', asyncHandler(users.read));
router.patch('/:id/password', asyncHandler(users.resetPassword));
router.patch('/:id/lock', asyncHandler(users.setLocked));

export default router;
