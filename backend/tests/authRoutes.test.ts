import mongoose from 'mongoose';
import request from 'supertest';
import app from '../src/app';
import { User, UserDocument, UserRole } from '../src/models/User';
import { generateToken, verifyToken } from '../src/utils/jwt';
import { hashPassword } from '../src/utils/password';

const asQuery = <T>(value: T) => {
  const promise = Promise.resolve(value);
  return Object.assign(promise, {
    select: jest.fn().mockReturnValue(promise),
  });
};

describe('Auth Routes Integration and API Tests (/api/auth)', () => {
  const originalJwtSecret = process.env.JWT_SECRET;
  const originalNodeEnv = process.env.NODE_ENV;
  let userStore: Map<string, UserDocument>;

  const createInMemoryUser = async (data: {
    name: string;
    email: string;
    password: string;
    role?: UserRole;
  }): Promise<UserDocument> => {
    const hashedPassword = await hashPassword(data.password);
    const userDoc = new User({
      _id: new mongoose.Types.ObjectId(),
      name: data.name,
      email: data.email,
      password: hashedPassword,
      role: data.role ?? UserRole.USER,
    });

    userDoc.save = jest.fn().mockImplementation(async () => userDoc);
    userStore.set(String(userDoc._id), userDoc);
    return userDoc;
  };

  beforeEach(() => {
    process.env.JWT_SECRET = 'integration_test_jwt_secret_12345';
    process.env.NODE_ENV = 'test';
    userStore = new Map();

    jest.spyOn(User, 'findOne').mockImplementation(((
      filter: { email?: string }
    ) => {
      const email = filter?.email?.toLowerCase();
      const found = Array.from(userStore.values()).find(
        (u) => u.email === email
      );
      return asQuery(found ?? null);
    }) as never);

    jest.spyOn(User, 'create').mockImplementation((async (data: {
      name: string;
      email: string;
      password: string;
      role?: UserRole;
    }) => createInMemoryUser(data)) as never);

    jest.spyOn(User, 'findById').mockImplementation(((id: string) => {
      const found = userStore.get(String(id)) ?? null;
      return asQuery(found);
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

  describe('POST /api/auth/register', () => {
    it('registers a new user, hashes password, returns 201 and a valid JWT', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: '  Palak Sheth  ',
        email: '  PALAK@Example.com  ',
        password: 'StrongPassword123!',
      });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user).toMatchObject({
        name: 'Palak Sheth',
        email: 'palak@example.com',
        role: UserRole.USER,
      });
      expect(res.body.data.user.password).toBeUndefined();
      expect(typeof res.body.data.token).toBe('string');

      const decoded = verifyToken(res.body.data.token);
      expect(decoded.userId).toBe(res.body.data.user.id);
      expect(decoded.role).toBe(UserRole.USER);

      const stored = userStore.get(res.body.data.user.id);
      expect(stored?.password).not.toBe('StrongPassword123!');
    });

    it('prevents privilege escalation when role is injected into registration payload', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: 'Attacker',
        email: 'attacker@example.com',
        password: 'Password123!',
        role: 'admin',
      });

      expect(res.status).toBe(201);
      expect(res.body.data.user.role).toBe(UserRole.USER);
    });

    it('returns 409 when registering with an already registered email', async () => {
      await createInMemoryUser({
        name: 'Existing User',
        email: 'palak@example.com',
        password: 'Password123!',
      });

      const res = await request(app).post('/api/auth/register').send({
        name: 'Another User',
        email: 'PALAK@example.com',
        password: 'Password123!',
      });

      expect(res.status).toBe(409);
      expect(res.body.success).toBe(false);
    });

    it('returns 400 validation error for invalid registration inputs', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: 'P',
        email: 'not-an-email',
        password: '123',
      });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toBe('Validation failed');
    });
  });

  describe('POST /api/auth/login', () => {
    beforeEach(async () => {
      await createInMemoryUser({
        name: 'Palak Sheth',
        email: 'palak@example.com',
        password: 'Password123!',
      });
    });

    it('logs in an existing user with valid credentials and returns JWT', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: '  PALAK@Example.com ',
        password: 'Password123!',
      });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user.email).toBe('palak@example.com');
      expect(res.body.data.user.password).toBeUndefined();
      expect(typeof res.body.data.token).toBe('string');
    });

    it('returns 401 for wrong password or unknown email', async () => {
      const wrongPassRes = await request(app).post('/api/auth/login').send({
        email: 'palak@example.com',
        password: 'WrongPassword!',
      });
      expect(wrongPassRes.status).toBe(401);

      const unknownEmailRes = await request(app).post('/api/auth/login').send({
        email: 'missing@example.com',
        password: 'Password123!',
      });
      expect(unknownEmailRes.status).toBe(401);
      expect(wrongPassRes.body.message).toBe(unknownEmailRes.body.message);
    });

    it('returns 400 when login body fails validation', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: 'bad-email',
        password: '',
      });

      expect(res.status).toBe(400);
    });
  });

  describe('GET /api/auth/profile', () => {
    it('returns authenticated user profile without password', async () => {
      const user = await createInMemoryUser({
        name: 'Palak Sheth',
        email: 'palak@example.com',
        password: 'Password123!',
      });
      const token = generateToken({
        userId: String(user._id),
        role: user.role,
      });

      const res = await request(app)
        .get('/api/auth/profile')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user).toMatchObject({
        id: String(user._id),
        name: 'Palak Sheth',
        email: 'palak@example.com',
        role: UserRole.USER,
      });
      expect(res.body.data.user.password).toBeUndefined();
    });

    it('returns 401 when request has no token or an invalid token', async () => {
      const noTokenRes = await request(app).get('/api/auth/profile');
      expect(noTokenRes.status).toBe(401);

      const badTokenRes = await request(app)
        .get('/api/auth/profile')
        .set('Authorization', 'Bearer invalid-token');
      expect(badTokenRes.status).toBe(401);
    });

    it('returns 404 when authenticated user record no longer exists', async () => {
      const token = generateToken({
        userId: new mongoose.Types.ObjectId().toHexString(),
        role: UserRole.USER,
      });

      const res = await request(app)
        .get('/api/auth/profile')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(404);
    });
  });

  describe('PATCH /api/auth/profile', () => {
    it('updates authenticated user name and email cleanly', async () => {
      const user = await createInMemoryUser({
        name: 'Old Name',
        email: 'old@example.com',
        password: 'Password123!',
      });
      const token = generateToken({
        userId: String(user._id),
        role: user.role,
      });

      const res = await request(app)
        .patch('/api/auth/profile')
        .set('Authorization', `Bearer ${token}`)
        .send({
          name: '  New Name  ',
          email: '  NEW@Example.com  ',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user).toMatchObject({
        name: 'New Name',
        email: 'new@example.com',
        role: UserRole.USER,
      });
    });

    it('returns 409 when updating email to one already taken by another user', async () => {
      const user = await createInMemoryUser({
        name: 'User One',
        email: 'one@example.com',
        password: 'Password123!',
      });
      await createInMemoryUser({
        name: 'User Two',
        email: 'two@example.com',
        password: 'Password123!',
      });

      const token = generateToken({
        userId: String(user._id),
        role: user.role,
      });

      const res = await request(app)
        .patch('/api/auth/profile')
        .set('Authorization', `Bearer ${token}`)
        .send({ email: 'two@example.com' });

      expect(res.status).toBe(409);
    });

    it('returns 400 when no update fields are provided', async () => {
      const user = await createInMemoryUser({
        name: 'User One',
        email: 'one@example.com',
        password: 'Password123!',
      });
      const token = generateToken({
        userId: String(user._id),
        role: user.role,
      });

      const res = await request(app)
        .patch('/api/auth/profile')
        .set('Authorization', `Bearer ${token}`)
        .send({});

      expect(res.status).toBe(400);
    });

    it('returns 401 when unauthenticated', async () => {
      const res = await request(app)
        .patch('/api/auth/profile')
        .send({ name: 'Hacker' });

      expect(res.status).toBe(401);
    });
  });
});
