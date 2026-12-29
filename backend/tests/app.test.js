const request = require('supertest');
const express = require('express');
const { loadConfig } = require('../src/config/env');
const { createLogger } = require('../src/utils/logger');
const { createApp } = require('../src/app');
const { AppError, createErrorHandler } = require('../src/middleware/errorHandler');
const db = require('../src/database/connection');
const { createShutdownHandler } = require('../src/server');

function buildTestApp({ shuttingDown = false, overrides = {} } = {}) {
  const config = loadConfig(
    {
      NODE_ENV: 'test',
      PORT: '5000',
      DB_HOST: 'localhost',
      DB_PORT: '5432',
      DB_NAME: 'ethio_test',
      DB_USER: 'postgres',
      DB_PASSWORD: 'secret_password',
      CORS_ALLOWED_ORIGINS: 'https://allowed.example.et',
      RATE_LIMIT_MAX: '100',
      REQUEST_BODY_LIMIT: '1kb',
      ...overrides,
    },
    { loadDotenv: false }
  );
  const logger = createLogger('error');
  return createApp({ config, logger, isShuttingDown: () => shuttingDown });
}

describe('API Foundation, Health, Security & Shutdown (T-01)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('GET /health/live returns 200 with security headers and without querying PostgreSQL', async () => {
    const checkSpy = vi.spyOn(db, 'checkConnection');
    const app = buildTestApp();
    const res = await request(app).get('/health/live');
    expect(res.status).toBe(200);
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.body).toEqual({
      success: true,
      status: 'ok',
      message: 'API process is live.',
    });
    expect(checkSpy).not.toHaveBeenCalled();
  });

  it('GET /health/live returns 503 when shutting down', async () => {
    const app = buildTestApp({ shuttingDown: true });
    const res = await request(app).get('/health/live');
    expect(res.status).toBe(503);
    expect(res.body.success).toBe(false);
  });

  it('GET /health/ready returns 200 when DB is reachable and 503 (sanitized) when DB fails', async () => {
    db.setPoolForTests({ query: vi.fn().mockResolvedValue({ rows: [{ '?column?': 1 }] }) });
    const app = buildTestApp();
    const okRes = await request(app).get('/health/ready');
    expect(okRes.status).toBe(200);
    expect(okRes.body.status).toBe('ready');

    db.setPoolForTests({ query: vi.fn().mockRejectedValue(new Error('ECONNREFUSED secret_password')) });
    const failRes = await request(app).get('/health/ready');
    expect(failRes.status).toBe(503);
    expect(failRes.body.success).toBe(false);
    expect(JSON.stringify(failRes.body)).not.toContain('ECONNREFUSED');
    expect(JSON.stringify(failRes.body)).not.toContain('secret_password');
  });

  it('sets Helmet security headers and disables x-powered-by', async () => {
    const app = buildTestApp();
    const res = await request(app).get('/api/unknown-route');
    expect(res.status).toBe(404);
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.body).toEqual({ success: false, message: 'Route not found.' });
  });

  it('enforces explicit CORS allowlisting', async () => {
    const app = buildTestApp();
    const allowed = await request(app).get('/api/missing').set('Origin', 'https://allowed.example.et');
    expect(allowed.headers['access-control-allow-origin']).toBe('https://allowed.example.et');

    const denied = await request(app).get('/api/missing').set('Origin', 'https://evil.example.com');
    expect(denied.status).toBe(403);
    expect(denied.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('rejects oversized JSON bodies with 413', async () => {
    const app = buildTestApp();
    const oversized = { data: 'a'.repeat(5000) };
    const res = await request(app).post('/api/test').send(oversized);
    expect(res.status).toBe(413);
    expect(res.body.success).toBe(false);
  });

  it('enforces general API rate limit (429) and exposes stricter auth limiters', async () => {
    const app = buildTestApp({ overrides: { RATE_LIMIT_MAX: '2' } });
    expect(app.locals.rateLimiters.userAuthLimiter).toBeDefined();
    expect(app.locals.rateLimiters.adminAuthLimiter).toBeDefined();
    expect(app.locals.rateLimiters.superAdminAuthLimiter).toBeDefined();

    await request(app).get('/api/one');
    await request(app).get('/api/two');
    const limited = await request(app).get('/api/three');
    expect(limited.status).toBe(429);
    expect(limited.body.success).toBe(false);
  });

  it('executes idempotent graceful API shutdown closing server and DB pool once', async () => {
    const closeServer = vi.fn((cb) => cb());
    const closeDb = vi.fn().mockResolvedValue(undefined);
    const onStateChange = vi.fn();
    const shutdown = createShutdownHandler({
      server: { listening: true, close: closeServer },
      closeDb,
      onStateChange,
    });

    const [code1, code2] = await Promise.all([shutdown('SIGTERM'), shutdown('SIGINT')]);
    expect(code1).toBe(0);
    expect(code2).toBe(0);
    expect(onStateChange).toHaveBeenCalledTimes(1);
    expect(closeServer).toHaveBeenCalledTimes(1);
    expect(closeDb).toHaveBeenCalledTimes(1);
  });

  it('GET /health/ready returns 503 when shutting down', async () => {
    const app = buildTestApp({ shuttingDown: true });
    const res = await request(app).get('/health/ready');
    expect(res.status).toBe(503);
    expect(res.body.status).toBe('shutting_down');
  });

  it('enforces HTTPS in production and handles AppError / malformed JSON / 500 safely', async () => {
    const prodApp = buildTestApp({ overrides: { NODE_ENV: 'production' } });
    const insecureRes = await request(prodApp).get('/api/missing');
    expect(insecureRes.status).toBe(403);
    expect(insecureRes.body.message).toContain('HTTPS');

    const app = buildTestApp();
    const badJson = await request(app)
      .post('/api/test')
      .set('Content-Type', 'application/json')
      .send('{"broken":');
    expect(badJson.status).toBe(400);

    const mini = express();
    mini.get('/op-err', () => {
      throw new AppError('Validation failed.', 400, [{ field: 'email' }]);
    });
    mini.get('/crash', () => {
      throw new Error('SELECT * FROM users password_hash leak');
    });
    mini.use(createErrorHandler(createLogger('error')));

    const opRes = await request(mini).get('/op-err');
    expect(opRes.status).toBe(400);
    expect(opRes.body.errors).toEqual([{ field: 'email' }]);

    const crashRes = await request(mini).get('/crash');
    expect(crashRes.status).toBe(500);
    expect(crashRes.body.message).toBe('An unexpected error occurred.');
  });

  it('enforces separate auth rate limits (10 user, 5 admin, 5 super-admin)', async () => {
    const app = buildTestApp();
    const router = express.Router();
    router.post('/login', app.locals.rateLimiters.userAuthLimiter, (_req, res) => res.json({ ok: true }));
    router.post('/admin-login', app.locals.rateLimiters.adminAuthLimiter, (_req, res) => res.json({ ok: true }));
    router.post('/sa-login', app.locals.rateLimiters.superAdminAuthLimiter, (_req, res) =>
      res.json({ ok: true })
    );

    const mini = express();
    mini.use(express.json());
    mini.use(router);

    for (let i = 0; i < 5; i += 1) {
      await request(mini).post('/admin-login').send({ email: 'admin@test.et' });
    }
    const adminBlocked = await request(mini).post('/admin-login').send({ email: 'admin@test.et' });
    expect(adminBlocked.status).toBe(429);

    // Different account on same IP is NOT blocked because auth limit is keyed by account + IP
    const otherAdmin = await request(mini).post('/admin-login').send({ email: 'other@test.et' });
    expect(otherAdmin.status).toBe(200);

    // Non-string email falls back to anonymous key safely instead of [object Object]
    const objBody = await request(mini).post('/sa-login').send({ email: { $ne: '' } });
    expect(objBody.status).toBe(200);
  });
});
