const express = require('express');
const { createSecurityMiddleware } = require('./middleware/security');
const { notFoundHandler, createErrorHandler } = require('./middleware/errorHandler');
const { createHealthRouter } = require('./routes/health.routes');

function createApp({ config, logger, isShuttingDown = () => false }) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', config.trustProxy);

  const security = createSecurityMiddleware(config);

  app.use(security.helmetMiddleware);

  // Health endpoints before HTTPS redirect, CORS rejection, and rate limiting so infra probes succeed reliably
  app.use('/health', createHealthRouter({ isShuttingDown, logger }));

  app.use(security.httpsMiddleware);
  app.use(security.corsMiddleware);
  app.use(express.json({ limit: config.requestBodyLimit }));
  app.use(express.urlencoded({ extended: false, limit: config.requestBodyLimit }));
  app.use(security.hppMiddleware);
  app.use('/api', security.generalLimiter);

  // Expose reusable auth rate limiters for T-10 / T-14 feature routes
  app.locals.rateLimiters = {
    userAuthLimiter: security.userAuthLimiter,
    adminAuthLimiter: security.adminAuthLimiter,
    superAdminAuthLimiter: security.superAdminAuthLimiter,
  };

  app.use(notFoundHandler);
  app.use(createErrorHandler(logger));

  return app;
}

module.exports = {
  createApp,
};
