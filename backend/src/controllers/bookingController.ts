import { Request, Response } from 'express';
import { requireAuthenticatedUserId } from '../middleware/authMiddleware';
import {
  bookEventTickets,
  cancelUserBooking,
  getUserBookings,
} from '../services/bookingService';
import { asyncHandler } from '../utils/asyncHandler';

/**
 * Handles POST /api/events/:id/book.
 */
export const bookTicketsHandler = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const userId = requireAuthenticatedUserId(req);
    const result = await bookEventTickets(
      userId,
      String(req.params.id),
      Number(req.body.tickets)
    );

    res.status(201).json({
      success: true,
      data: result,
    });
  }
);

/**
 * Handles GET /api/bookings/me.
 */
export const getMyBookingsHandler = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const userId = requireAuthenticatedUserId(req);
    const bookings = await getUserBookings(userId);

    res.status(200).json({
      success: true,
      data: { bookings },
    });
  }
);

/**
 * Handles POST /api/bookings/:id/cancel.
 */
export const cancelBookingHandler = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const userId = requireAuthenticatedUserId(req);
    const result = await cancelUserBooking(userId, String(req.params.id));

    res.status(200).json({
      success: true,
      data: result,
    });
  }
);
