import { Request, Response } from 'express';
import { requireAuthenticatedUserId } from '../middleware/authMiddleware';
import { BookingStatus } from '../models/Booking';
import {
  getBookingReport,
  getSalesReport,
  listAllBookingsForAdmin,
  listAllEventsForAdmin,
  listAllUsers,
  updateUserRole,
} from '../services/adminService';
import { asyncHandler } from '../utils/asyncHandler';

const sendSuccess = (res: Response, data: unknown): void => {
  res.status(200).json({
    success: true,
    data,
  });
};

/**
 * Handles GET /api/admin/users.
 */
export const listUsersHandler = asyncHandler(
  async (_req: Request, res: Response): Promise<void> => {
    const users = await listAllUsers();
    sendSuccess(res, { users });
  }
);

/**
 * Handles PATCH /api/admin/users/:id/role.
 */
export const updateUserRoleHandler = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const adminUserId = requireAuthenticatedUserId(req);
    const user = await updateUserRole(
      adminUserId,
      String(req.params.id),
      req.body.role
    );
    sendSuccess(res, { user });
  }
);

/**
 * Handles GET /api/admin/events.
 */
export const listAdminEventsHandler = asyncHandler(
  async (_req: Request, res: Response): Promise<void> => {
    const events = await listAllEventsForAdmin();
    sendSuccess(res, { events });
  }
);

/**
 * Handles GET /api/admin/bookings.
 */
export const listAdminBookingsHandler = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const status = req.query.status as BookingStatus | undefined;
    const bookings = await listAllBookingsForAdmin(status);
    sendSuccess(res, { bookings });
  }
);

/**
 * Handles GET /api/admin/reports/sales.
 */
export const salesReportHandler = asyncHandler(
  async (_req: Request, res: Response): Promise<void> => {
    const report = await getSalesReport();
    sendSuccess(res, { report });
  }
);

/**
 * Handles GET /api/admin/reports/bookings.
 */
export const bookingReportHandler = asyncHandler(
  async (_req: Request, res: Response): Promise<void> => {
    const report = await getBookingReport();
    sendSuccess(res, { report });
  }
);
