import mongoose from 'mongoose';
import request from 'supertest';
import app from '../src/app';
import { Booking, BookingDocument, BookingStatus } from '../src/models/Booking';
import { Event, EventDocument } from '../src/models/Event';
import { Payment, PaymentDocument, PaymentStatus } from '../src/models/Payment';
import { User, UserDocument, UserRole } from '../src/models/User';
import { signWebhookPayload } from '../src/services/paymentService';
import { generateToken } from '../src/utils/jwt';
import { hashPassword } from '../src/utils/password';

describe('Backend End-to-End API Flow, Security & Concurrency Verification', () => {
  const originalJwtSecret = process.env.JWT_SECRET;
  const originalWebhookSecret = process.env.PAYMENT_WEBHOOK_SECRET;
  const originalNodeEnv = process.env.NODE_ENV;

  let userStore: Map<string, UserDocument>;
  let eventStore: Map<string, EventDocument>;
  let bookingStore: Map<string, BookingDocument>;
  let paymentStore: Map<string, PaymentDocument>;

  beforeEach(() => {
    process.env.JWT_SECRET = 'phase9_final_verification_secret_12345';
    process.env.PAYMENT_WEBHOOK_SECRET = 'phase9_webhook_secret_12345';
    process.env.NODE_ENV = 'production';

    userStore = new Map();
    eventStore = new Map();
    bookingStore = new Map();
    paymentStore = new Map();

    jest.spyOn(User, 'findOne').mockImplementation(((
      filter: { email?: string }
    ) => {
      const found = Array.from(userStore.values()).find(
        (u) => u.email === filter.email?.toLowerCase()
      );
      const promise = Promise.resolve(found ?? null);
      return Object.assign(promise, { select: jest.fn().mockReturnValue(promise) });
    }) as never);

    jest.spyOn(User, 'create').mockImplementation((async (data: {
      name: string;
      email: string;
      password: string;
      role?: UserRole;
    }) => {
      const doc = new User({
        _id: new mongoose.Types.ObjectId(),
        name: data.name,
        email: data.email,
        password: await hashPassword(data.password),
        role: data.role ?? UserRole.USER,
      });
      userStore.set(String(doc._id), doc);
      return doc;
    }) as never);

    jest.spyOn(Event, 'findOne').mockImplementation(((
      filter: { eventCode?: string }
    ) => {
      const found = Array.from(eventStore.values()).find(
        (e) => e.eventCode === filter.eventCode
      );
      return Promise.resolve(found ?? null);
    }) as never);

    jest.spyOn(Event, 'create').mockImplementation((async (
      data: Record<string, unknown>
    ) => {
      const doc = new Event({ _id: new mongoose.Types.ObjectId(), ...data });
      eventStore.set(String(doc._id), doc);
      return doc;
    }) as never);

    jest.spyOn(Event, 'findById').mockImplementation(((id: string) =>
      Promise.resolve(eventStore.get(String(id)) ?? null)
    ) as never);

    jest.spyOn(Event, 'findOneAndUpdate').mockImplementation(((
      filter: {
        _id: string;
        dateTime?: { $gt?: Date };
        seatsAvailable?: { $gte?: number };
      },
      update: { $inc?: { seatsAvailable?: number } }
    ) => {
      const event = eventStore.get(String(filter._id));
      if (!event) return Promise.resolve(null);
      if (filter.dateTime?.$gt && !(event.dateTime > filter.dateTime.$gt))
        return Promise.resolve(null);
      if (
        filter.seatsAvailable?.$gte !== undefined &&
        event.seatsAvailable < filter.seatsAvailable.$gte
      )
        return Promise.resolve(null);
      if (update.$inc?.seatsAvailable !== undefined) {
        event.seatsAvailable += update.$inc.seatsAvailable;
      }
      return Promise.resolve(event);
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

    jest.spyOn(Booking, 'create').mockImplementation((async (
      data: Record<string, unknown>
    ) => {
      const doc = new Booking({ _id: new mongoose.Types.ObjectId(), ...data });
      doc.save = jest.fn().mockResolvedValue(doc);
      bookingStore.set(String(doc._id), doc);
      return doc;
    }) as never);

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

    jest.spyOn(Booking, 'findOneAndUpdate').mockImplementation(((
      filter: { _id: string; user: string; status: BookingStatus },
      update: { status: BookingStatus }
    ) => {
      const booking = bookingStore.get(String(filter._id));
      if (
        !booking ||
        String(booking.user) !== String(filter.user) ||
        booking.status !== filter.status
      ) {
        return Promise.resolve(null);
      }
      booking.status = update.status;
      return Promise.resolve(booking);
    }) as never);

    jest.spyOn(Payment, 'create').mockImplementation((async (
      data: Record<string, unknown>
    ) => {
      const doc = new Payment({ _id: new mongoose.Types.ObjectId(), ...data });
      doc.save = jest.fn().mockResolvedValue(doc);
      paymentStore.set(String(doc._id), doc);
      return doc;
    }) as never);

    jest.spyOn(Payment, 'findOne').mockImplementation(((
      filter: Record<string, unknown>
    ) => {
      const found = Array.from(paymentStore.values()).find((p) => {
        if (filter.booking && String(p.booking) !== String(filter.booking))
          return false;
        if (filter.status && p.status !== filter.status) return false;
        if (filter.transactionId && p.transactionId !== filter.transactionId)
          return false;
        return true;
      });
      return Promise.resolve(found ?? null);
    }) as never);

    jest.spyOn(Payment, 'findById').mockImplementation(((id: string) =>
      Promise.resolve(paymentStore.get(String(id)) ?? null)
    ) as never);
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

  it('completes full lifecycle: register -> create event -> add seats -> book -> pay -> webhook -> refund', async () => {
    const adminToken = generateToken({
      userId: new mongoose.Types.ObjectId().toHexString(),
      role: UserRole.ADMIN,
    });

    const registerRes = await request(app).post('/api/auth/register').send({
      name: 'Palak Sheth',
      email: 'palak@example.com',
      password: 'Password123!',
    });
    expect(registerRes.status).toBe(201);
    const userToken = registerRes.body.data.token as string;

    const eventRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'FINAL-2028',
        name: 'Grand Finale',
        venue: 'Stadium',
        category: 'concert',
        dateTime: '2028-12-20T19:00:00.000Z',
        ticketPrice: 75,
        seatsAvailable: 10,
      });
    expect(eventRes.status).toBe(201);
    const eventId = eventRes.body.data.event.id as string;

    const addSeatsRes = await request(app)
      .post(`/api/events/${eventId}/add-seats`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: 5 });
    expect(addSeatsRes.status).toBe(200);
    expect(addSeatsRes.body.data.event.seatsAvailable).toBe(15);

    const bookRes = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 3 });
    expect(bookRes.status).toBe(201);
    expect(bookRes.body.data.seatsAvailable).toBe(12);
    expect(bookRes.body.data.booking.totalPrice).toBe(225);

    const payRes = await request(app)
      .post('/api/payments/create')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ bookingId: bookRes.body.data.booking.id });
    expect(payRes.status).toBe(201);
    const payment = payRes.body.data.payment;

    const webhookPayload = {
      event: 'payment.succeeded' as const,
      transactionId: payment.transactionId as string,
    };
    const webhookRes = await request(app)
      .post('/api/payments/webhook')
      .set('x-payment-signature', signWebhookPayload(webhookPayload))
      .send(webhookPayload);
    expect(webhookRes.status).toBe(200);
    expect(webhookRes.body.data.payment.status).toBe(PaymentStatus.SUCCEEDED);

    const refundRes = await request(app)
      .post(`/api/payments/${payment.id}/refund`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(refundRes.status).toBe(200);
    expect(refundRes.body.data.payment.status).toBe(PaymentStatus.REFUNDED);
    expect(eventStore.get(eventId)?.seatsAvailable).toBe(15);
  });

  it('prevents overbooking under 5 simultaneous multi-user booking requests', async () => {
    const adminToken = generateToken({
      userId: new mongoose.Types.ObjectId().toHexString(),
      role: UserRole.ADMIN,
    });

    const eventRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'RACE-2028',
        name: 'Limited Show',
        venue: 'Club',
        category: 'concert',
        dateTime: '2028-12-25T19:00:00.000Z',
        ticketPrice: 50,
        seatsAvailable: 7,
      });
    const eventId = eventRes.body.data.event.id as string;

    const tokens = Array.from({ length: 5 }, () =>
      generateToken({
        userId: new mongoose.Types.ObjectId().toHexString(),
        role: UserRole.USER,
      })
    );

    const responses = await Promise.all(
      tokens.map((token) =>
        request(app)
          .post(`/api/events/${eventId}/book`)
          .set('Authorization', `Bearer ${token}`)
          .send({ tickets: 3 })
      )
    );

    const succeeded = responses.filter((r) => r.status === 201);
    const rejected = responses.filter((r) => r.status === 400);

    expect(succeeded).toHaveLength(2);
    expect(rejected).toHaveLength(3);
    expect(eventStore.get(eventId)?.seatsAvailable).toBe(1);
    expect(bookingStore.size).toBe(2);
  });

  it('enforces security boundaries in production mode without leaking stack traces', async () => {
    const res = await request(app).get('/api/unknown-security-probe');
    expect(res.status).toBe(404);
    expect(res.body.stack).toBeUndefined();

    const adminProbe = await request(app).get('/api/admin/reports/sales');
    expect(adminProbe.status).toBe(401);
  });
});
