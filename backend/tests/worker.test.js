const {
  WORKER_QUEUES,
  registerWorkerHandlers,
  createWorkerShutdownHandler,
  startWorker,
} = require('../src/worker');
const { createLogger } = require('../src/utils/logger');
const db = require('../src/database/connection');

describe('Background Worker Foundation (T-01)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    db.setPoolForTests(null);
  });

  it('registers all four required queues on pg-boss and invokes job handlers', async () => {
    const handlers = {};
    const boss = {
      createQueue: vi.fn().mockResolvedValue(undefined),
      work: vi.fn(async (name, fn) => {
        handlers[name] = fn;
      }),
    };
    const logger = createLogger('error');

    await registerWorkerHandlers(boss, logger);

    expect(WORKER_QUEUES).toEqual([
      'reservation-expiry',
      'payment-reconciliation',
      'payout-eligibility',
      'notification-delivery',
    ]);
    expect(boss.createQueue).toHaveBeenCalledTimes(4);
    expect(boss.work).toHaveBeenCalledTimes(4);

    await handlers['reservation-expiry']([{ id: 'job-1' }]);
    await handlers['notification-delivery']({ id: 'job-2' });
  });

  it('handles graceful worker shutdown idempotently and reports errors cleanly', async () => {
    const boss = { stop: vi.fn().mockResolvedValue(undefined) };
    const closeDb = vi.fn().mockResolvedValue(undefined);
    const shutdown = createWorkerShutdownHandler({
      boss,
      closeDb,
      timeoutMs: 5000,
      logger: createLogger('error'),
    });

    const [code1, code2] = await Promise.all([shutdown('SIGTERM'), shutdown('SIGINT')]);
    expect(code1).toBe(0);
    expect(code2).toBe(0);
    expect(boss.stop).toHaveBeenCalledWith({ graceful: true, timeout: 5000 });
    expect(boss.stop).toHaveBeenCalledTimes(1);
    expect(closeDb).toHaveBeenCalledTimes(1);

    const failingShutdown = createWorkerShutdownHandler({
      boss: { stop: vi.fn().mockRejectedValue(new Error('stop failed')) },
      closeDb: vi.fn().mockRejectedValue(new Error('db close failed')),
      logger: createLogger('error'),
    });
    expect(await failingShutdown('SIGTERM')).toBe(1);
  });

  it('starts worker successfully with valid config, DB, and pg-boss', async () => {
    const prevEnv = { ...process.env };
    Object.assign(process.env, {
      NODE_ENV: 'test',
      DB_HOST: 'localhost',
      DB_NAME: 'ethio_test',
      DB_USER: 'postgres',
      DB_PASSWORD: 'secret_password',
      LOG_LEVEL: 'error',
    });

    db.setPoolForTests({
      query: vi.fn().mockResolvedValue({ rows: [{ '?column?': 1 }] }),
      end: vi.fn().mockResolvedValue(undefined),
    });

    const mockBoss = {
      on: vi.fn(),
      start: vi.fn().mockResolvedValue(undefined),
      createQueue: vi.fn().mockResolvedValue(undefined),
      work: vi.fn().mockResolvedValue(undefined),
      stop: vi.fn().mockResolvedValue(undefined),
    };

    try {
      const boss = await startWorker({ bossFactory: () => mockBoss });
      expect(boss).toBe(mockBoss);
      expect(mockBoss.start).toHaveBeenCalledTimes(1);
      expect(mockBoss.createQueue).toHaveBeenCalledTimes(4);
    } finally {
      process.env = prevEnv;
    }
  });

  it('exits non-zero when worker DB check or pg-boss startup fails', async () => {
    const prevEnv = { ...process.env };
    Object.assign(process.env, {
      NODE_ENV: 'test',
      DB_HOST: 'localhost',
      DB_NAME: 'ethio_test',
      DB_USER: 'postgres',
      DB_PASSWORD: 'secret_password',
      LOG_LEVEL: 'error',
    });

    const exitSpy = vi.spyOn(process, 'exit').mockImplementation((code) => {
      throw new Error(`EXIT:${code}`);
    });
    vi.spyOn(console, 'error').mockImplementation(() => {});

    db.setPoolForTests({
      query: vi.fn().mockRejectedValue(new Error('DB down')),
      end: vi.fn().mockResolvedValue(undefined),
    });

    try {
      await expect(startWorker()).rejects.toThrow('EXIT:1');
      expect(exitSpy).toHaveBeenCalledWith(1);

      db.setPoolForTests({
        query: vi.fn().mockResolvedValue({ rows: [{ '?column?': 1 }] }),
        end: vi.fn().mockResolvedValue(undefined),
      });

      const failingBoss = {
        on: vi.fn(),
        start: vi.fn().mockRejectedValue(new Error('pg-boss init failed')),
        stop: vi.fn().mockResolvedValue(undefined),
      };
      await expect(startWorker({ bossFactory: () => failingBoss })).rejects.toThrow('EXIT:1');
      expect(failingBoss.stop).toHaveBeenCalledWith({ graceful: false });
    } finally {
      process.env = prevEnv;
    }
  });
});
