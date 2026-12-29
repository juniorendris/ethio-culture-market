const PgBoss = require('pg-boss');
const { loadConfig } = require('./config/env');
const { createLogger } = require('./utils/logger');
const db = require('./database/connection');

const WORKER_QUEUES = [
  'reservation-expiry',
  'payment-reconciliation',
  'payout-eligibility',
  'notification-delivery',
];

function createPgBossInstance(dbConfig) {
  return new PgBoss({
    host: dbConfig.host,
    port: dbConfig.port,
    database: dbConfig.database,
    user: dbConfig.user,
    password: dbConfig.password,
    max: dbConfig.max,
  });
}

async function registerWorkerHandlers(boss, logger) {
  for (const queueName of WORKER_QUEUES) {
    await boss.createQueue(queueName);
    await boss.work(queueName, async (jobs) => {
      const list = Array.isArray(jobs) ? jobs : [jobs];
      logger.debug('Worker received job batch (stub handler)', {
        queue: queueName,
        count: list.length,
      });
    });
  }
}

function createWorkerShutdownHandler({ boss, closeDb = db.closePool, timeoutMs = 10000, logger }) {
  let shutdownPromise = null;

  return function shutdown(signal) {
    if (shutdownPromise) {
      return shutdownPromise;
    }
    if (logger) logger.info('Graceful worker shutdown initiated', { signal, timeoutMs });

    shutdownPromise = (async () => {
      let exitCode = 0;
      if (boss) {
        try {
          await boss.stop({ graceful: true, timeout: timeoutMs });
          if (logger) logger.info('pg-boss stopped gracefully');
        } catch (err) {
          exitCode = 1;
          if (logger) logger.error('Error stopping pg-boss', { errorMessage: err.message });
        }
      }

      try {
        await closeDb();
        if (logger) logger.info('Worker database pool closed');
      } catch (err) {
        exitCode = 1;
        if (logger) logger.error('Error closing worker database pool', { errorMessage: err.message });
      }
      return exitCode;
    })();

    return shutdownPromise;
  };
}

async function startWorker({ bossFactory = createPgBossInstance } = {}) {
  let config;
  try {
    config = loadConfig();
  } catch (err) {
    console.error(JSON.stringify({ timestamp: new Date().toISOString(), level: 'error', message: err.message }));
    process.exit(1);
  }

  const logger = createLogger(config.logLevel);

  try {
    db.initPool(config.db);
    await db.checkConnection();
  } catch (err) {
    logger.error('Worker startup database check failed', { errorMessage: err.message });
    await db.closePool().catch(() => {});
    process.exit(1);
  }

  const boss = bossFactory(config.db);
  boss.on('error', (err) => {
    logger.error('pg-boss runtime error', { errorMessage: err.message });
  });

  try {
    await boss.start();
    await registerWorkerHandlers(boss, logger);
  } catch (err) {
    logger.error('Worker failed to start pg-boss', { errorMessage: err.message });
    await boss.stop({ graceful: false }).catch(() => {});
    await db.closePool().catch(() => {});
    process.exit(1);
  }

  const shutdown = createWorkerShutdownHandler({
    boss,
    timeoutMs: config.workerShutdownTimeoutMs,
    logger,
  });

  for (const sig of ['SIGTERM', 'SIGINT']) {
    process.on(sig, async () => {
      const exitCode = await shutdown(sig);
      process.exit(exitCode);
    });
  }

  logger.info('Background worker started', { queues: WORKER_QUEUES, env: config.nodeEnv });
  return boss;
}

if (require.main === module) {
  startWorker();
}

module.exports = {
  WORKER_QUEUES,
  createPgBossInstance,
  registerWorkerHandlers,
  createWorkerShutdownHandler,
  startWorker,
};
