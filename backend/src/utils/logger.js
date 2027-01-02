const pino = require('pino');

const REDACT_FIELDS = [
  'password',
  'newPassword',
  'confirmPassword',
  'temporaryPassword',
  'password_hash',
  'passwordHash',
  'secret',
  'token',
  'accessToken',
  'refreshToken',
  'resetToken',
  'otp',
  'code',
  'authorization',
  'cookie',
  'db_password',
  'jwt_secret',
];

const REDACT_PATHS = REDACT_FIELDS.flatMap((field) => [field, `*.${field}`, `*.*.${field}`]);

function createLogger(level = 'info', destination, { pretty = process.env.NODE_ENV === 'development' } = {}) {
  const options = {
    level,
    timestamp: pino.stdTimeFunctions.isoTime,
    redact: {
      paths: REDACT_PATHS,
      censor: '[REDACTED]',
    },
  };

  if (pretty && !destination) {
    options.transport = {
      target: 'pino-pretty',
      options: {
        colorize: true,
        translateTime: 'SYS:standard',
        ignore: 'pid,hostname',
      },
    };
  }

  const pinoLogger = destination ? pino(options, destination) : pino(options);

  return {
    error: (message, meta) => (meta ? pinoLogger.error({ meta }, message) : pinoLogger.error(message)),
    warn: (message, meta) => (meta ? pinoLogger.warn({ meta }, message) : pinoLogger.warn(message)),
    info: (message, meta) => (meta ? pinoLogger.info({ meta }, message) : pinoLogger.info(message)),
    debug: (message, meta) => (meta ? pinoLogger.debug({ meta }, message) : pinoLogger.debug(message)),
    pino: pinoLogger,
  };
}

module.exports = {
  createLogger,
};
