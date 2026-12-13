import mongoose from 'mongoose';
import request from 'supertest';
import app from '../src/app';
import { Booking, BookingDocument, BookingStatus } from '../src/models/Booking';
import { Event, EventDocument } from '../src/models/Event';
import { UserRole } from '../src/models/User';
import { generateToken } from '../src/utils/jwt';

describe('Booking Management & Concurrency Routes (/api/events/:id/book & /api/bookings)', () => {
  const originalJwtSecret = process.env.JWT_SECRET;
  const originalNodeEnv = process.env.NODE_ENV;

  let eventStore: Map<string, EventDocument>;
  let bookingStore: Map<string, BookingDocument>;
  let userOneId: string;
  let userTwoId: string;
  let userOneToken: string;
  let userTwoToken: string;

  const seedEvent = (overrides: Partial<{
    eventCode: string;
    name: string;
    dateTime: Date;
    ticketPrice: number;
    seatsAvailable: number;
  }> = {}): EventDocument => {
    const doc = new Event({
      _id: new mongoose.Types.ObjectId(),
      eventCode: overrides.eventCode ?? 'BOOK-101',
      name: overrides.name ?? 'Comedy Gala',
      venue: 'Main Auditorium',
      category: 'theatre',
      dateTime: overrides.dateTime ?? new Date('2028-11-20T19:00:00.000Z'),
      ticketPrice: overrides.ticketPrice ?? 19.99,
      seatsAvailable: overrides.seatsAvailable ?? 10,
    });
    eventStore.set(String(doc._id), doc);
    return doc;
  };

  const seedBooking = (overrides: Partial<{
    user: string;
    event: string;
    tickets: number;
    totalPrice: number;
    status: BookingStatus;
    bookedAt: Date;
  }> = {}): BookingDocument => {
    const doc = new Booking({
      _id: new mongoose.Types.ObjectId(),
      user: overrides.user ?? userOneId,
      event: overrides.event ?? new mongoose.Types.ObjectId().toHexString(),
      tickets: overrides.tickets ?? 2,
      totalPrice: overrides.totalPrice ?? 39.98,
      bookedAt: overrides.bookedAt ?? new Date(),
      status: overrides.status ?? BookingStatus.CONFIRMED,
    });
    bookingStore.set(String(doc._id), doc);
    return doc;
  };

  beforeEach(() => {
    process.env.JWT_SECRET = 'booking_routes_test_secret_12345';
    process.env.NODE_ENV = 'test';
    eventStore = new Map();
    bookingStore = new Map();

    userOneId = new mongoose.Types.ObjectId().toHexString();
    userTwoId = new mongoose.Types.ObjectId().toHexString();
    userOneToken = generateToken({ userId: userOneId, role: UserRole.USER });
    userTwoToken = generateToken({ userId: userTwoId, role: UserRole.USER });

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
      if (!event) {
        return Promise.resolve(null);
      }
      if (filter.dateTime?.$gt && !(event.dateTime > filter.dateTime.$gt)) {
        return Promise.resolve(null);
      }
      if (
        filter.seatsAvailable?.$gte !== undefined &&
        event.seatsAvailable < filter.seatsAvailable.$gte
      ) {
        return Promise.resolve(null);
      }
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
      if (!event) {
        return Promise.resolve(null);
      }
      if (update.$inc?.seatsAvailable !== undefined) {
        event.seatsAvailable += update.$inc.seatsAvailable;
      }
      return Promise.resolve(event);
    }) as never);

    jest.spyOn(Booking, 'create').mockImplementation((async (
      data: Record<string, unknown>
    ) => {
      const doc = new Booking({
        _id: new mongoose.Types.ObjectId(),
        ...data,
      });
      bookingStore.set(String(doc._id), doc);
      return doc;
    }) as never);

    jest.spyOn(Booking, 'findById').mockImplementation(((id: string) =>
      Promise.resolve(bookingStore.get(String(id)) ?? null)
    ) as never);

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

    jest.spyOn(Booking, 'find').mockImplementation(((
      filter: { user?: string }
    ) => {
      const matched = Array.from(bookingStore.values()).filter(
        (b) => String(b.user) === String(filter.user)
      );
      return {
        populate: jest.fn(() => ({
          sort: jest.fn(() => {
            const populated = matched.map((b) => {
              const eventDoc = eventStore.get(String(b.event));
              const clone = b.toObject() as unknown as Record<string, unknown>;
              clone.event = eventDoc ?? b.event;
              return clone;
            });
            return Promise.resolve(
              populated.sort(
                (a, b) =>
                  new Date(String(b.bookedAt)).getTime() -
                  new Date(String(a.bookedAt)).getTime()
              )
            );
          }),
        })),
      };
    }) as never);
  });

  afterEach(() => {
    if (originalJwtSecret === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = originalJwtSecret;
    }
    process.env.NODE_ENV = originalNodeEnv;
    jest.restoreAllMocks();
  });

  describe('POST /api/events/:id/book', () => {
    it('books tickets, deducts seatsAvailable, and calculates totalPrice accurately', async () => {
      const event = seedEvent({ ticketPrice: 19.99, seatsAvailable: 10 });

      const res = await request(app)
        .post(`/api/events/${event._id}/book`)
        .set('Authorization', `Bearer ${userOneToken}`)
        .send({ tickets: 3 });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.seatsAvailable).toBe(7);
      expect(res.body.data.booking).toMatchObject({
        user: userOneId,
        event: String(event._id),
        tickets: 3,
        totalPrice: 59.97,
        status: BookingStatus.CONFIRMED,
      });
      expect(event.seatsAvailable).toBe(7);
    });

    it('rejects bookings exceeding seatsAvailable without modifying seats', async () => {
      const event = seedEvent({ seatsAvailable: 4 });

      const res = await request(app)
        .post(`/api/events/${event._id}/book`)
        .set('Authorization', `Bearer ${userOneToken}`)
        .send({ tickets: 5 });

      expect(res.status).toBe(400);
      expect(event.seatsAvailable).toBe(4);
      expect(bookingStore.size).toBe(0);
    });

    it('rejects zero, negative, or fractional ticket counts', async () => {
      const event = seedEvent({ seatsAvailable: 10 });

      for (const badTickets of [0, -1, 1.5]) {
        const res = await request(app)
          .post(`/api/events/${event._id}/book`)
          .set('Authorization', `Bearer ${userOneToken}`)
          .send({ tickets: badTickets });
        expect(res.status).toBe(400);
      }

      expect(event.seatsAvailable).toBe(10);
    });

    it('rejects booking for an event whose dateTime has already passed', async () => {
      const pastEvent = seedEvent({
        dateTime: new Date('2020-01-01T10:00:00.000Z'),
        seatsAvailable: 10,
      });

      const res = await request(app)
        .post(`/api/events/${pastEvent._id}/book`)
        .set('Authorization', `Bearer ${userOneToken}`)
        .send({ tickets: 2 });

      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/past/i);
      expect(pastEvent.seatsAvailable).toBe(10);
    });

    it('prevents overbooking when concurrent requests compete for limited seats', async () => {
      const event = seedEvent({ ticketPrice: 50, seatsAvailable: 5 });

      const [resA, resB] = await Promise.all([
        request(app)
          .post(`/api/events/${event._id}/book`)
          .set('Authorization', `Bearer ${userOneToken}`)
          .send({ tickets: 4 }),
        request(app)
          .post(`/api/events/${event._id}/book`)
          .set('Authorization', `Bearer ${userTwoToken}`)
          .send({ tickets: 4 }),
      ]);

      const statuses = [resA.status, resB.status].sort();
      expect(statuses).toEqual([201, 400]);
      expect(event.seatsAvailable).toBe(1);
      expect(bookingStore.size).toBe(1);
    });

    it('rolls back reserved seats if creating the booking record fails', async () => {
      const event = seedEvent({ seatsAvailable: 10 });
      jest
        .spyOn(Booking, 'create')
        .mockRejectedValueOnce(new Error('Database write failure'));

      const res = await request(app)
        .post(`/api/events/${event._id}/book`)
        .set('Authorization', `Bearer ${userOneToken}`)
        .send({ tickets: 3 });

      expect(res.status).toBe(500);
      expect(event.seatsAvailable).toBe(10);
    });
  });

  describe('GET /api/bookings/me', () => {
    it('returns only the authenticated user bookings', async () => {
      const event = seedEvent({ eventCode: 'ME-1' });
      seedBooking({ user: userOneId, event: String(event._id), tickets: 2 });
      seedBooking({ user: userTwoId, event: String(event._id), tickets: 1 });

      const res = await request(app)
        .get('/api/bookings/me')
        .set('Authorization', `Bearer ${userOneToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.bookings).toHaveLength(1);
      expect(res.body.data.bookings[0].user).toBe(userOneId);
      expect(res.body.data.bookings[0].event.eventCode).toBe('ME-1');
    });

    it('rejects unauthenticated requests with 401', async () => {
      const res = await request(app).get('/api/bookings/me');
      expect(res.status).toBe(401);
    });
  });

  describe('POST /api/bookings/:id/cancel', () => {
    it('allows booking owner to cancel before event starts and restores seats', async () => {
      const event = seedEvent({ seatsAvailable: 8 });
      const booking = seedBooking({
        user: userOneId,
        event: String(event._id),
        tickets: 2,
      });

      const res = await request(app)
        .post(`/api/bookings/${booking._id}/cancel`)
        .set('Authorization', `Bearer ${userOneToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.booking.status).toBe(BookingStatus.CANCELLED);
      expect(res.body.data.seatsAvailable).toBe(10);
      expect(event.seatsAvailable).toBe(10);
    });

    it('prevents another user from cancelling someone else booking (403)', async () => {
      const event = seedEvent({ seatsAvailable: 8 });
      const booking = seedBooking({
        user: userOneId,
        event: String(event._id),
        tickets: 2,
      });

      const res = await request(app)
        .post(`/api/bookings/${booking._id}/cancel`)
        .set('Authorization', `Bearer ${userTwoToken}`);

      expect(res.status).toBe(403);
      expect(booking.status).toBe(BookingStatus.CONFIRMED);
      expect(event.seatsAvailable).toBe(8);
    });

    it('prevents cancelling the same booking twice', async () => {
      const event = seedEvent({ seatsAvailable: 8 });
      const booking = seedBooking({
        user: userOneId,
        event: String(event._id),
        tickets: 2,
        status: BookingStatus.CANCELLED,
      });

      const res = await request(app)
        .post(`/api/bookings/${booking._id}/cancel`)
        .set('Authorization', `Bearer ${userOneToken}`);

      expect(res.status).toBe(400);
      expect(event.seatsAvailable).toBe(8);
    });

    it('prevents cancelling a booking after the event has started', async () => {
      const startedEvent = seedEvent({
        dateTime: new Date('2020-01-01T10:00:00.000Z'),
        seatsAvailable: 8,
      });
      const booking = seedBooking({
        user: userOneId,
        event: String(startedEvent._id),
        tickets: 2,
      });

      const res = await request(app)
        .post(`/api/bookings/${booking._id}/cancel`)
        .set('Authorization', `Bearer ${userOneToken}`);

      expect(res.status).toBe(400);
      expect(booking.status).toBe(BookingStatus.CONFIRMED);
      expect(startedEvent.seatsAvailable).toBe(8);
    });
  });
});
