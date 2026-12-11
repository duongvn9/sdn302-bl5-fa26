// Gom toàn bộ router của 5 module lại dưới /api.
import { Router } from 'express';
import authRoutes from './auth.routes.js';
import userRoutes from './user.routes.js';
import categoryRoutes from './category.routes.js';
import licenseTypeRoutes from './licenseType.routes.js';
import questionRoutes from './question.routes.js';
import examEventRoutes from './examEvent.routes.js';
import attemptRoutes from './attempt.routes.js';
import statsRoutes from './stats.routes.js';

export const apiRouter = Router();

apiRouter.use('/auth', authRoutes); // M1 Xác thực
apiRouter.use('/users', userRoutes); // M1 Quản lý tài khoản
apiRouter.use('/categories', categoryRoutes); // M2 Ngân hàng câu hỏi
apiRouter.use('/license-types', licenseTypeRoutes); // M2
apiRouter.use('/questions', questionRoutes); // M2
apiRouter.use('/exam-events', examEventRoutes); // M3 Kỳ thi
apiRouter.use('/attempts', attemptRoutes); // M4 Làm bài
apiRouter.use('/stats', statsRoutes); // M5 Thống kê
