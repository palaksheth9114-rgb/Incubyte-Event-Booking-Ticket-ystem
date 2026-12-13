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

/**
 * Handles GET /api/admin/users.
 */
export const listUsersHandler = asyncHandler(
  async (_req: Request, res: Response): Promise<void> => {
    const users = await listAllUsers();

    res.status(200).json({
      success: true,
      data: { users },
    });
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

    res.status(200).json({
      success: true,
      data: { user },
    });
  }
);

/**
 * Handles GET /api/admin/events.
 */
export const listAdminEventsHandler = asyncHandler(
  async (_req: Request, res: Response): Promise<void> => {
    const events = await listAllEventsForAdmin();

    res.status(200).json({
      success: true,
      data: { events },
    });
  }
);

/**
 * Handles GET /api/admin/bookings.
 */
export const listAdminBookingsHandler = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const status = req.query.status as BookingStatus | undefined;
    const bookings = await listAllBookingsForAdmin(status);

    res.status(200).json({
      success: true,
      data: { bookings },
    });
  }
);

/**
 * Handles GET /api/admin/reports/sales.
 */
export const salesReportHandler = asyncHandler(
  async (_req: Request, res: Response): Promise<void> => {
    const report = await getSalesReport();

    res.status(200).json({
      success: true,
      data: { report },
    });
  }
);

/**
 * Handles GET /api/admin/reports/bookings.
 */
export const bookingReportHandler = asyncHandler(
  async (_req: Request, res: Response): Promise<void> => {
    const report = await getBookingReport();

    res.status(200).json({
      success: true,
      data: { report },
    });
  }
);
