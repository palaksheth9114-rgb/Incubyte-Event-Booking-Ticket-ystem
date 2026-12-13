import crypto from 'crypto';
import { Booking, BookingStatus } from '../models/Booking';
import { Event } from '../models/Event';
import {
  Payment,
  PaymentDocument,
  PaymentProvider,
  PaymentStatus,
} from '../models/Payment';
import { UserRole } from '../models/User';
import { AppError } from '../utils/AppError';
import { assertValidObjectId } from '../utils/mongoHelpers';

export interface CreatePaymentInput {
  bookingId: string;
  provider?: PaymentProvider;
  currency?: string;
  idempotencyKey?: string;
}

export interface PaymentSummary {
  id: string;
  booking: string;
  user: string;
  amount: number;
  currency: string;
  provider: PaymentProvider;
  transactionId: string;
  status: PaymentStatus;
  failureReason?: string;
  paidAt?: Date | null;
  refundedAt?: Date | null;
  createdAt?: Date;
}

export interface WebhookPayload {
  event: 'payment.succeeded' | 'payment.failed';
  transactionId: string;
  failureReason?: string;
}

export interface WebhookProcessResult {
  payment: PaymentSummary;
  duplicate: boolean;
}

const DEFAULT_WEBHOOK_SECRET = 'sandbox_webhook_secret_key';
const PAYMENT_NOT_FOUND_MESSAGE = 'Payment not found';
const BOOKING_NOT_FOUND_MESSAGE = 'Booking not found';

const resolveWebhookSecret = (): string =>
  (process.env.PAYMENT_WEBHOOK_SECRET ?? '').trim() || DEFAULT_WEBHOOK_SECRET;

const isFinalizedPayment = (status: PaymentStatus): boolean =>
  status === PaymentStatus.SUCCEEDED || status === PaymentStatus.REFUNDED;

const toPaymentSummary = (payment: PaymentDocument): PaymentSummary => ({
  id: String(payment._id),
  booking: String(payment.booking),
  user: String(payment.user),
  amount: payment.amount,
  currency: payment.currency,
  provider: payment.provider,
  transactionId: payment.transactionId,
  status: payment.status,
  ...(payment.failureReason ? { failureReason: payment.failureReason } : {}),
  paidAt: payment.paidAt ?? null,
  refundedAt: payment.refundedAt ?? null,
  ...(payment.createdAt ? { createdAt: payment.createdAt } : {}),
});

const findPaymentOrThrow = async (
  paymentId: string
): Promise<PaymentDocument> => {
  assertValidObjectId(paymentId, PAYMENT_NOT_FOUND_MESSAGE);
  const payment = await Payment.findById(paymentId);
  if (!payment) {
    throw new AppError(PAYMENT_NOT_FOUND_MESSAGE, 404);
  }
  return payment;
};

const applyPaymentOutcome = async (
  payment: PaymentDocument,
  outcome: 'succeeded' | 'failed',
  now: Date,
  failureReason: string
): Promise<void> => {
  if (outcome === 'succeeded') {
    payment.status = PaymentStatus.SUCCEEDED;
    payment.paidAt = now;
    payment.failureReason = undefined;
  } else {
    payment.status = PaymentStatus.FAILED;
    payment.failureReason = failureReason;
  }

  await payment.save();
};

/**
 * Generates an HMAC-SHA256 signature for sandbox payment webhooks.
 */
export const signWebhookPayload = (
  payload: WebhookPayload | string,
  secret: string = resolveWebhookSecret()
): string => {
  const serialized =
    typeof payload === 'string' ? payload : JSON.stringify(payload);
  return crypto.createHmac('sha256', secret).update(serialized).digest('hex');
};

/**
 * Verifies an incoming webhook signature using timing-safe comparison.
 */
export const verifyWebhookSignature = (
  payload: WebhookPayload | string,
  signature: string | undefined,
  secret: string = resolveWebhookSecret()
): void => {
  const provided = signature?.trim();
  if (!provided) {
    throw new AppError('Missing webhook signature', 401);
  }

  const expected = signWebhookPayload(payload, secret);
  const providedBuf = Buffer.from(provided, 'utf8');
  const expectedBuf = Buffer.from(expected, 'utf8');

  if (
    providedBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(providedBuf, expectedBuf)
  ) {
    throw new AppError('Invalid webhook signature', 401);
  }
};

/**
 * Creates a sandbox payment for a confirmed booking, preventing duplicate payments.
 */
export const createSandboxPayment = async (
  userId: string,
  input: CreatePaymentInput
): Promise<PaymentSummary> => {
  assertValidObjectId(input.bookingId, BOOKING_NOT_FOUND_MESSAGE);

  const booking = await Booking.findById(input.bookingId);
  if (!booking) {
    throw new AppError(BOOKING_NOT_FOUND_MESSAGE, 404);
  }

  if (String(booking.user) !== userId) {
    throw new AppError(
      'Forbidden: you can only pay for your own bookings',
      403
    );
  }

  if (booking.status !== BookingStatus.CONFIRMED) {
    throw new AppError('Cannot pay for a cancelled booking', 400);
  }

  const normalizedKey = input.idempotencyKey?.trim();
  if (normalizedKey) {
    const existingByKey = await Payment.findOne({
      idempotencyKey: normalizedKey,
    });
    if (existingByKey) {
      if (String(existingByKey.user) !== userId) {
        throw new AppError('Idempotency key conflict', 409);
      }
      return toPaymentSummary(existingByKey);
    }
  }

  const existingPaid = await Payment.findOne({
    booking: input.bookingId,
    status: PaymentStatus.SUCCEEDED,
  });
  if (existingPaid) {
    throw new AppError('Booking has already been paid', 409);
  }

  const payment = await Payment.create({
    booking: input.bookingId,
    user: userId,
    amount: booking.totalPrice,
    currency: (input.currency ?? 'USD').trim().toUpperCase(),
    provider: input.provider ?? PaymentProvider.SANDBOX,
    transactionId: `txn_${crypto.randomUUID()}`,
    ...(normalizedKey ? { idempotencyKey: normalizedKey } : {}),
    status: PaymentStatus.PENDING,
  });

  return toPaymentSummary(payment);
};

/**
 * Completes or fails a pending sandbox payment and returns the updated record.
 */
export const confirmSandboxPayment = async (
  userId: string,
  paymentId: string,
  outcome: 'succeeded' | 'failed',
  failureReason?: string,
  now: Date = new Date()
): Promise<PaymentSummary> => {
  const payment = await findPaymentOrThrow(paymentId);

  if (String(payment.user) !== userId) {
    throw new AppError(
      'Forbidden: you can only confirm your own payments',
      403
    );
  }

  if (isFinalizedPayment(payment.status)) {
    throw new AppError('Payment has already been finalized', 409);
  }

  await applyPaymentOutcome(
    payment,
    outcome,
    now,
    failureReason ?? 'Sandbox payment declined'
  );

  return toPaymentSummary(payment);
};

/**
 * Processes an authenticated payment webhook idempotently.
 */
export const processPaymentWebhook = async (
  payload: WebhookPayload,
  signature: string | undefined,
  now: Date = new Date()
): Promise<WebhookProcessResult> => {
  verifyWebhookSignature(payload, signature);

  const payment = await Payment.findOne({
    transactionId: payload.transactionId,
  });
  if (!payment) {
    throw new AppError(PAYMENT_NOT_FOUND_MESSAGE, 404);
  }

  if (isFinalizedPayment(payment.status)) {
    return {
      payment: toPaymentSummary(payment),
      duplicate: true,
    };
  }

  const outcome =
    payload.event === 'payment.succeeded' ? 'succeeded' : 'failed';

  await applyPaymentOutcome(
    payment,
    outcome,
    now,
    payload.failureReason ?? 'Payment failed via webhook'
  );

  if (outcome === 'succeeded') {
    await Booking.findByIdAndUpdate(payment.booking, {
      status: BookingStatus.CONFIRMED,
    });
  }

  return {
    payment: toPaymentSummary(payment),
    duplicate: false,
  };
};

/**
 * Refunds a succeeded payment and restores event seats if the booking is still active.
 */
export const refundPayment = async (
  requesterId: string,
  requesterRole: UserRole,
  paymentId: string,
  now: Date = new Date()
): Promise<PaymentSummary> => {
  const payment = await findPaymentOrThrow(paymentId);

  if (
    requesterRole !== UserRole.ADMIN &&
    String(payment.user) !== requesterId
  ) {
    throw new AppError('Forbidden: cannot refund another user payment', 403);
  }

  if (payment.status !== PaymentStatus.SUCCEEDED) {
    throw new AppError('Only succeeded payments can be refunded', 400);
  }

  payment.status = PaymentStatus.REFUNDED;
  payment.refundedAt = now;
  await payment.save();

  const booking = await Booking.findById(payment.booking);
  if (booking && booking.status === BookingStatus.CONFIRMED) {
    booking.status = BookingStatus.CANCELLED;
    await booking.save();
    await Event.findByIdAndUpdate(booking.event, {
      $inc: { seatsAvailable: booking.tickets },
    });
  }

  return toPaymentSummary(payment);
};

/**
 * Lists all payment records belonging to the authenticated user.
 */
export const getUserPayments = async (
  userId: string
): Promise<PaymentSummary[]> => {
  const payments = await Payment.find({ user: userId }).sort({ createdAt: -1 });
  return payments.map(toPaymentSummary);
};
