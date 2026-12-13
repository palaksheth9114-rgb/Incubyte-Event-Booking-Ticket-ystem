import { Router } from 'express';
import {
  confirmPaymentHandler,
  createPaymentHandler,
  getMyPaymentsHandler,
  paymentWebhookHandler,
  refundPaymentHandler,
} from '../controllers/paymentController';
import { authenticate } from '../middleware/authMiddleware';
import { validateRequest } from '../middleware/validateRequest';
import {
  confirmPaymentSchema,
  createPaymentSchema,
  paymentIdParamSchema,
  webhookPaymentSchema,
} from '../validators/paymentValidators';

const paymentRouter = Router();

paymentRouter.post(
  '/webhook',
  validateRequest(webhookPaymentSchema),
  paymentWebhookHandler
);

paymentRouter.use(authenticate);

paymentRouter.post(
  '/create',
  validateRequest(createPaymentSchema),
  createPaymentHandler
);
paymentRouter.get('/me', getMyPaymentsHandler);
paymentRouter.post(
  '/:id/confirm',
  validateRequest(confirmPaymentSchema),
  confirmPaymentHandler
);
paymentRouter.post(
  '/:id/refund',
  validateRequest(paymentIdParamSchema),
  refundPaymentHandler
);

export default paymentRouter;
