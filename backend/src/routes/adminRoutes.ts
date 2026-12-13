import { Router } from 'express';
import {
  bookingReportHandler,
  listAdminBookingsHandler,
  listAdminEventsHandler,
  listUsersHandler,
  salesReportHandler,
  updateUserRoleHandler,
} from '../controllers/adminController';
import { authenticate, authorize } from '../middleware/authMiddleware';
import { validateRequest } from '../middleware/validateRequest';
import { UserRole } from '../models/User';
import {
  adminBookingsQuerySchema,
  updateUserRoleSchema,
} from '../validators/adminValidators';

const adminRouter = Router();

adminRouter.use(authenticate, authorize(UserRole.ADMIN));

adminRouter.get('/users', listUsersHandler);
adminRouter.patch(
  '/users/:id/role',
  validateRequest(updateUserRoleSchema),
  updateUserRoleHandler
);
adminRouter.get('/events', listAdminEventsHandler);
adminRouter.get(
  '/bookings',
  validateRequest(adminBookingsQuerySchema),
  listAdminBookingsHandler
);
adminRouter.get('/reports/sales', salesReportHandler);
adminRouter.get('/reports/bookings', bookingReportHandler);

export default adminRouter;
