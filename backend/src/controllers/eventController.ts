import { Request, Response } from 'express';
import { requireAuthenticatedUserId } from '../middleware/authMiddleware';
import {
  addSeatsToEvent,
  createEvent,
  deleteEvent,
  getEventById,
  getUpcomingEvents,
  SearchEventsFilters,
  searchEvents,
  updateEvent,
} from '../services/eventService';
import { asyncHandler } from '../utils/asyncHandler';

/**
 * Handles POST /api/events (Admin only).
 */
export const createEventHandler = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const userId = requireAuthenticatedUserId(req);
    const event = await createEvent(req.body, userId);

    res.status(201).json({
      success: true,
      data: { event },
    });
  }
);

/**
 * Handles GET /api/events (Upcoming events).
 */
export const listUpcomingEventsHandler = asyncHandler(
  async (_req: Request, res: Response): Promise<void> => {
    const events = await getUpcomingEvents();

    res.status(200).json({
      success: true,
      data: { events },
    });
  }
);

/**
 * Handles GET /api/events/search.
 */
export const searchEventsHandler = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const events = await searchEvents(
      req.query as unknown as SearchEventsFilters
    );

    res.status(200).json({
      success: true,
      data: { events },
    });
  }
);

/**
 * Handles GET /api/events/:id.
 */
export const getEventByIdHandler = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const event = await getEventById(String(req.params.id));

    res.status(200).json({
      success: true,
      data: { event },
    });
  }
);

/**
 * Handles PUT /api/events/:id (Admin only).
 */
export const updateEventHandler = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const event = await updateEvent(String(req.params.id), req.body);

    res.status(200).json({
      success: true,
      data: { event },
    });
  }
);

/**
 * Handles DELETE /api/events/:id (Admin only).
 */
export const deleteEventHandler = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    await deleteEvent(String(req.params.id));

    res.status(200).json({
      success: true,
      message: 'Event deleted successfully',
    });
  }
);

/**
 * Handles POST /api/events/:id/add-seats (Admin only).
 */
export const addSeatsHandler = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const event = await addSeatsToEvent(
      String(req.params.id),
      Number(req.body.seats)
    );

    res.status(200).json({
      success: true,
      data: { event },
    });
  }
);
