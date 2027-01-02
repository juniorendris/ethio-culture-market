const http = require('node:http');
const { loadConfig } = require('./config/env');
const { createLogger } = require('./utils/logger');
const db = require('./database/connection');
const { createApp } = require('./app');

const DEFAULT_SHUTDOWN_TIMEOUT_MS = 8000;

function createShutdownHandler({
  server,
  closeDb = db.closePool,
  timeoutMs = DEFAULT_SHUTDOWN_TIMEOUT_MS,
  logger,
  onStateChange,
}) {
  let shutdownPromise = null;

  return function shutdown(signal) {
    if (shutdownPromise) {
      return shutdownPromise;
    }
    if (onStateChange) onStateChange(true);
    if (logger) logger.info('Graceful API shutdown initiated', { signal, timeoutMs });

    shutdownPromise = new Promise((resolve) => {
      let settled = false;
      let finishing = false;

      const done = (code) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(code);
      };

      // Force-exit before Docker/orchestrator SIGKILL (typically 10s) if connections or DB pool hang.
      const timer = setTimeout(() => {
        if (logger) {
          logger.error('API graceful shutdown timed out; forcing exit', { signal, timeoutMs });
        }
        if (server && typeof server.closeAllConnections === 'function') {
          server.closeAllConnections();
        }
        done(1);
      }, timeoutMs);
      if (typeof timer.unref === 'function') {
        timer.unref();
      }

      const finish = async () => {
        if (finishing) return;
        finishing = true;
        try {
          await closeDb();
          if (logger) logger.info('API database pool closed');
          done(0);
        } catch (err) {
          if (logger) logger.error('Error closing API database pool', { errorMessage: err.message });
          done(1);
        }
      };

      if (!server || !server.listening) {
        finish();
        return;
      }

      server.close((err) => {
        if (err && logger) {
          logger.error('Error closing HTTP server', { errorMessage: err.message });
        }
        finish();
      });

      if (typeof server.closeIdleConnections === 'function') {
        server.closeIdleConnections();
      }
    });

    return shutdownPromise;
  };
}

async function startApi() {
  let config;
  try {
    config = loadConfig();
  } catch (err) {
    console.error(JSON.stringify({ timestamp: new Date().toISOString(), level: 'error', message: err.message }));
    process.exit(1);
  }

  const logger = createLogger(config.logLevel);
  let shuttingDown = false;

  try {
    db.initPool(config.db);
    await db.checkConnection();
  } catch (err) {
    logger.error('API startup dependency check failed', { errorMessage: err.message });
    await db.closePool().catch(() => {});
    process.exit(1);
  }

  const app = createApp({
    config,
    logger,
    isShuttingDown: () => shuttingDown,
  });

  const server = http.createServer(app);
  const shutdown = createShutdownHandler({
    server,
    timeoutMs: config.apiShutdownTimeoutMs,
    logger,
    onStateChange: (state) => {
      shuttingDown = state;
    },
  });

  for (const sig of ['SIGTERM', 'SIGINT']) {
    process.on(sig, async () => {
      const exitCode = await shutdown(sig);
      process.exit(exitCode);
    });
  }

  server.listen(config.port, () => {
    logger.info('API server listening', { port: config.port, env: config.nodeEnv });
  });

  return server;
}

if (require.main === module) {
  startApi();
}

module.exports = {
  createShutdownHandler,
  startApi,
};
