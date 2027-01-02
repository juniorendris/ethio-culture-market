const dotenv = require('dotenv');

const VALID_ENVS = ['development', 'staging', 'production', 'test'];
const VALID_LOG_LEVELS = ['error', 'warn', 'info', 'debug'];

function parsePositiveInt(rawValue, name, { min = 1, max = Number.MAX_SAFE_INTEGER, defaultValue } = {}) {
  if (rawValue === undefined || rawValue === '') {
    if (defaultValue !== undefined) return defaultValue;
    throw new Error(`Missing required numeric configuration: ${name}`);
  }
  if (!/^\d+$/.test(String(rawValue).trim())) {
    throw new Error(`Configuration ${name} must be a positive integer`);
  }
  const parsed = Number.parseInt(String(rawValue).trim(), 10);
  if (!Number.isSafeInteger(parsed) || parsed < min || parsed > max) {
    throw new Error(`Configuration ${name} must be between ${min} and ${max}`);
  }
  return parsed;
}

function parseCorsOrigins(rawOrigins, nodeEnv) {
  if (!rawOrigins || String(rawOrigins).trim() === '') {
    if (nodeEnv === 'development' || nodeEnv === 'test') {
      return [];
    }
    throw new Error('CORS_ALLOWED_ORIGINS must be explicitly configured in staging and production');
  }

  const origins = String(rawOrigins)
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  if (origins.length === 0 && (nodeEnv === 'staging' || nodeEnv === 'production')) {
    throw new Error('CORS_ALLOWED_ORIGINS must contain at least one origin in staging and production');
  }

  for (const origin of origins) {
    if (origin === '*') {
      throw new Error('Wildcard (*) CORS origin is prohibited');
    }
    let url;
    try {
      url = new URL(origin);
    } catch {
      throw new Error(`Invalid CORS origin URL: ${origin}`);
    }
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
      throw new Error(`CORS origin must use http or https: ${origin}`);
    }
    if (url.pathname !== '/' || url.search || url.hash) {
      throw new Error(`CORS origin must not contain path, query, or hash: ${origin}`);
    }
  }

  return origins;
}

function parseTrustProxy(rawValue) {
  if (rawValue === undefined || rawValue === '' || rawValue === 'false') {
    return false;
  }
  if (rawValue === 'true') {
    throw new Error('Unrestricted TRUST_PROXY=true is prohibited; specify explicit proxy IPs or subnets');
  }
  if (/^\d+$/.test(String(rawValue).trim())) {
    const hops = Number.parseInt(String(rawValue).trim(), 10);
    if (hops < 1 || hops > 5) {
      throw new Error('TRUST_PROXY hop count must be between 1 and 5');
    }
    return hops;
  }
  const proxies = String(rawValue)
    .split(',')
    .map((v) => v.trim())
    .filter(Boolean);
  if (proxies.length === 0) return false;
  return proxies;
}

function parseBodyLimit(rawValue) {
  const value = (rawValue || '100kb').trim().toLowerCase();
  if (!/^\d+(b|kb|mb)$/.test(value)) {
    throw new Error('REQUEST_BODY_LIMIT must be a valid size string (e.g., 100kb, 1mb)');
  }
  return value;
}

function loadConfig(envSource = process.env, { loadDotenv = true } = {}) {
  if (loadDotenv) {
    dotenv.config();
  }

  const nodeEnv = envSource.NODE_ENV;
  if (!nodeEnv || !VALID_ENVS.includes(nodeEnv)) {
    throw new Error(`NODE_ENV must be one of: ${VALID_ENVS.join(', ')}`);
  }

  const requiredStrings = ['DB_HOST', 'DB_NAME', 'DB_USER', 'DB_PASSWORD'];
  for (const key of requiredStrings) {
    if (!envSource[key] || String(envSource[key]).trim() === '') {
      throw new Error(`Missing required configuration: ${key}`);
    }
  }

  const defaultLogLevel = nodeEnv === 'development' ? 'debug' : 'info';
  const logLevel = (envSource.LOG_LEVEL || defaultLogLevel).trim().toLowerCase();
  if (!VALID_LOG_LEVELS.includes(logLevel)) {
    throw new Error(`LOG_LEVEL must be one of: ${VALID_LOG_LEVELS.join(', ')}`);
  }

  return Object.freeze({
    nodeEnv,
    port: parsePositiveInt(envSource.PORT, 'PORT', { min: 1, max: 65535, defaultValue: 5000 }),
    logLevel,
    db: Object.freeze({
      host: String(envSource.DB_HOST).trim(),
      port: parsePositiveInt(envSource.DB_PORT, 'DB_PORT', { min: 1, max: 65535, defaultValue: 5432 }),
      database: String(envSource.DB_NAME).trim(),
      user: String(envSource.DB_USER).trim(),
      password: String(envSource.DB_PASSWORD),
      max: parsePositiveInt(envSource.DB_POOL_MAX, 'DB_POOL_MAX', { min: 1, max: 200, defaultValue: 20 }),
      idleTimeoutMillis: parsePositiveInt(envSource.DB_POOL_IDLE_TIMEOUT_MS, 'DB_POOL_IDLE_TIMEOUT_MS', {
        min: 1000,
        max: 300000,
        defaultValue: 30000,
      }),
      connectionTimeoutMillis: parsePositiveInt(
        envSource.DB_POOL_CONNECTION_TIMEOUT_MS,
        'DB_POOL_CONNECTION_TIMEOUT_MS',
        { min: 500, max: 60000, defaultValue: 5000 }
      ),
    }),
    corsAllowedOrigins: Object.freeze(parseCorsOrigins(envSource.CORS_ALLOWED_ORIGINS, nodeEnv)),
    rateLimit: Object.freeze({
      windowMs: parsePositiveInt(envSource.RATE_LIMIT_WINDOW_MS, 'RATE_LIMIT_WINDOW_MS', {
        min: 1000,
        max: 3600000,
        defaultValue: 60000,
      }),
      max: parsePositiveInt(envSource.RATE_LIMIT_MAX, 'RATE_LIMIT_MAX', {
        min: 1,
        max: 10000,
        defaultValue: 100,
      }),
      authWindowMs: parsePositiveInt(envSource.AUTH_RATE_LIMIT_WINDOW_MS, 'AUTH_RATE_LIMIT_WINDOW_MS', {
        min: 1000,
        max: 3600000,
        defaultValue: 60000,
      }),
      authMax: parsePositiveInt(envSource.AUTH_RATE_LIMIT_MAX, 'AUTH_RATE_LIMIT_MAX', {
        min: 1,
        max: 100,
        defaultValue: 10,
      }),
      adminAuthMax: parsePositiveInt(envSource.ADMIN_AUTH_RATE_LIMIT_MAX, 'ADMIN_AUTH_RATE_LIMIT_MAX', {
        min: 1,
        max: 100,
        defaultValue: 5,
      }),
      superAdminAuthMax: parsePositiveInt(
        envSource.SUPER_ADMIN_AUTH_RATE_LIMIT_MAX,
        'SUPER_ADMIN_AUTH_RATE_LIMIT_MAX',
        { min: 1, max: 100, defaultValue: 5 }
      ),
    }),
    trustProxy: parseTrustProxy(envSource.TRUST_PROXY),
    requestBodyLimit: parseBodyLimit(envSource.REQUEST_BODY_LIMIT),
    apiShutdownTimeoutMs: parsePositiveInt(
      envSource.API_SHUTDOWN_TIMEOUT_MS,
      'API_SHUTDOWN_TIMEOUT_MS',
      { min: 1000, max: 120000, defaultValue: 8000 }
    ),
    workerShutdownTimeoutMs: parsePositiveInt(
      envSource.WORKER_SHUTDOWN_TIMEOUT_MS,
      'WORKER_SHUTDOWN_TIMEOUT_MS',
      { min: 1000, max: 120000, defaultValue: 10000 }
    ),
  });
}

let cachedConfig = null;

function getConfig() {
  if (!cachedConfig) {
    cachedConfig = loadConfig();
  }
  return cachedConfig;
}

function resetConfigForTests() {
  cachedConfig = null;
}

module.exports = {
  loadConfig,
  getConfig,
  resetConfigForTests,
};
