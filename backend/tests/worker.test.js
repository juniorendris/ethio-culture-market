const {
  WORKER_QUEUES,
  registerWorkerHandlers,
  createWorkerShutdownHandler,
} = require('../src/worker');
const { createLogger } = require('../src/utils/logger');

describe('Background Worker Foundation (T-01)', () => {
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

  it('handles graceful worker shutdown idempotently', async () => {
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
  });
});
