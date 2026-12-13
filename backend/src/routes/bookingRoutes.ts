import { Router } from 'express';
import {
  cancelBookingHandler,
  getMyBookingsHandler,
} from '../controllers/bookingController';
import { authenticate } from '../middleware/authMiddleware';
import { validateRequest } from '../middleware/validateRequest';
import { bookingIdParamSchema } from '../validators/bookingValidators';

const bookingRouter = Router();

bookingRouter.use(authenticate);

bookingRouter.get('/me', getMyBookingsHandler);
bookingRouter.post(
  '/:id/cancel',
  validateRequest(bookingIdParamSchema),
  cancelBookingHandler
);

export default bookingRouter;
