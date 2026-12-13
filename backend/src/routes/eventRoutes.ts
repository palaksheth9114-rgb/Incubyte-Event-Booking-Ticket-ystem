import { Router } from 'express';
import { bookTicketsHandler } from '../controllers/bookingController';
import {
  addSeatsHandler,
  createEventHandler,
  deleteEventHandler,
  getEventByIdHandler,
  listUpcomingEventsHandler,
  searchEventsHandler,
  updateEventHandler,
} from '../controllers/eventController';
import {
  confirmSeatsHandler,
  createEventSeatsHandler,
  listAvailableSeatsHandler,
  releaseSeatsHandler,
  reserveSeatsHandler,
} from '../controllers/seatController';
import { authenticate, authorize } from '../middleware/authMiddleware';
import { validateRequest } from '../middleware/validateRequest';
import { UserRole } from '../models/User';
import { bookTicketsSchema } from '../validators/bookingValidators';
import {
  addSeatsSchema,
  createEventSchema,
  eventIdParamSchema,
  searchEventsSchema,
  updateEventSchema,
} from '../validators/eventValidators';
import {
  createSeatsSchema,
  seatSelectionSchema,
} from '../validators/seatValidators';

const eventRouter = Router();

eventRouter.use(authenticate);

eventRouter.get('/search', validateRequest(searchEventsSchema), searchEventsHandler);
eventRouter.get('/', listUpcomingEventsHandler);
eventRouter.get('/:id', validateRequest(eventIdParamSchema), getEventByIdHandler);

eventRouter.post(
  '/',
  authorize(UserRole.ADMIN),
  validateRequest(createEventSchema),
  createEventHandler
);
eventRouter.put(
  '/:id',
  authorize(UserRole.ADMIN),
  validateRequest(updateEventSchema),
  updateEventHandler
);
eventRouter.delete(
  '/:id',
  authorize(UserRole.ADMIN),
  validateRequest(eventIdParamSchema),
  deleteEventHandler
);
eventRouter.post(
  '/:id/add-seats',
  authorize(UserRole.ADMIN),
  validateRequest(addSeatsSchema),
  addSeatsHandler
);
eventRouter.post(
  '/:id/book',
  validateRequest(bookTicketsSchema),
  bookTicketsHandler
);

eventRouter.get(
  '/:id/seats',
  validateRequest(eventIdParamSchema),
  listAvailableSeatsHandler
);
eventRouter.post(
  '/:id/seats',
  authorize(UserRole.ADMIN),
  validateRequest(createSeatsSchema),
  createEventSeatsHandler
);
eventRouter.post(
  '/:id/seats/reserve',
  validateRequest(seatSelectionSchema),
  reserveSeatsHandler
);
eventRouter.post(
  '/:id/seats/confirm',
  validateRequest(seatSelectionSchema),
  confirmSeatsHandler
);
eventRouter.post(
  '/:id/seats/release',
  validateRequest(seatSelectionSchema),
  releaseSeatsHandler
);

export default eventRouter;
