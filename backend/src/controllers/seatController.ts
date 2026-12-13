import { Request, Response } from 'express';
import { requireAuthenticatedUserId } from '../middleware/authMiddleware';
import {
  confirmReservedSeats,
  createEventSeats,
  listAvailableSeats,
  releaseReservedSeats,
  reserveSeats,
} from '../services/seatService';
import { asyncHandler } from '../utils/asyncHandler';

/**
 * Handles GET /api/events/:id/seats.
 */
export const listAvailableSeatsHandler = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const seats = await listAvailableSeats(String(req.params.id));

    res.status(200).json({
      success: true,
      data: { seats },
    });
  }
);

/**
 * Handles POST /api/events/:id/seats (Admin only).
 */
export const createEventSeatsHandler = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const seats = await createEventSeats(
      String(req.params.id),
      req.body.seatNumbers,
      req.body.section
    );

    res.status(201).json({
      success: true,
      data: { seats },
    });
  }
);

/**
 * Handles POST /api/events/:id/seats/reserve.
 */
export const reserveSeatsHandler = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const userId = requireAuthenticatedUserId(req);
    const seats = await reserveSeats(
      userId,
      String(req.params.id),
      req.body.seatNumbers
    );

    res.status(200).json({
      success: true,
      data: { seats },
    });
  }
);

/**
 * Handles POST /api/events/:id/seats/confirm.
 */
export const confirmSeatsHandler = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const userId = requireAuthenticatedUserId(req);
    const seats = await confirmReservedSeats(
      userId,
      String(req.params.id),
      req.body.seatNumbers
    );

    res.status(200).json({
      success: true,
      data: { seats },
    });
  }
);

/**
 * Handles POST /api/events/:id/seats/release.
 */
export const releaseSeatsHandler = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const userId = requireAuthenticatedUserId(req);
    await releaseReservedSeats(
      userId,
      String(req.params.id),
      req.body.seatNumbers
    );

    res.status(200).json({
      success: true,
      message: 'Seats released successfully',
    });
  }
);
