const { loadConfig, getConfig, resetConfigForTests } = require('../src/config/env');

const BASE_ENV = {
  NODE_ENV: 'development',
  DB_HOST: 'localhost',
  DB_NAME: 'ethio_test',
  DB_USER: 'postgres',
  DB_PASSWORD: 'super_secret_password',
};

describe('Environment Configuration (T-01)', () => {
  beforeEach(() => {
    resetConfigForTests();
  });

  it('loads valid defaults for development', () => {
    const config = loadConfig(BASE_ENV, { loadDotenv: false });
    expect(config.nodeEnv).toBe('development');
    expect(config.port).toBe(5000);
    expect(config.logLevel).toBe('debug');
    expect(config.db.port).toBe(5432);
    expect(config.db.max).toBe(20);
    expect(config.rateLimit.max).toBe(100);
    expect(config.rateLimit.authMax).toBe(10);
    expect(config.rateLimit.adminAuthMax).toBe(5);
    expect(config.rateLimit.superAdminAuthMax).toBe(5);
    expect(config.trustProxy).toBe(false);
    expect(config.requestBodyLimit).toBe('100kb');
    expect(config.apiShutdownTimeoutMs).toBe(8000);
    expect(Object.isFrozen(config)).toBe(true);
  });

  it('rejects missing required variables and invalid NODE_ENV', () => {
    expect(() => loadConfig({ ...BASE_ENV, NODE_ENV: 'invalid' }, { loadDotenv: false })).toThrow(/NODE_ENV/);
    expect(() => loadConfig({ ...BASE_ENV, DB_PASSWORD: '' }, { loadDotenv: false })).toThrow(/DB_PASSWORD/);
    expect(() => loadConfig({ ...BASE_ENV, LOG_LEVEL: 'verbose' }, { loadDotenv: false })).toThrow(/LOG_LEVEL/);
  });

  it('rejects invalid numeric bounds', () => {
    expect(() => loadConfig({ ...BASE_ENV, PORT: 'abc' }, { loadDotenv: false })).toThrow(/positive integer/);
    expect(() => loadConfig({ ...BASE_ENV, PORT: '70000' }, { loadDotenv: false })).toThrow(/between 1 and 65535/);
    expect(() => loadConfig({ ...BASE_ENV, DB_POOL_MAX: '0' }, { loadDotenv: false })).toThrow(/between 1 and 200/);
    expect(() => loadConfig({ ...BASE_ENV, API_SHUTDOWN_TIMEOUT_MS: '500' }, { loadDotenv: false })).toThrow(
      /between 1000 and 120000/
    );
  });

  it('enforces explicit CORS origins in staging/production and rejects wildcards', () => {
    expect(() =>
      loadConfig({ ...BASE_ENV, NODE_ENV: 'production' }, { loadDotenv: false })
    ).toThrow(/CORS_ALLOWED_ORIGINS/);

    expect(() =>
      loadConfig({ ...BASE_ENV, CORS_ALLOWED_ORIGINS: '*' }, { loadDotenv: false })
    ).toThrow(/Wildcard/);

    expect(() =>
      loadConfig({ ...BASE_ENV, CORS_ALLOWED_ORIGINS: 'https://shop.et/path' }, { loadDotenv: false })
    ).toThrow(/must not contain path/);

    expect(() =>
      loadConfig({ ...BASE_ENV, CORS_ALLOWED_ORIGINS: 'ftp://shop.et' }, { loadDotenv: false })
    ).toThrow(/http or https/);

    const prod = loadConfig(
      { ...BASE_ENV, NODE_ENV: 'production', CORS_ALLOWED_ORIGINS: 'https://ethiomarket.et, https://admin.ethiomarket.et' },
      { loadDotenv: false }
    );
    expect(prod.logLevel).toBe('info');
    expect(prod.corsAllowedOrigins).toEqual(['https://ethiomarket.et', 'https://admin.ethiomarket.et']);
  });

  it('enforces explicit TRUST_PROXY and valid REQUEST_BODY_LIMIT', () => {
    expect(() => loadConfig({ ...BASE_ENV, TRUST_PROXY: 'true' }, { loadDotenv: false })).toThrow(/TRUST_PROXY=true/);
    expect(() => loadConfig({ ...BASE_ENV, TRUST_PROXY: '10' }, { loadDotenv: false })).toThrow(/between 1 and 5/);
    expect(() => loadConfig({ ...BASE_ENV, REQUEST_BODY_LIMIT: 'unlimited' }, { loadDotenv: false })).toThrow(
      /REQUEST_BODY_LIMIT/
    );

    const hopConfig = loadConfig({ ...BASE_ENV, TRUST_PROXY: '1' }, { loadDotenv: false });
    expect(hopConfig.trustProxy).toBe(1);

    const ipConfig = loadConfig({ ...BASE_ENV, TRUST_PROXY: '10.0.0.1, 10.0.0.2' }, { loadDotenv: false });
    expect(ipConfig.trustProxy).toEqual(['10.0.0.1', '10.0.0.2']);
  });

  it('caches config via getConfig when env is valid', () => {
    const prev = { ...process.env };
    Object.assign(process.env, BASE_ENV);
    try {
      const first = getConfig();
      const second = getConfig();
      expect(first).toBe(second);
    } finally {
      process.env = prev;
    }
  });
});
