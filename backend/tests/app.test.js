const request = require('supertest');
const express = require('express');
const { loadConfig } = require('../src/config/env');
const { createLogger } = require('../src/utils/logger');
const { createApp } = require('../src/app');
const { AppError, createErrorHandler } = require('../src/middleware/errorHandler');
const db = require('../src/database/connection');
const { createShutdownHandler, startApi } = require('../src/server');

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
  afterEach(() => {
    vi.restoreAllMocks();
    db.setPoolForTests(null);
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

    const shuttingDownApp = buildTestApp({ shuttingDown: true });
    const downRes = await request(shuttingDownApp).get('/health/ready');
    expect(downRes.status).toBe(503);
    expect(downRes.body.status).toBe('shutting_down');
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

  it('enforces general API rate limit (429) and separate account+IP auth limiters', async () => {
    const app = buildTestApp({ overrides: { RATE_LIMIT_MAX: '2' } });
    expect(app.locals.rateLimiters.userAuthLimiter).toBeDefined();
    expect(app.locals.rateLimiters.adminAuthLimiter).toBeDefined();
    expect(app.locals.rateLimiters.superAdminAuthLimiter).toBeDefined();

    await request(app).get('/api/one');
    await request(app).get('/api/two');
    const limited = await request(app).get('/api/three');
    expect(limited.status).toBe(429);
    expect(limited.body.success).toBe(false);

    // Verify auth limiters key by account + IP independently of general API limiter
    const authTestApp = express();
    authTestApp.use(express.json());
    const authApp = buildTestApp({
      overrides: { AUTH_RATE_LIMIT_MAX: '2', ADMIN_AUTH_RATE_LIMIT_MAX: '1' },
    });
    authTestApp.post('/login', authApp.locals.rateLimiters.userAuthLimiter, (_req, res) =>
      res.status(200).json({ ok: true })
    );
    authTestApp.post('/admin-login', authApp.locals.rateLimiters.adminAuthLimiter, (_req, res) =>
      res.status(200).json({ ok: true })
    );

    await request(authTestApp).post('/login').send({ email: 'user1@ethio.et' });
    await request(authTestApp).post('/login').send({ email: 'user1@ethio.et' });
    const userBlocked = await request(authTestApp).post('/login').send({ email: 'user1@ethio.et' });
    expect(userBlocked.status).toBe(429);

    const otherUserAllowed = await request(authTestApp).post('/login').send({ email: 'user2@ethio.et' });
    expect(otherUserAllowed.status).toBe(200);

    await request(authTestApp).post('/admin-login').send({ email: 'admin@ethio.et' });
    const adminBlocked = await request(authTestApp).post('/admin-login').send({ email: 'admin@ethio.et' });
    expect(adminBlocked.status).toBe(429);
  });

  it('executes idempotent graceful API shutdown closing server and DB pool once', async () => {
    const closeServer = vi.fn((cb) => cb());
    const closeIdleConnections = vi.fn();
    const closeDb = vi.fn().mockResolvedValue(undefined);
    const onStateChange = vi.fn();
    const shutdown = createShutdownHandler({
      server: { listening: true, close: closeServer, closeIdleConnections },
      closeDb,
      onStateChange,
      logger: createLogger('error'),
    });

    const [code1, code2] = await Promise.all([shutdown('SIGTERM'), shutdown('SIGINT')]);
    expect(code1).toBe(0);
    expect(code2).toBe(0);
    expect(onStateChange).toHaveBeenCalledTimes(1);
    expect(onStateChange).toHaveBeenCalledWith(true);
    expect(closeServer).toHaveBeenCalledTimes(1);
    expect(closeIdleConnections).toHaveBeenCalledTimes(1);
    expect(closeDb).toHaveBeenCalledTimes(1);
  });

  it('forces API shutdown with exit code 1 when HTTP server hangs past timeout', async () => {
    vi.useFakeTimers();
    try {
      const closeServer = vi.fn(); // never invokes callback
      const closeIdleConnections = vi.fn();
      const closeAllConnections = vi.fn();
      const closeDb = vi.fn().mockResolvedValue(undefined);
      const logger = { info: vi.fn(), error: vi.fn() };
      const shutdown = createShutdownHandler({
        server: { listening: true, close: closeServer, closeIdleConnections, closeAllConnections },
        closeDb,
        logger,
      });

      const promise = shutdown('SIGTERM');
      expect(closeIdleConnections).toHaveBeenCalledTimes(1);
      expect(closeAllConnections).not.toHaveBeenCalled();

      await vi.advanceTimersByTimeAsync(7999);
      expect(closeAllConnections).not.toHaveBeenCalled();

      await vi.advanceTimersByTimeAsync(1);
      const exitCode = await promise;
      expect(exitCode).toBe(1);
      expect(closeAllConnections).toHaveBeenCalledTimes(1);
      expect(closeDb).not.toHaveBeenCalled();
      expect(logger.error).toHaveBeenCalledWith(
        'API graceful shutdown timed out; forcing exit',
        expect.objectContaining({ signal: 'SIGTERM', timeoutMs: 8000 })
      );
    } finally {
      vi.useRealTimers();
    }
  });

  it('forces API shutdown with exit code 1 when DB pool close hangs past timeout', async () => {
    vi.useFakeTimers();
    try {
      const closeServer = vi.fn((cb) => cb());
      const closeDb = vi.fn(() => new Promise(() => {})); // never resolves
      const shutdown = createShutdownHandler({
        server: { listening: true, close: closeServer },
        closeDb,
        timeoutMs: 8000,
        logger: { info: vi.fn(), error: vi.fn() },
      });

      const promise = shutdown('SIGTERM');
      await vi.advanceTimersByTimeAsync(8000);
      expect(await promise).toBe(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it('enforces HTTPS in production and handles AppError / malformed JSON / 500 safely', async () => {
    const prodApp = buildTestApp({
      overrides: { NODE_ENV: 'production', CORS_ALLOWED_ORIGINS: 'https://ethiomarket.et' },
    });
    const httpRes = await request(prodApp).get('/api/test');
    expect(httpRes.status).toBe(403);
    expect(httpRes.body.message).toMatch(/HTTPS/);

    const testApp = express();
    testApp.use(express.json());
    testApp.get('/err', () => {
      throw new AppError('Validation failed.', 400, [{ field: 'email', message: 'Invalid' }]);
    });
    testApp.get('/crash', () => {
      throw new Error('SELECT * FROM users password_hash leak');
    });
    testApp.use(createErrorHandler(createLogger('error')));

    const badJsonRes = await request(testApp)
      .post('/err')
      .set('Content-Type', 'application/json')
      .send('{"broken":');
    expect(badJsonRes.status).toBe(400);
    expect(badJsonRes.body.message).toBe('Malformed JSON request body.');

    const appErrRes = await request(testApp).get('/err');
    expect(appErrRes.status).toBe(400);
    expect(appErrRes.body.errors).toHaveLength(1);

    const crashRes = await request(testApp).get('/crash');
    expect(crashRes.status).toBe(500);
    expect(crashRes.body.message).toBe('An unexpected error occurred.');
    expect(JSON.stringify(crashRes.body)).not.toContain('password_hash');
  });

  it('startApi exits non-zero when config or DB startup fails, and starts when healthy', async () => {
    const prevEnv = { ...process.env };
    const exitSpy = vi.spyOn(process, 'exit').mockImplementation((code) => {
      throw new Error(`EXIT:${code}`);
    });
    vi.spyOn(console, 'error').mockImplementation(() => {});

    process.env = { ...prevEnv, NODE_ENV: 'invalid_env' };
    try {
      await expect(startApi()).rejects.toThrow('EXIT:1');
      expect(exitSpy).toHaveBeenCalledWith(1);

      Object.assign(process.env, {
        NODE_ENV: 'test',
        PORT: '5099',
        DB_HOST: 'localhost',
        DB_NAME: 'ethio_test',
        DB_USER: 'postgres',
        DB_PASSWORD: 'secret_password',
        LOG_LEVEL: 'error',
      });

      db.setPoolForTests({
        query: vi.fn().mockRejectedValue(new Error('DB unreachable')),
        end: vi.fn().mockResolvedValue(undefined),
      });
      await expect(startApi()).rejects.toThrow('EXIT:1');

      db.setPoolForTests({
        query: vi.fn().mockResolvedValue({ rows: [{ '?column?': 1 }] }),
        end: vi.fn().mockResolvedValue(undefined),
      });
      const server = await startApi();
      expect(server.listening).toBe(true);
      await new Promise((resolve) => server.close(resolve));
    } finally {
      process.env = prevEnv;
    }
  });
});
