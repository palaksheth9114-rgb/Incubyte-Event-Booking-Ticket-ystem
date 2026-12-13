import { Request, Response } from 'express';
import {
  AuthenticatedUser,
  requireAuthenticatedUserId,
} from '../middleware/authMiddleware';
import {
  confirmSandboxPayment,
  createSandboxPayment,
  getUserPayments,
  processPaymentWebhook,
  refundPayment,
} from '../services/paymentService';
import { AppError } from '../utils/AppError';
import { asyncHandler } from '../utils/asyncHandler';

const requireAuthenticatedUser = (req: Request): AuthenticatedUser => {
  if (!req.user?.userId || !req.user.role) {
    throw new AppError('Authentication required', 401);
  }
  return req.user;
};

/**
 * Handles POST /api/payments/create.
 */
export const createPaymentHandler = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const userId = requireAuthenticatedUserId(req);
    const payment = await createSandboxPayment(userId, req.body);

    res.status(201).json({
      success: true,
      data: { payment },
    });
  }
);

/**
 * Handles POST /api/payments/:id/confirm.
 */
export const confirmPaymentHandler = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const userId = requireAuthenticatedUserId(req);
    const payment = await confirmSandboxPayment(
      userId,
      String(req.params.id),
      req.body.outcome,
      req.body.failureReason
    );

    res.status(200).json({
      success: true,
      data: { payment },
    });
  }
);

/**
 * Handles POST /api/payments/webhook.
 */
export const paymentWebhookHandler = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const signatureHeader = req.headers['x-payment-signature'];
    const signature = Array.isArray(signatureHeader)
      ? signatureHeader[0]
      : signatureHeader;

    const result = await processPaymentWebhook(req.body, signature);

    res.status(200).json({
      success: true,
      data: result,
    });
  }
);

/**
 * Handles POST /api/payments/:id/refund.
 */
export const refundPaymentHandler = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const { userId, role } = requireAuthenticatedUser(req);
    const payment = await refundPayment(userId, role, String(req.params.id));

    res.status(200).json({
      success: true,
      data: { payment },
    });
  }
);

/**
 * Handles GET /api/payments/me.
 */
export const getMyPaymentsHandler = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const userId = requireAuthenticatedUserId(req);
    const payments = await getUserPayments(userId);

    res.status(200).json({
      success: true,
      data: { payments },
    });
  }
);
