import mongoose from 'mongoose';
import request from 'supertest';
import app from '../src/app';
import { Booking, BookingDocument, BookingStatus } from '../src/models/Booking';
import { Event, EventDocument } from '../src/models/Event';
import {
  Payment,
  PaymentDocument,
  PaymentProvider,
  PaymentStatus,
} from '../src/models/Payment';
import { UserRole } from '../src/models/User';
import { signWebhookPayload } from '../src/services/paymentService';
import { generateToken } from '../src/utils/jwt';

describe('Payment Integration Routes (/api/payments)', () => {
  const originalJwtSecret = process.env.JWT_SECRET;
  const originalWebhookSecret = process.env.PAYMENT_WEBHOOK_SECRET;
  const originalNodeEnv = process.env.NODE_ENV;

  let eventStore: Map<string, EventDocument>;
  let bookingStore: Map<string, BookingDocument>;
  let paymentStore: Map<string, PaymentDocument>;

  let userOneId: string;
  let userTwoId: string;
  let userOneToken: string;
  let userTwoToken: string;

  const seedEvent = (seatsAvailable = 10) => {
    const doc = new Event({
      _id: new mongoose.Types.ObjectId(),
      eventCode: 'PAY-EVT-1',
      name: 'Payment Concert',
      venue: 'Arena',
      category: 'concert',
      dateTime: new Date('2028-10-15T18:00:00.000Z'),
      ticketPrice: 50,
      seatsAvailable,
    });
    doc.save = jest.fn().mockResolvedValue(doc);
    eventStore.set(String(doc._id), doc);
    return doc;
  };

  const seedBooking = (overrides: {
    user?: string;
    event?: string;
    tickets?: number;
    totalPrice?: number;
    status?: BookingStatus;
  }) => {
    const doc = new Booking({
      _id: new mongoose.Types.ObjectId(),
      user: overrides.user ?? userOneId,
      event: overrides.event ?? new mongoose.Types.ObjectId().toHexString(),
      tickets: overrides.tickets ?? 2,
      totalPrice: overrides.totalPrice ?? 100,
      status: overrides.status ?? BookingStatus.CONFIRMED,
    });
    doc.save = jest.fn().mockResolvedValue(doc);
    bookingStore.set(String(doc._id), doc);
    return doc;
  };

  const seedPayment = (data: Record<string, unknown>) => {
    const doc = new Payment({
      _id: new mongoose.Types.ObjectId(),
      ...data,
    });
    doc.save = jest.fn().mockResolvedValue(doc);
    paymentStore.set(String(doc._id), doc);
    return doc;
  };

  beforeEach(() => {
    process.env.JWT_SECRET = 'payment_routes_test_secret_12345';
    process.env.PAYMENT_WEBHOOK_SECRET = 'test_webhook_secret_12345';
    process.env.NODE_ENV = 'test';

    eventStore = new Map();
    bookingStore = new Map();
    paymentStore = new Map();

    userOneId = new mongoose.Types.ObjectId().toHexString();
    userTwoId = new mongoose.Types.ObjectId().toHexString();
    userOneToken = generateToken({ userId: userOneId, role: UserRole.USER });
    userTwoToken = generateToken({ userId: userTwoId, role: UserRole.USER });

    jest.spyOn(Booking, 'findById').mockImplementation(((id: string) =>
      Promise.resolve(bookingStore.get(String(id)) ?? null)
    ) as never);

    jest.spyOn(Booking, 'findByIdAndUpdate').mockImplementation(((
      id: string,
      update: Record<string, unknown>
    ) => {
      const booking = bookingStore.get(String(id)) ?? null;
      if (!booking) return Promise.resolve(null);
      Object.assign(booking, update);
      return Promise.resolve(booking);
    }) as never);

    jest.spyOn(Event, 'findByIdAndUpdate').mockImplementation(((
      id: string,
      update: { $inc?: { seatsAvailable?: number } }
    ) => {
      const event = eventStore.get(String(id)) ?? null;
      if (!event) return Promise.resolve(null);
      if (update.$inc?.seatsAvailable !== undefined) {
        event.seatsAvailable += update.$inc.seatsAvailable;
      }
      return Promise.resolve(event);
    }) as never);

    jest.spyOn(Payment, 'create').mockImplementation((async (
      data: Record<string, unknown>
    ) => seedPayment(data)) as never);

    jest.spyOn(Payment, 'findById').mockImplementation(((id: string) =>
      Promise.resolve(paymentStore.get(String(id)) ?? null)
    ) as never);

    jest.spyOn(Payment, 'findOne').mockImplementation(((
      filter: Record<string, unknown>
    ) => {
      const found = Array.from(paymentStore.values()).find((p) => {
        if (filter.idempotencyKey && p.idempotencyKey !== filter.idempotencyKey)
          return false;
        if (filter.booking && String(p.booking) !== String(filter.booking))
          return false;
        if (filter.status && p.status !== filter.status) return false;
        if (filter.transactionId && p.transactionId !== filter.transactionId)
          return false;
        return true;
      });
      return Promise.resolve(found ?? null);
    }) as never);

    jest.spyOn(Payment, 'find').mockImplementation(((
      filter: { user?: string } = {}
    ) => {
      const matched = Array.from(paymentStore.values()).filter(
        (p) => !filter.user || String(p.user) === String(filter.user)
      );
      return {
        sort: jest.fn(() => Promise.resolve(matched)),
      };
    }) as never);
  });

  afterEach(() => {
    if (originalJwtSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = originalJwtSecret;
    if (originalWebhookSecret === undefined)
      delete process.env.PAYMENT_WEBHOOK_SECRET;
    else process.env.PAYMENT_WEBHOOK_SECRET = originalWebhookSecret;
    process.env.NODE_ENV = originalNodeEnv;
    jest.restoreAllMocks();
  });

  describe('POST /api/payments/create', () => {
    it('creates a pending sandbox payment matching booking totalPrice', async () => {
      const event = seedEvent();
      const booking = seedBooking({
        user: userOneId,
        event: String(event._id),
        totalPrice: 100,
      });

      const res = await request(app)
        .post('/api/payments/create')
        .set('Authorization', `Bearer ${userOneToken}`)
        .send({
          bookingId: String(booking._id),
          provider: PaymentProvider.SANDBOX,
          idempotencyKey: 'idem_key_001',
        });

      expect(res.status).toBe(201);
      expect(res.body.data.payment).toMatchObject({
        booking: String(booking._id),
        amount: 100,
        currency: 'USD',
        provider: PaymentProvider.SANDBOX,
        status: PaymentStatus.PENDING,
      });
      expect(res.body.data.payment.transactionId).toMatch(/^txn_/);
    });

    it('returns existing payment when same idempotencyKey is retried and blocks paying twice', async () => {
      const event = seedEvent();
      const booking = seedBooking({
        user: userOneId,
        event: String(event._id),
        totalPrice: 100,
      });

      const first = await request(app)
        .post('/api/payments/create')
        .set('Authorization', `Bearer ${userOneToken}`)
        .send({ bookingId: String(booking._id), idempotencyKey: 'idem_retry_1' });

      const retry = await request(app)
        .post('/api/payments/create')
        .set('Authorization', `Bearer ${userOneToken}`)
        .send({ bookingId: String(booking._id), idempotencyKey: 'idem_retry_1' });

      expect(retry.body.data.payment.id).toBe(first.body.data.payment.id);
      expect(paymentStore.size).toBe(1);

      await request(app)
        .post(`/api/payments/${first.body.data.payment.id}/confirm`)
        .set('Authorization', `Bearer ${userOneToken}`)
        .send({ outcome: 'succeeded' });

      const duplicateAfterPaid = await request(app)
        .post('/api/payments/create')
        .set('Authorization', `Bearer ${userOneToken}`)
        .send({ bookingId: String(booking._id), idempotencyKey: 'idem_new_2' });

      expect(duplicateAfterPaid.status).toBe(409);
    });

    it('rejects paying for another user booking (403) or cancelled booking (400)', async () => {
      const booking = seedBooking({ user: userOneId });

      const forbiddenRes = await request(app)
        .post('/api/payments/create')
        .set('Authorization', `Bearer ${userTwoToken}`)
        .send({ bookingId: String(booking._id) });
      expect(forbiddenRes.status).toBe(403);

      const cancelledBooking = seedBooking({
        user: userOneId,
        status: BookingStatus.CANCELLED,
      });
      const cancelledRes = await request(app)
        .post('/api/payments/create')
        .set('Authorization', `Bearer ${userOneToken}`)
        .send({ bookingId: String(cancelledBooking._id) });
      expect(cancelledRes.status).toBe(400);
    });
  });

  describe('POST /api/payments/:id/confirm and POST /api/payments/webhook', () => {
    it('handles sandbox payment failure cleanly', async () => {
      const booking = seedBooking({ user: userOneId });
      const payment = seedPayment({
        booking: String(booking._id),
        user: userOneId,
        amount: 100,
        transactionId: 'txn_fail_1',
        status: PaymentStatus.PENDING,
      });

      const res = await request(app)
        .post(`/api/payments/${payment._id}/confirm`)
        .set('Authorization', `Bearer ${userOneToken}`)
        .send({ outcome: 'failed', failureReason: 'Insufficient funds' });

      expect(res.status).toBe(200);
      expect(res.body.data.payment.status).toBe(PaymentStatus.FAILED);
      expect(res.body.data.payment.failureReason).toBe('Insufficient funds');
    });

    it('verifies webhook HMAC signature, processes payment idempotently, and blocks forged signatures', async () => {
      const booking = seedBooking({ user: userOneId });
      const payment = seedPayment({
        booking: String(booking._id),
        user: userOneId,
        amount: 100,
        transactionId: 'txn_webhook_1',
        status: PaymentStatus.PENDING,
      });

      const payload = {
        event: 'payment.succeeded' as const,
        transactionId: 'txn_webhook_1',
      };

      const invalidSigRes = await request(app)
        .post('/api/payments/webhook')
        .set('x-payment-signature', 'forged_signature')
        .send(payload);
      expect(invalidSigRes.status).toBe(401);

      const validSignature = signWebhookPayload(payload);
      const okRes = await request(app)
        .post('/api/payments/webhook')
        .set('x-payment-signature', validSignature)
        .send(payload);

      expect(okRes.status).toBe(200);
      expect(okRes.body.data.duplicate).toBe(false);
      expect(okRes.body.data.payment.status).toBe(PaymentStatus.SUCCEEDED);
      expect(payment.status).toBe(PaymentStatus.SUCCEEDED);

      const replayRes = await request(app)
        .post('/api/payments/webhook')
        .set('x-payment-signature', validSignature)
        .send(payload);
      expect(replayRes.status).toBe(200);
      expect(replayRes.body.data.duplicate).toBe(true);
    });
  });

  describe('POST /api/payments/:id/refund and GET /api/payments/me', () => {
    it('refunds a succeeded payment, cancels booking, and restores event seats', async () => {
      const event = seedEvent(8);
      const booking = seedBooking({
        user: userOneId,
        event: String(event._id),
        tickets: 2,
      });
      const payment = seedPayment({
        booking: String(booking._id),
        user: userOneId,
        amount: 100,
        transactionId: 'txn_refund_1',
        status: PaymentStatus.SUCCEEDED,
      });

      const res = await request(app)
        .post(`/api/payments/${payment._id}/refund`)
        .set('Authorization', `Bearer ${userOneToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.payment.status).toBe(PaymentStatus.REFUNDED);
      expect(booking.status).toBe(BookingStatus.CANCELLED);
      expect(event.seatsAvailable).toBe(10);

      const historyRes = await request(app)
        .get('/api/payments/me')
        .set('Authorization', `Bearer ${userOneToken}`);
      expect(historyRes.status).toBe(200);
      expect(historyRes.body.data.payments).toHaveLength(1);
    });
  });
});
