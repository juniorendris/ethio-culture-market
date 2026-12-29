const helmet = require('helmet');
const cors = require('cors');
const hpp = require('hpp');
const rateLimit = require('express-rate-limit');
const { AppError } = require('./errorHandler');

function createCorsMiddleware(allowedOrigins, nodeEnv) {
  return cors({
    origin(origin, callback) {
      // Allow non-browser / same-origin requests with no Origin header
      if (!origin) {
        return callback(null, true);
      }
      if (allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new AppError('Origin not allowed by CORS.', 403));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Idempotency-Key', 'X-Requested-With'],
  });
}

function getClientIp(req) {
  // req.ip respects Express's explicit trust proxy setting; never trust raw x-forwarded-for
  return req.ip || req.socket?.remoteAddress || 'unknown';
}

function createGeneralRateLimiter(rateLimitConfig) {
  return rateLimit({
    windowMs: rateLimitConfig.windowMs,
    max: rateLimitConfig.max,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req) => {
      if (req.user && req.user.userId) {
        return `user:${req.user.userId}`;
      }
      return `ip:${getClientIp(req)}`;
    },
    handler: (_req, res) => {
      res.status(429).json({
        success: false,
        message: 'Too many requests. Please try again later.',
      });
    },
  });
}

function createAuthRateLimiter({ windowMs, max, scope }) {
  return rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req) => {
      const candidate = req.body?.emailOrPhone ?? req.body?.email ?? req.body?.phone;
      const rawIdentifier = typeof candidate === 'string' ? candidate : 'anonymous';
      const normalized = rawIdentifier.trim().toLowerCase().slice(0, 150) || 'anonymous';
      return `${scope}:${normalized}:${getClientIp(req)}`;
    },
    handler: (_req, res) => {
      res.status(429).json({
        success: false,
        message: 'Too many authentication attempts. Please try again later.',
      });
    },
  });
}

function createHttpsRedirectMiddleware(nodeEnv) {
  return (req, res, next) => {
    if (nodeEnv === 'production' && !req.secure) {
      return res.status(403).json({
        success: false,
        message: 'HTTPS is required in production.',
      });
    }
    return next();
  };
}

function createSecurityMiddleware(config) {
  return {
    helmetMiddleware: helmet(),
    corsMiddleware: createCorsMiddleware(config.corsAllowedOrigins, config.nodeEnv),
    hppMiddleware: hpp(),
    httpsMiddleware: createHttpsRedirectMiddleware(config.nodeEnv),
    generalLimiter: createGeneralRateLimiter(config.rateLimit),
    userAuthLimiter: createAuthRateLimiter({
      windowMs: config.rateLimit.authWindowMs,
      max: config.rateLimit.authMax,
      scope: 'auth-user',
    }),
    adminAuthLimiter: createAuthRateLimiter({
      windowMs: config.rateLimit.authWindowMs,
      max: config.rateLimit.adminAuthMax,
      scope: 'auth-admin',
    }),
    superAdminAuthLimiter: createAuthRateLimiter({
      windowMs: config.rateLimit.authWindowMs,
      max: config.rateLimit.superAdminAuthMax,
      scope: 'auth-super-admin',
    }),
  };
}

module.exports = {
  createSecurityMiddleware,
  createCorsMiddleware,
  createGeneralRateLimiter,
  createAuthRateLimiter,
  getClientIp,
};
