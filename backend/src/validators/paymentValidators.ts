import { z } from 'zod';
import { ValidationSchemas } from '../middleware/validateRequest';
import { PaymentProvider } from '../models/Payment';

const objectIdField = (label: string) =>
  z.string().regex(/^[a-f0-9]{24}$/i, `Invalid ${label} ID format`);

export const paymentIdParamSchema: ValidationSchemas = {
  params: z.object({
    id: objectIdField('payment'),
  }),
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
  params: z.object({
    id: objectIdField('payment'),
  }),
  body: z.object({
    outcome: z.enum(['succeeded', 'failed']),
    failureReason: z.string().trim().min(1).max(300).optional(),
  }),
};

export const webhookPaymentSchema: ValidationSchemas = {
  body: z.object({
    event: z.enum(['payment.succeeded', 'payment.failed']),
    transactionId: z.string().trim().min(1, 'transactionId is required'),
    failureReason: z.string().trim().min(1).max(300).optional(),
  }),
};
