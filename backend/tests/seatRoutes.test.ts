import mongoose from 'mongoose';
import request from 'supertest';
import app from '../src/app';
import { Event, EventDocument } from '../src/models/Event';
import { Seat, SeatDocument, SeatStatus } from '../src/models/Seat';
import { UserRole } from '../src/models/User';
import { generateToken } from '../src/utils/jwt';

describe('Seat Management Routes (/api/events/:id/seats)', () => {
  const originalJwtSecret = process.env.JWT_SECRET;
  const originalNodeEnv = process.env.NODE_ENV;

  let eventStore: Map<string, EventDocument>;
  let seatStore: Map<string, SeatDocument>;
  let adminToken: string;
  let userOneId: string;
  let userTwoId: string;
  let userOneToken: string;
  let userTwoToken: string;

  const seedEvent = (dateTime = new Date('2028-12-01T18:00:00.000Z')) => {
    const doc = new Event({
      _id: new mongoose.Types.ObjectId(),
      eventCode: 'SEAT-EVT-1',
      name: 'Seat Selection Show',
      venue: 'Grand Theatre',
      category: 'theatre',
      dateTime,
      ticketPrice: 80,
      seatsAvailable: 10,
    });
    eventStore.set(String(doc._id), doc);
    return doc;
  };

  const seedSeat = (overrides: {
    event: string;
    seatNumber: string;
    section?: string;
    status?: SeatStatus;
    reservedBy?: string | null;
    reservedUntil?: Date | null;
  }): SeatDocument => {
    const doc = new Seat({
      _id: new mongoose.Types.ObjectId(),
      event: overrides.event,
      seatNumber: overrides.seatNumber,
      section: overrides.section ?? 'standard',
      status: overrides.status ?? SeatStatus.AVAILABLE,
      reservedBy: overrides.reservedBy ?? null,
      reservedUntil: overrides.reservedUntil ?? null,
    });
    seatStore.set(String(doc._id), doc);
    return doc;
  };

  const matchesSeatFilter = (
    seat: SeatDocument,
    filter: Record<string, unknown>
  ): boolean => {
    if (filter.event && String(seat.event) !== String(filter.event)) {
      return false;
    }
    if (filter.seatNumber) {
      if (
        typeof filter.seatNumber === 'object' &&
        '$in' in (filter.seatNumber as Record<string, unknown>)
      ) {
        const list = (filter.seatNumber as { $in: string[] }).$in;
        if (!list.includes(seat.seatNumber)) return false;
      } else if (seat.seatNumber !== filter.seatNumber) {
        return false;
      }
    }
    if (filter.status && seat.status !== filter.status) {
      return false;
    }
    if (
      filter.reservedBy !== undefined &&
      String(seat.reservedBy) !== String(filter.reservedBy)
    ) {
      return false;
    }
    if (filter.reservedUntil && typeof filter.reservedUntil === 'object') {
      const range = filter.reservedUntil as { $lte?: Date; $gt?: Date };
      if (!seat.reservedUntil) return false;
      if (range.$lte && !(seat.reservedUntil <= range.$lte)) return false;
      if (range.$gt && !(seat.reservedUntil > range.$gt)) return false;
    }
    return true;
  };

  beforeEach(() => {
    process.env.JWT_SECRET = 'seat_routes_test_secret_12345';
    process.env.NODE_ENV = 'test';
    eventStore = new Map();
    seatStore = new Map();

    adminToken = generateToken({
      userId: new mongoose.Types.ObjectId().toHexString(),
      role: UserRole.ADMIN,
    });
    userOneId = new mongoose.Types.ObjectId().toHexString();
    userTwoId = new mongoose.Types.ObjectId().toHexString();
    userOneToken = generateToken({ userId: userOneId, role: UserRole.USER });
    userTwoToken = generateToken({ userId: userTwoId, role: UserRole.USER });

    jest.spyOn(Event, 'findById').mockImplementation(((id: string) =>
      Promise.resolve(eventStore.get(String(id)) ?? null)
    ) as never);

    jest.spyOn(Seat, 'find').mockImplementation(((
      filter: Record<string, unknown> = {}
    ) => {
      const matched = Array.from(seatStore.values()).filter((s) =>
        matchesSeatFilter(s, filter)
      );
      const promise = Promise.resolve(matched);
      return Object.assign(promise, {
        sort: jest.fn(() =>
          Promise.resolve(
            [...matched].sort((a, b) =>
              a.seatNumber.localeCompare(b.seatNumber)
            )
          )
        ),
      });
    }) as never);

    jest.spyOn(Seat, 'insertMany').mockImplementation((async (
      docs: Array<{ event: string; seatNumber: string; section: string }>
    ) =>
      docs.map((d) =>
        seedSeat({
          event: String(d.event),
          seatNumber: d.seatNumber,
          section: d.section,
        })
      )) as never);

    jest.spyOn(Seat, 'updateMany').mockImplementation((async (
      filter: Record<string, unknown>,
      update: { $set?: Record<string, unknown> }
    ) => {
      let modifiedCount = 0;
      for (const seat of seatStore.values()) {
        if (matchesSeatFilter(seat, filter) && update.$set) {
          Object.assign(seat, update.$set);
          modifiedCount += 1;
        }
      }
      return { modifiedCount };
    }) as never);

    jest.spyOn(Seat, 'findOneAndUpdate').mockImplementation((async (
      filter: Record<string, unknown>,
      update: { $set?: Record<string, unknown> }
    ) => {
      const seat = Array.from(seatStore.values()).find((s) =>
        matchesSeatFilter(s, filter)
      );
      if (!seat) {
        return null;
      }
      if (update.$set) {
        Object.assign(seat, update.$set);
      }
      return seat;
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

  describe('POST /api/events/:id/seats (Admin only)', () => {
    it('allows admin to create named seats and rejects duplicate seats', async () => {
      const event = seedEvent();

      const createRes = await request(app)
        .post(`/api/events/${event._id}/seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seatNumbers: ['a1', 'a2', 'a1'], section: 'VIP' });

      expect(createRes.status).toBe(201);
      expect(createRes.body.data.seats).toHaveLength(2);
      expect(createRes.body.data.seats[0].seatNumber).toBe('A1');
      expect(createRes.body.data.seats[0].section).toBe('vip');

      const dupRes = await request(app)
        .post(`/api/events/${event._id}/seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seatNumbers: ['A2'] });
      expect(dupRes.status).toBe(409);
    });

    it('rejects non-admin users with 403', async () => {
      const event = seedEvent();

      const res = await request(app)
        .post(`/api/events/${event._id}/seats`)
        .set('Authorization', `Bearer ${userOneToken}`)
        .send({ seatNumbers: ['A1'] });

      expect(res.status).toBe(403);
    });
  });

  describe('GET /api/events/:id/seats', () => {
    it('lists available seats and reclaims expired temporary reservations', async () => {
      const event = seedEvent();
      seedSeat({ event: String(event._id), seatNumber: 'B1' });
      seedSeat({
        event: String(event._id),
        seatNumber: 'A1',
        status: SeatStatus.RESERVED,
        reservedBy: userTwoId,
        reservedUntil: new Date(Date.now() - 60_000),
      });
      seedSeat({
        event: String(event._id),
        seatNumber: 'A2',
        status: SeatStatus.RESERVED,
        reservedBy: userTwoId,
        reservedUntil: new Date(Date.now() + 300_000),
      });
      seedSeat({
        event: String(event._id),
        seatNumber: 'A3',
        status: SeatStatus.BOOKED,
      });

      const res = await request(app)
        .get(`/api/events/${event._id}/seats`)
        .set('Authorization', `Bearer ${userOneToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.seats.map((s: { seatNumber: string }) => s.seatNumber)).toEqual([
        'A1',
        'B1',
      ]);
    });
  });

  describe('POST /api/events/:id/seats/reserve, confirm & release', () => {
    it('reserves seats temporarily, confirms them, and blocks duplicate concurrent reservations', async () => {
      const event = seedEvent();
      seedSeat({ event: String(event._id), seatNumber: 'C1' });
      seedSeat({ event: String(event._id), seatNumber: 'C2' });

      const [resA, resB] = await Promise.all([
        request(app)
          .post(`/api/events/${event._id}/seats/reserve`)
          .set('Authorization', `Bearer ${userOneToken}`)
          .send({ seatNumbers: ['C1', 'C2'] }),
        request(app)
          .post(`/api/events/${event._id}/seats/reserve`)
          .set('Authorization', `Bearer ${userTwoToken}`)
          .send({ seatNumbers: ['C1', 'C2'] }),
      ]);

      expect([resA.status, resB.status].sort()).toEqual([200, 409]);

      const winnerToken = resA.status === 200 ? userOneToken : userTwoToken;
      const loserToken = resA.status === 200 ? userTwoToken : userOneToken;

      const loserConfirm = await request(app)
        .post(`/api/events/${event._id}/seats/confirm`)
        .set('Authorization', `Bearer ${loserToken}`)
        .send({ seatNumbers: ['C1'] });
      expect(loserConfirm.status).toBe(409);

      const winnerConfirm = await request(app)
        .post(`/api/events/${event._id}/seats/confirm`)
        .set('Authorization', `Bearer ${winnerToken}`)
        .send({ seatNumbers: ['C1', 'C2'] });
      expect(winnerConfirm.status).toBe(200);
      expect(winnerConfirm.body.data.seats[0].status).toBe(SeatStatus.BOOKED);
    });

    it('rolls back partial reservation if one of the selected seats is unavailable', async () => {
      const event = seedEvent();
      const seatD1 = seedSeat({ event: String(event._id), seatNumber: 'D1' });
      seedSeat({
        event: String(event._id),
        seatNumber: 'D2',
        status: SeatStatus.BOOKED,
      });

      const res = await request(app)
        .post(`/api/events/${event._id}/seats/reserve`)
        .set('Authorization', `Bearer ${userOneToken}`)
        .send({ seatNumbers: ['D1', 'D2'] });

      expect(res.status).toBe(409);
      expect(seatD1.status).toBe(SeatStatus.AVAILABLE);
      expect(seatD1.reservedBy).toBeNull();
    });

    it('allows a user to release their own reserved seats', async () => {
      const event = seedEvent();
      const seatE1 = seedSeat({
        event: String(event._id),
        seatNumber: 'E1',
        status: SeatStatus.RESERVED,
        reservedBy: userOneId,
        reservedUntil: new Date(Date.now() + 300_000),
      });

      const res = await request(app)
        .post(`/api/events/${event._id}/seats/release`)
        .set('Authorization', `Bearer ${userOneToken}`)
        .send({ seatNumbers: ['E1'] });

      expect(res.status).toBe(200);
      expect(seatE1.status).toBe(SeatStatus.AVAILABLE);
      expect(seatE1.reservedBy).toBeNull();
    });
  });
});
