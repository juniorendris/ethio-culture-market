const SENSITIVE_KEYS = new Set([
  'password',
  'newpassword',
  'confirmpassword',
  'temporarypassword',
  'password_hash',
  'passwordhash',
  'secret',
  'token',
  'accesstoken',
  'refreshtoken',
  'resettoken',
  'otp',
  'code',
  'authorization',
  'cookie',
  'db_password',
  'jwt_secret',
]);

const LEVEL_PRIORITY = { error: 0, warn: 1, info: 2, debug: 3 };

function redactSensitive(value, depth = 0) {
  if (value === null || value === undefined || depth > 5) return value;
  if (Array.isArray(value)) {
    return value.map((item) => redactSensitive(item, depth + 1));
  }
  if (typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      if (SENSITIVE_KEYS.has(k.toLowerCase())) {
        out[k] = '[REDACTED]';
      } else {
        out[k] = redactSensitive(v, depth + 1);
      }
    }
    return out;
  }
  return value;
}

function createLogger(level = 'info') {
  const threshold = LEVEL_PRIORITY[level] ?? LEVEL_PRIORITY.info;

  function write(msgLevel, message, meta) {
    if ((LEVEL_PRIORITY[msgLevel] ?? 2) > threshold) return;
    const entry = {
      timestamp: new Date().toISOString(),
      level: msgLevel,
      message,
      ...(meta ? { meta: redactSensitive(meta) } : {}),
    };
    const line = JSON.stringify(entry);
    if (msgLevel === 'error') {
      console.error(line);
    } else if (msgLevel === 'warn') {
      console.warn(line);
    } else {
      console.log(line);
    }
  }

  return {
    error: (message, meta) => write('error', message, meta),
    warn: (message, meta) => write('warn', message, meta),
    info: (message, meta) => write('info', message, meta),
    debug: (message, meta) => write('debug', message, meta),
  };
}

module.exports = {
  createLogger,
  redactSensitive,
};
