import mongoose from 'mongoose';
import request from 'supertest';
import app from '../src/app';
import { Event, EventDocument } from '../src/models/Event';
import { UserRole } from '../src/models/User';
import { generateToken } from '../src/utils/jwt';

const makeFindCursor = (items: EventDocument[]) => {
  let sorted = [...items];
  return {
    sort: jest.fn((sortOrder: { dateTime?: number }) => {
      if (sortOrder?.dateTime === 1) {
        sorted = sorted.sort(
          (a, b) => a.dateTime.getTime() - b.dateTime.getTime()
        );
      }
      return Promise.resolve(sorted);
    }),
  };
};

describe('Event & Seat Management Routes (/api/events)', () => {
  const originalJwtSecret = process.env.JWT_SECRET;
  const originalNodeEnv = process.env.NODE_ENV;

  let eventStore: Map<string, EventDocument>;
  let adminToken: string;
  let userToken: string;

  const seedEvent = (overrides: Partial<{
    eventCode: string;
    name: string;
    venue: string;
    category: string;
    dateTime: Date;
    ticketPrice: number;
    seatsAvailable: number;
  }> = {}): EventDocument => {
    const doc = new Event({
      _id: new mongoose.Types.ObjectId(),
      eventCode: overrides.eventCode ?? 'EVT-001',
      name: overrides.name ?? 'Symphony Night',
      venue: overrides.venue ?? 'Grand Hall',
      category: overrides.category ?? 'concert',
      dateTime: overrides.dateTime ?? new Date('2028-05-10T18:00:00.000Z'),
      ticketPrice: overrides.ticketPrice ?? 120,
      seatsAvailable: overrides.seatsAvailable ?? 100,
    });

    doc.save = jest.fn().mockImplementation(async () => doc);
    eventStore.set(String(doc._id), doc);
    return doc;
  };

  const matchesFilter = (
    event: EventDocument,
    query: Record<string, unknown>
  ): boolean => {
    if (query.eventCode && event.eventCode !== query.eventCode) {
      return false;
    }
    if (
      query.name &&
      typeof query.name === 'object' &&
      '$regex' in query.name
    ) {
      const { $regex, $options } = query.name as {
        $regex: string;
        $options?: string;
      };
      if (!new RegExp($regex, $options).test(event.name)) {
        return false;
      }
    }
    if (
      query.venue &&
      typeof query.venue === 'object' &&
      '$regex' in query.venue
    ) {
      const { $regex, $options } = query.venue as {
        $regex: string;
        $options?: string;
      };
      if (!new RegExp($regex, $options).test(event.venue)) {
        return false;
      }
    }
    if (query.category && event.category !== query.category) {
      return false;
    }
    if (query.dateTime && typeof query.dateTime === 'object') {
      const range = query.dateTime as { $gt?: Date; $gte?: Date; $lte?: Date };
      if (range.$gt && !(event.dateTime > range.$gt)) return false;
      if (range.$gte && !(event.dateTime >= range.$gte)) return false;
      if (range.$lte && !(event.dateTime <= range.$lte)) return false;
    }
    if (query.ticketPrice && typeof query.ticketPrice === 'object') {
      const range = query.ticketPrice as { $gte?: number; $lte?: number };
      if (range.$gte !== undefined && !(event.ticketPrice >= range.$gte))
        return false;
      if (range.$lte !== undefined && !(event.ticketPrice <= range.$lte))
        return false;
    }
    return true;
  };

  beforeEach(() => {
    process.env.JWT_SECRET = 'event_routes_test_secret_12345';
    process.env.NODE_ENV = 'test';
    eventStore = new Map();

    adminToken = generateToken({
      userId: new mongoose.Types.ObjectId().toHexString(),
      role: UserRole.ADMIN,
    });
    userToken = generateToken({
      userId: new mongoose.Types.ObjectId().toHexString(),
      role: UserRole.USER,
    });

    jest.spyOn(Event, 'findOne').mockImplementation(((
      filter: Record<string, unknown>
    ) => {
      const found = Array.from(eventStore.values()).find((e) =>
        matchesFilter(e, filter)
      );
      return Promise.resolve(found ?? null);
    }) as never);

    jest.spyOn(Event, 'create').mockImplementation((async (
      data: Record<string, unknown>
    ) => seedEvent(data)) as never);

    jest.spyOn(Event, 'find').mockImplementation(((
      filter: Record<string, unknown> = {}
    ) => {
      const matched = Array.from(eventStore.values()).filter((e) =>
        matchesFilter(e, filter)
      );
      return makeFindCursor(matched);
    }) as never);

    jest.spyOn(Event, 'findById').mockImplementation(((id: string) =>
      Promise.resolve(eventStore.get(String(id)) ?? null)
    ) as never);

    jest.spyOn(Event, 'findByIdAndDelete').mockImplementation(((id: string) => {
      const existing = eventStore.get(String(id)) ?? null;
      if (existing) {
        eventStore.delete(String(id));
      }
      return Promise.resolve(existing);
    }) as never);

    jest.spyOn(Event, 'findByIdAndUpdate').mockImplementation(((
      id: string,
      update: { $inc?: { seatsAvailable?: number } }
    ) => {
      const existing = eventStore.get(String(id)) ?? null;
      if (!existing) {
        return Promise.resolve(null);
      }
      if (update.$inc?.seatsAvailable !== undefined) {
        existing.seatsAvailable += update.$inc.seatsAvailable;
      }
      return Promise.resolve(existing);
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

  describe('POST /api/events (Admin only)', () => {
    const validPayload = {
      eventCode: 'tech-conf-27',
      name: 'TypeScript Summit',
      venue: 'Convention Center',
      category: 'conference',
      dateTime: '2028-09-20T09:00:00.000Z',
      ticketPrice: 199.5,
      seatsAvailable: 300,
    };

    it('allows an admin to create a new event and normalizes eventCode', async () => {
      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(validPayload);

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.event).toMatchObject({
        eventCode: 'TECH-CONF-27',
        name: 'TypeScript Summit',
        venue: 'Convention Center',
        category: 'conference',
        ticketPrice: 199.5,
        seatsAvailable: 300,
      });
    });

    it('rejects duplicate eventCode with 409 Conflict', async () => {
      seedEvent({ eventCode: 'TECH-CONF-27' });

      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(validPayload);

      expect(res.status).toBe(409);
      expect(res.body.success).toBe(false);
    });

    it('rejects non-admin users with 403 and unauthenticated requests with 401', async () => {
      const userRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${userToken}`)
        .send(validPayload);
      expect(userRes.status).toBe(403);

      const unauthRes = await request(app).post('/api/events').send(validPayload);
      expect(unauthRes.status).toBe(401);
    });

    it('returns 400 when event payload fails validation', async () => {
      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          ...validPayload,
          ticketPrice: -10,
          seatsAvailable: 4.5,
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toBe('Validation failed');
    });
  });

  describe('GET /api/events and GET /api/events/:id', () => {
    it('returns only upcoming events sorted by dateTime for authenticated users', async () => {
      seedEvent({
        eventCode: 'PAST-1',
        name: 'Past Show',
        dateTime: new Date('2020-01-01T10:00:00.000Z'),
      });
      seedEvent({
        eventCode: 'FUT-2',
        name: 'Later Show',
        dateTime: new Date('2029-08-01T18:00:00.000Z'),
      });
      seedEvent({
        eventCode: 'FUT-1',
        name: 'Sooner Show',
        dateTime: new Date('2028-02-01T18:00:00.000Z'),
      });

      const res = await request(app)
        .get('/api/events')
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.events).toHaveLength(2);
      expect(res.body.data.events[0].eventCode).toBe('FUT-1');
      expect(res.body.data.events[1].eventCode).toBe('FUT-2');
    });

    it('rejects unauthenticated requests to GET /api/events', async () => {
      const res = await request(app).get('/api/events');
      expect(res.status).toBe(401);
    });

    it('returns event details by ID or 404 when missing', async () => {
      const event = seedEvent({ eventCode: 'EVT-99' });

      const foundRes = await request(app)
        .get(`/api/events/${event._id}`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(foundRes.status).toBe(200);
      expect(foundRes.body.data.event.eventCode).toBe('EVT-99');

      const missingId = new mongoose.Types.ObjectId().toHexString();
      const missingRes = await request(app)
        .get(`/api/events/${missingId}`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(missingRes.status).toBe(404);
    });
  });

  describe('GET /api/events/search', () => {
    beforeEach(() => {
      seedEvent({
        eventCode: 'CON-1',
        name: 'Indie Rock Festival',
        venue: 'Mumbai Dome',
        category: 'concert',
        dateTime: new Date('2028-03-15T19:00:00.000Z'),
        ticketPrice: 75,
      });
      seedEvent({
        eventCode: 'SPT-1',
        name: 'Premier Cricket Final',
        venue: 'National Stadium',
        category: 'sports',
        dateTime: new Date('2028-06-20T15:00:00.000Z'),
        ticketPrice: 150,
      });
      seedEvent({
        eventCode: 'THR-1',
        name: 'Hamlet Play',
        venue: 'Royal Theatre',
        category: 'theatre',
        dateTime: new Date('2028-09-10T20:00:00.000Z'),
        ticketPrice: 40,
      });
    });

    it('filters by name, venue, category, date range, and price range', async () => {
      const byCategory = await request(app)
        .get('/api/events/search?category=sports')
        .set('Authorization', `Bearer ${userToken}`);
      expect(byCategory.status).toBe(200);
      expect(byCategory.body.data.events).toHaveLength(1);
      expect(byCategory.body.data.events[0].eventCode).toBe('SPT-1');

      const byPriceAndName = await request(app)
        .get('/api/events/search?name=festival&minPrice=50&maxPrice=100')
        .set('Authorization', `Bearer ${userToken}`);
      expect(byPriceAndName.status).toBe(200);
      expect(byPriceAndName.body.data.events).toHaveLength(1);
      expect(byPriceAndName.body.data.events[0].eventCode).toBe('CON-1');

      const byVenueAndDate = await request(app)
        .get(
          '/api/events/search?venue=royal&startDate=2028-09-01T00:00:00.000Z&endDate=2028-09-30T23:59:59.000Z'
        )
        .set('Authorization', `Bearer ${userToken}`);
      expect(byVenueAndDate.status).toBe(200);
      expect(byVenueAndDate.body.data.events).toHaveLength(1);
      expect(byVenueAndDate.body.data.events[0].eventCode).toBe('THR-1');
    });

    it('rejects invalid date or price ranges with 400', async () => {
      const badDates = await request(app)
        .get(
          '/api/events/search?startDate=2028-10-01T00:00:00.000Z&endDate=2028-01-01T00:00:00.000Z'
        )
        .set('Authorization', `Bearer ${userToken}`);
      expect(badDates.status).toBe(400);

      const badPrices = await request(app)
        .get('/api/events/search?minPrice=200&maxPrice=50')
        .set('Authorization', `Bearer ${userToken}`);
      expect(badPrices.status).toBe(400);
    });
  });

  describe('PUT /api/events/:id and DELETE /api/events/:id (Admin only)', () => {
    it('updates event details and enforces unique eventCode', async () => {
      const first = seedEvent({ eventCode: 'CODE-A', name: 'Event A' });
      seedEvent({ eventCode: 'CODE-B', name: 'Event B' });

      const conflictRes = await request(app)
        .put(`/api/events/${first._id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ eventCode: 'CODE-B' });
      expect(conflictRes.status).toBe(409);

      const okRes = await request(app)
        .put(`/api/events/${first._id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'Event A Updated', ticketPrice: 95 });
      expect(okRes.status).toBe(200);
      expect(okRes.body.data.event.name).toBe('Event A Updated');
      expect(okRes.body.data.event.ticketPrice).toBe(95);
    });

    it('deletes an event when requested by admin and blocks standard users', async () => {
      const event = seedEvent({ eventCode: 'DEL-1' });

      const forbiddenRes = await request(app)
        .delete(`/api/events/${event._id}`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(forbiddenRes.status).toBe(403);

      const deleteRes = await request(app)
        .delete(`/api/events/${event._id}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(deleteRes.status).toBe(200);
      expect(eventStore.has(String(event._id))).toBe(false);
    });
  });

  describe('POST /api/events/:id/add-seats (Phase 4 — Admin only)', () => {
    it('adds seats to an event when requested by an admin', async () => {
      const event = seedEvent({ eventCode: 'SEAT-1', seatsAvailable: 20 });

      const res = await request(app)
        .post(`/api/events/${event._id}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 50 });

      expect(res.status).toBe(200);
      expect(res.body.data.event.seatsAvailable).toBe(70);
    });

    it('rejects non-admin users and invalid seat counts', async () => {
      const event = seedEvent({ eventCode: 'SEAT-2', seatsAvailable: 20 });

      const forbiddenRes = await request(app)
        .post(`/api/events/${event._id}/add-seats`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ seats: 10 });
      expect(forbiddenRes.status).toBe(403);

      const zeroSeatsRes = await request(app)
        .post(`/api/events/${event._id}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 0 });
      expect(zeroSeatsRes.status).toBe(400);

      const fractionalSeatsRes = await request(app)
        .post(`/api/events/${event._id}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 2.5 });
      expect(fractionalSeatsRes.status).toBe(400);
    });
  });
});
