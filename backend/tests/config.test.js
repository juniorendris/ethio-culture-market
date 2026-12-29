const { loadConfig } = require('../src/config/env');

function makeValidEnv(overrides = {}) {
  return {
    NODE_ENV: 'development',
    PORT: '5000',
    DB_HOST: 'localhost',
    DB_PORT: '5432',
    DB_NAME: 'ethio_test',
    DB_USER: 'postgres',
    DB_PASSWORD: 'secret_password',
    CORS_ALLOWED_ORIGINS: 'http://localhost:5173',
    ...overrides,
  };
}

describe('Configuration validation (T-01)', () => {
  it('loads valid development configuration with recommended defaults', () => {
    const cfg = loadConfig(makeValidEnv(), { loadDotenv: false });
    expect(cfg.nodeEnv).toBe('development');
    expect(cfg.port).toBe(5000);
    expect(cfg.db.max).toBe(20);
    expect(cfg.db.idleTimeoutMillis).toBe(30000);
    expect(cfg.db.connectionTimeoutMillis).toBe(5000);
    expect(cfg.rateLimit.max).toBe(100);
    expect(cfg.rateLimit.authMax).toBe(10);
    expect(cfg.rateLimit.adminAuthMax).toBe(5);
    expect(cfg.rateLimit.superAdminAuthMax).toBe(5);
    expect(cfg.trustProxy).toBe(false);
    expect(cfg.requestBodyLimit).toBe('100kb');
  });

  it('rejects missing required DB variables or invalid NODE_ENV', () => {
    expect(() => loadConfig(makeValidEnv({ NODE_ENV: 'invalid' }), { loadDotenv: false })).toThrow();
    expect(() => loadConfig(makeValidEnv({ DB_PASSWORD: '' }), { loadDotenv: false })).toThrow();
    expect(() => loadConfig(makeValidEnv({ DB_HOST: '' }), { loadDotenv: false })).toThrow();
  });

  it('rejects non-integer or out-of-range numeric settings', () => {
    expect(() => loadConfig(makeValidEnv({ PORT: 'abc' }), { loadDotenv: false })).toThrow();
    expect(() => loadConfig(makeValidEnv({ PORT: '99999' }), { loadDotenv: false })).toThrow();
    expect(() => loadConfig(makeValidEnv({ DB_POOL_MAX: '0' }), { loadDotenv: false })).toThrow();
  });

  it('enforces explicit HTTP/HTTPS CORS allowlisting and rejects wildcards', () => {
    expect(() =>
      loadConfig(makeValidEnv({ CORS_ALLOWED_ORIGINS: '*' }), { loadDotenv: false })
    ).toThrow();
    expect(() =>
      loadConfig(makeValidEnv({ NODE_ENV: 'production', CORS_ALLOWED_ORIGINS: '' }), {
        loadDotenv: false,
      })
    ).toThrow();
    expect(() =>
      loadConfig(makeValidEnv({ CORS_ALLOWED_ORIGINS: 'ftp://example.com' }), { loadDotenv: false })
    ).toThrow();

    const prodCfg = loadConfig(
      makeValidEnv({
        NODE_ENV: 'production',
        CORS_ALLOWED_ORIGINS: 'https://shop.example.et, https://admin.example.et',
      }),
      { loadDotenv: false }
    );
    expect(prodCfg.corsAllowedOrigins).toEqual(['https://shop.example.et', 'https://admin.example.et']);
  });

  it('rejects unrestricted TRUST_PROXY=true and accepts explicit proxy IPs or hop count', () => {
    expect(() => loadConfig(makeValidEnv({ TRUST_PROXY: 'true' }), { loadDotenv: false })).toThrow();
    expect(() => loadConfig(makeValidEnv({ TRUST_PROXY: '10' }), { loadDotenv: false })).toThrow();
    expect(loadConfig(makeValidEnv({ TRUST_PROXY: '1' }), { loadDotenv: false }).trustProxy).toBe(1);
    expect(
      loadConfig(makeValidEnv({ TRUST_PROXY: '10.0.0.1,10.0.0.2' }), { loadDotenv: false }).trustProxy
    ).toEqual(['10.0.0.1', '10.0.0.2']);
  });
});
