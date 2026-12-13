import mongoose from 'mongoose';
import request from 'supertest';
import app from '../src/app';
import { Booking, BookingDocument, BookingStatus } from '../src/models/Booking';
import { Event, EventDocument } from '../src/models/Event';
import { Payment, PaymentDocument, PaymentStatus } from '../src/models/Payment';
import { User, UserDocument, UserRole } from '../src/models/User';
import { generateToken } from '../src/utils/jwt';

describe('Admin Routes & Reporting (/api/admin)', () => {
  const originalJwtSecret = process.env.JWT_SECRET;
  const originalNodeEnv = process.env.NODE_ENV;

  let userStore: Map<string, UserDocument>;
  let eventStore: Map<string, EventDocument>;
  let bookingStore: Map<string, BookingDocument>;
  let paymentStore: Map<string, PaymentDocument>;

  let adminId: string;
  let memberId: string;
  let adminToken: string;
  let memberToken: string;

  beforeEach(() => {
    process.env.JWT_SECRET = 'admin_routes_test_secret_12345';
    process.env.NODE_ENV = 'test';

    userStore = new Map();
    eventStore = new Map();
    bookingStore = new Map();
    paymentStore = new Map();

    const adminDoc = new User({
      _id: new mongoose.Types.ObjectId(),
      name: 'Admin User',
      email: 'admin@example.com',
      password: 'HashedPassword123!',
      role: UserRole.ADMIN,
    });
    adminDoc.save = jest.fn().mockResolvedValue(adminDoc);
    userStore.set(String(adminDoc._id), adminDoc);

    const memberDoc = new User({
      _id: new mongoose.Types.ObjectId(),
      name: 'Regular User',
      email: 'member@example.com',
      password: 'HashedPassword123!',
      role: UserRole.USER,
    });
    memberDoc.save = jest.fn().mockResolvedValue(memberDoc);
    userStore.set(String(memberDoc._id), memberDoc);

    adminId = String(adminDoc._id);
    memberId = String(memberDoc._id);
    adminToken = generateToken({ userId: adminId, role: UserRole.ADMIN });
    memberToken = generateToken({ userId: memberId, role: UserRole.USER });

    const event1 = new Event({
      _id: new mongoose.Types.ObjectId(),
      eventCode: 'ADM-1',
      name: 'Tech Expo',
      venue: 'Expo Hall',
      category: 'conference',
      dateTime: new Date('2028-04-01T10:00:00.000Z'),
      ticketPrice: 100,
      seatsAvailable: 50,
    });
    eventStore.set(String(event1._id), event1);

    const bookingConfirmed = new Booking({
      _id: new mongoose.Types.ObjectId(),
      user: memberDoc._id,
      event: event1._id,
      tickets: 3,
      totalPrice: 300,
      status: BookingStatus.CONFIRMED,
    });
    const bookingCancelled = new Booking({
      _id: new mongoose.Types.ObjectId(),
      user: memberDoc._id,
      event: event1._id,
      tickets: 2,
      totalPrice: 200,
      status: BookingStatus.CANCELLED,
    });
    bookingStore.set(String(bookingConfirmed._id), bookingConfirmed);
    bookingStore.set(String(bookingCancelled._id), bookingCancelled);

    const paymentSucceeded = new Payment({
      _id: new mongoose.Types.ObjectId(),
      booking: bookingConfirmed._id,
      user: memberDoc._id,
      amount: 300,
      transactionId: 'txn_admin_rep_1',
      status: PaymentStatus.SUCCEEDED,
    });
    paymentStore.set(String(paymentSucceeded._id), paymentSucceeded);

    jest.spyOn(User, 'find').mockImplementation((() => ({
      sort: jest.fn(() => Promise.resolve(Array.from(userStore.values()))),
    })) as never);

    jest.spyOn(User, 'findById').mockImplementation(((id: string) =>
      Promise.resolve(userStore.get(String(id)) ?? null)
    ) as never);

    jest.spyOn(Event, 'find').mockImplementation((() => {
      const list = Array.from(eventStore.values());
      const promise = Promise.resolve(list);
      return Object.assign(promise, {
        sort: jest.fn(() => Promise.resolve(list)),
      });
    }) as never);

    jest.spyOn(Booking, 'find').mockImplementation(((
      filter: { status?: BookingStatus } = {}
    ) => {
      const list = Array.from(bookingStore.values()).filter(
        (b) => !filter.status || b.status === filter.status
      );
      const promise = Promise.resolve(list);
      return Object.assign(promise, {
        sort: jest.fn(() => Promise.resolve(list)),
      });
    }) as never);

    jest.spyOn(Payment, 'find').mockImplementation((() =>
      Promise.resolve(Array.from(paymentStore.values()))
    ) as never);
  });

  afterEach(() => {
    if (originalJwtSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = originalJwtSecret;
    process.env.NODE_ENV = originalNodeEnv;
    jest.restoreAllMocks();
  });

  it('blocks non-admin and unauthenticated access to all /api/admin endpoints', async () => {
    for (const path of [
      '/api/admin/users',
      '/api/admin/events',
      '/api/admin/bookings',
      '/api/admin/reports/sales',
      '/api/admin/reports/bookings',
    ]) {
      const unauth = await request(app).get(path);
      expect(unauth.status).toBe(401);

      const forbidden = await request(app)
        .get(path)
        .set('Authorization', `Bearer ${memberToken}`);
      expect(forbidden.status).toBe(403);
    }
  });

  it('lists all users without leaking passwords and updates user role', async () => {
    const listRes = await request(app)
      .get('/api/admin/users')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(listRes.status).toBe(200);
    expect(listRes.body.data.users).toHaveLength(2);
    for (const u of listRes.body.data.users) {
      expect(u.password).toBeUndefined();
    }

    const promoteRes = await request(app)
      .patch(`/api/admin/users/${memberId}/role`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ role: UserRole.ADMIN });

    expect(promoteRes.status).toBe(200);
    expect(promoteRes.body.data.user.role).toBe(UserRole.ADMIN);

    const selfDemoteRes = await request(app)
      .patch(`/api/admin/users/${adminId}/role`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ role: UserRole.USER });
    expect(selfDemoteRes.status).toBe(400);
  });

  it('lists admin events and bookings with optional status filtering', async () => {
    const eventsRes = await request(app)
      .get('/api/admin/events')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(eventsRes.status).toBe(200);
    expect(eventsRes.body.data.events).toHaveLength(1);

    const confirmedRes = await request(app)
      .get('/api/admin/bookings?status=confirmed')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(confirmedRes.status).toBe(200);
    expect(confirmedRes.body.data.bookings).toHaveLength(1);
    expect(confirmedRes.body.data.bookings[0].status).toBe(
      BookingStatus.CONFIRMED
    );
  });

  it('returns accurate sales and booking reports', async () => {
    const salesRes = await request(app)
      .get('/api/admin/reports/sales')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(salesRes.status).toBe(200);
    expect(salesRes.body.data.report).toMatchObject({
      totalRevenue: 300,
      totalTicketsSold: 3,
      totalConfirmedBookings: 1,
      totalCancelledBookings: 1,
      succeededPaymentsCount: 1,
      totalPaymentsVolume: 300,
    });
    expect(salesRes.body.data.report.byEvent).toHaveLength(1);

    const bookingReportRes = await request(app)
      .get('/api/admin/reports/bookings')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(bookingReportRes.status).toBe(200);
    expect(bookingReportRes.body.data.report).toEqual({
      totalBookings: 2,
      confirmedBookings: 1,
      cancelledBookings: 1,
      totalTicketsBooked: 3,
      totalTicketsCancelled: 2,
      totalEventsCount: 1,
    });
  });
});
