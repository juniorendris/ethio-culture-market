const { createLogger } = require('../src/utils/logger');

describe('Logger & Secret Redaction (T-01)', () => {
  it('redacts sensitive fields via pino without mutating original objects', () => {
    const lines = [];
    const destination = {
      write(chunk) {
        lines.push(chunk);
      },
    };

    const input = {
      user: 'abebe',
      password: 'my-secret-password',
      nested: {
        token: 'jwt-token-value',
        db_password: 'db-secret',
        safe: 123,
      },
    };

    const logger = createLogger('info', destination, { pretty: false });
    logger.info('login attempt', input);

    expect(lines).toHaveLength(1);
    const entry = JSON.parse(lines[0]);
    expect(entry.msg).toBe('login attempt');
    expect(entry.meta.user).toBe('abebe');
    expect(entry.meta.password).toBe('[REDACTED]');
    expect(entry.meta.nested.token).toBe('[REDACTED]');
    expect(entry.meta.nested.db_password).toBe('[REDACTED]');
    expect(entry.meta.nested.safe).toBe(123);
    expect(lines[0]).not.toContain('my-secret-password');
    expect(lines[0]).not.toContain('jwt-token-value');
    expect(lines[0]).not.toContain('db-secret');
    expect(input.password).toBe('my-secret-password');
  });

  it('respects pino log level thresholds and supports pino-pretty in development', () => {
    const lines = [];
    const destination = {
      write(chunk) {
        lines.push(chunk);
      },
    };

    const logger = createLogger('warn', destination, { pretty: false });
    logger.debug('ignored debug');
    logger.info('ignored info');
    logger.warn('warning event', { otp: '123456' });
    logger.error('error event', { secret: 'top-secret' });

    expect(lines).toHaveLength(2);
    const warnEntry = JSON.parse(lines[0]);
    const errorEntry = JSON.parse(lines[1]);

    expect(warnEntry.level).toBe(40);
    expect(warnEntry.msg).toBe('warning event');
    expect(warnEntry.meta.otp).toBe('[REDACTED]');
    expect(lines[0]).not.toContain('123456');

    expect(errorEntry.level).toBe(50);
    expect(errorEntry.msg).toBe('error event');
    expect(errorEntry.meta.secret).toBe('[REDACTED]');
    expect(lines[1]).not.toContain('top-secret');

    const prettyLogger = createLogger('debug', undefined, { pretty: true });
    expect(prettyLogger.pino).toBeDefined();
  });
});
