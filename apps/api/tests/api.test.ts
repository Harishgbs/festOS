import type { PrismaClient } from '@prisma/client';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { loadLocalEnvFile, resetEnvCache } from '../src/config/env.js';
import { hashPassword, signAuthToken, verifyAuthToken, verifyPassword } from '../src/lib/auth.js';

loadLocalEnvFile();

describe('auth crypto and token helpers', () => {
  beforeAll(() => {
    process.env.DATABASE_URL =
      process.env.DATABASE_URL ?? 'postgresql://postgres:postgres@localhost:5432/festos';
    process.env.JWT_SECRET = process.env.JWT_SECRET ?? 'test-secret-key-at-least-32-characters';
    process.env.CORS_ORIGIN = 'http://localhost:5173';
    resetEnvCache();
  });

  it('hashes and verifies passwords with bcrypt', async () => {
    const hash = await hashPassword('super-secret-pass');
    expect(hash).not.toBe('super-secret-pass');
    expect(await verifyPassword('super-secret-pass', hash)).toBe(true);
    expect(await verifyPassword('wrong-pass', hash)).toBe(false);
  });

  it('signs and verifies JWT payloads', () => {
    const token = signAuthToken({ sub: 'user-123', email: 'builder@festos.dev' });
    const payload = verifyAuthToken(token);
    expect(payload).toEqual({ sub: 'user-123', email: 'builder@festos.dev' });
  });
});

describe('HTTP middleware and validation guards', () => {
  const stubPrisma = {
    $queryRaw: async () => [{ '?column?': 1 }],
  } as unknown as PrismaClient;

  let app: ReturnType<typeof createApp>;

  beforeAll(() => {
    process.env.DATABASE_URL =
      process.env.DATABASE_URL ?? 'postgresql://postgres:postgres@localhost:5432/festos';
    process.env.JWT_SECRET = process.env.JWT_SECRET ?? 'test-secret-key-at-least-32-characters';
    process.env.CORS_ORIGIN = 'http://localhost:5173';
    resetEnvCache();
    app = createApp({ prisma: stubPrisma });
  });

  it('GET /api/health confirms database connectivity', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.db).toBe('connected');
  });

  it('rejects unauthenticated access to organizer and ticket endpoints', async () => {
    const [ticketsRes, orgRes] = await Promise.all([
      request(app).get('/api/registrations/me'),
      request(app).get('/api/organizer/events'),
    ]);

    expect(ticketsRes.status).toBe(401);
    expect(ticketsRes.body.error.code).toBe('UNAUTHORIZED');
    expect(orgRes.status).toBe(401);
    expect(orgRes.body.error.code).toBe('UNAUTHORIZED');
  });

  it('rejects malformed registration input with structured validation error', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'A',
      email: 'not-an-email',
      password: 'short',
    });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects invalid event creation payload when authenticated', async () => {
    const token = signAuthToken({ sub: 'org-1', email: 'org@festos.dev' });
    const res = await request(app)
      .post('/api/organizer/events')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Online Only Hack',
        summary: 'A great online hackathon.',
        description: 'Detailed description of the online hackathon.',
        eventType: 'HACKATHON',
        format: 'ONLINE',
        startsAt: '2026-12-20T09:00:00Z',
        endsAt: '2026-12-21T09:00:00Z',
      });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('returns 404 JSON for unknown API paths', async () => {
    const res = await request(app).get('/api/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('normalizes CORS origins and omits CORS headers for disallowed origins', async () => {
    const allowed = await request(app)
      .get('/api/health')
      .set('Origin', 'http://localhost:5173');
    expect(allowed.headers['access-control-allow-origin']).toBe('http://localhost:5173');

    const denied = await request(app)
      .get('/api/health')
      .set('Origin', 'https://evil.example.com');
    expect(denied.status).toBe(200);
    expect(denied.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('GET /api/health returns 503 when database check fails', async () => {
    const failingPrisma = {
      $queryRaw: async () => {
        throw new Error('DB down');
      },
    } as unknown as PrismaClient;
    const failingApp = createApp({ prisma: failingPrisma });

    const res = await request(failingApp).get('/api/health');
    expect(res.status).toBe(503);
    expect(res.body.status).toBe('error');
    expect(res.body.db).toBe('disconnected');
  });
});

const testDbUrl = process.env.TEST_DATABASE_URL;

describe.skipIf(!testDbUrl)('PostgreSQL end-to-end event workflow', () => {
  let prisma: PrismaClient;
  let app: ReturnType<typeof createApp>;

  beforeAll(async () => {
    process.env.DATABASE_URL = testDbUrl;
    process.env.JWT_SECRET = 'integration-test-secret-at-least-32-chars';
    resetEnvCache();

    const { PrismaClient: Client } = await import('@prisma/client');
    prisma = new Client({ datasources: { db: { url: testDbUrl } } });
    await prisma.$connect();
    app = createApp({ prisma });
  });

  beforeEach(async () => {
    await prisma.checkIn.deleteMany();
    await prisma.registration.deleteMany();
    await prisma.eventSession.deleteMany();
    await prisma.event.deleteMany();
    await prisma.user.deleteMany();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('runs complete organizer -> discovery -> capacity -> cancel -> check-in flow', async () => {
    const orgRes = await request(app).post('/api/auth/register').send({
      name: 'Organizer One',
      email: 'org@campus.edu',
      password: 'password123',
      organizationName: 'Tech Club',
    });
    expect(orgRes.status).toBe(201);
    const orgToken = orgRes.body.token as string;

    const p1Res = await request(app).post('/api/auth/register').send({
      name: 'Student A',
      email: 'a@campus.edu',
      password: 'password123',
    });
    const p2Res = await request(app).post('/api/auth/register').send({
      name: 'Student B',
      email: 'b@campus.edu',
      password: 'password123',
    });
    const p1Token = p1Res.body.token as string;
    const p2Token = p2Res.body.token as string;

    const futureStart = new Date(Date.now() + 86_400_000).toISOString();
    const futureEnd = new Date(Date.now() + 2 * 86_400_000).toISOString();

    const createRes = await request(app)
      .post('/api/organizer/events')
      .set('Authorization', `Bearer ${orgToken}`)
      .send({
        title: 'Campus Fest 2026',
        summary: 'Annual inter-college cultural and tech festival.',
        description: 'Competitions, workshops, and live hackathon finals.',
        eventType: 'COLLEGE_FEST',
        format: 'IN_PERSON',
        status: 'DRAFT',
        venueName: 'Main Quad',
        city: 'Chennai',
        startsAt: futureStart,
        endsAt: futureEnd,
        capacity: 1,
      });
    expect(createRes.status).toBe(201);
    const eventId = createRes.body.event.id as string;
    const slug = createRes.body.event.slug as string;

    // Draft should not appear in public discovery
    const draftList = await request(app).get('/api/events');
    expect(draftList.body.events).toHaveLength(0);

    // Publish event
    const pubRes = await request(app)
      .patch(`/api/organizer/events/${eventId}`)
      .set('Authorization', `Bearer ${orgToken}`)
      .send({ status: 'PUBLISHED' });
    expect(pubRes.status).toBe(200);
    expect(pubRes.body.event.status).toBe('PUBLISHED');

    // Public discovery finds it
    const pubList = await request(app).get('/api/events?eventType=COLLEGE_FEST');
    expect(pubList.body.events).toHaveLength(1);

    // Student A registers (fills capacity = 1)
    const regARes = await request(app)
      .post(`/api/events/${slug}/register`)
      .set('Authorization', `Bearer ${p1Token}`)
      .send({ attendeeNote: '=HYPERLINK("bad")' });
    expect(regARes.status).toBe(201);
    const regAId = regARes.body.registration.id as string;
    const codeA = regARes.body.registration.ticketCode as string;

    // Student B gets EVENT_FULL
    const regBFull = await request(app)
      .post(`/api/events/${slug}/register`)
      .set('Authorization', `Bearer ${p2Token}`)
      .send({});
    expect(regBFull.status).toBe(409);
    expect(regBFull.body.error.code).toBe('EVENT_FULL');

    // Student A cancels, freeing capacity for Student B
    const cancelRes = await request(app)
      .post(`/api/registrations/${regAId}/cancel`)
      .set('Authorization', `Bearer ${p1Token}`);
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.registration.status).toBe('CANCELLED');

    const regBRes = await request(app)
      .post(`/api/events/${slug}/register`)
      .set('Authorization', `Bearer ${p2Token}`)
      .send({});
    expect(regBRes.status).toBe(201);
    const codeB = regBRes.body.registration.ticketCode as string;

    // Cancelled ticket cannot check in
    const cancelledCheckIn = await request(app)
      .post(`/api/organizer/events/${eventId}/check-in`)
      .set('Authorization', `Bearer ${orgToken}`)
      .send({ ticketCode: codeA, method: 'MANUAL_CODE' });
    expect(cancelledCheckIn.status).toBe(409);
    expect(cancelledCheckIn.body.error.code).toBe('TICKET_CANCELLED');

    // Valid ticket checks in once, then rejects duplicate
    const okCheckIn = await request(app)
      .post(`/api/organizer/events/${eventId}/check-in`)
      .set('Authorization', `Bearer ${orgToken}`)
      .send({ ticketCode: codeB, method: 'QR_SCAN' });
    expect(okCheckIn.status).toBe(200);
    expect(okCheckIn.body.attendee.status).toBe('ATTENDED');

    const dupCheckIn = await request(app)
      .post(`/api/organizer/events/${eventId}/check-in`)
      .set('Authorization', `Bearer ${orgToken}`)
      .send({ ticketCode: codeB, method: 'QR_SCAN' });
    expect(dupCheckIn.status).toBe(409);
    expect(dupCheckIn.body.error.code).toBe('ALREADY_CHECKED_IN');

    // CSV export escapes formula-like cells
    const csvRes = await request(app)
      .get(`/api/organizer/events/${eventId}/attendees/export`)
      .set('Authorization', `Bearer ${orgToken}`);
    expect(csvRes.status).toBe(200);
    expect(csvRes.text).toContain("'=HYPERLINK");
  });
});
