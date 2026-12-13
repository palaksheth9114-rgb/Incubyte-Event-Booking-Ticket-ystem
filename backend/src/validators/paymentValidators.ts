import { z } from 'zod';
import { ValidationSchemas } from '../middleware/validateRequest';
import { PaymentProvider } from '../models/Payment';

const objectIdField = (label: string) =>
  z.string().regex(/^[a-f0-9]{24}$/i, `Invalid ${label} ID format`);

const paymentIdParams = z.object({
  id: objectIdField('payment'),
});

const failureReasonField = z.string().trim().min(1).max(300).optional();

export const paymentIdParamSchema: ValidationSchemas = {
  params: paymentIdParams,
};

export const createPaymentSchema: ValidationSchemas = {
  body: z.object({
    bookingId: objectIdField('booking'),
    provider: z
      .nativeEnum(PaymentProvider)
      .optional()
      .default(PaymentProvider.SANDBOX),
    currency: z
      .string()
      .trim()
      .toUpperCase()
      .length(3, 'Currency must be a 3-letter ISO code')
      .optional()
      .default('USD'),
    idempotencyKey: z.string().trim().min(4).max(100).optional(),
  }),
};

export const confirmPaymentSchema: ValidationSchemas = {
  params: paymentIdParams,
  body: z.object({
    outcome: z.enum(['succeeded', 'failed']),
    failureReason: failureReasonField,
  }),
};

export const webhookPaymentSchema: ValidationSchemas = {
  body: z.object({
    event: z.enum(['payment.succeeded', 'payment.failed']),
    transactionId: z.string().trim().min(1, 'transactionId is required'),
    failureReason: failureReasonField,
  }),
};
