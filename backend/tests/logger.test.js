const { redactSensitive, createLogger } = require('../src/utils/logger');

describe('Logger & redaction (T-01)', () => {
  it('redacts sensitive keys recursively without mutating safe fields', () => {
    const input = {
      userId: 12,
      password: 'MySecretPassword',
      nested: {
        otp: '123456',
        resetToken: 'tok_abc',
        safe: 'ok',
      },
    };
    const out = redactSensitive(input);
    expect(out.userId).toBe(12);
    expect(out.password).toBe('[REDACTED]');
    expect(out.nested.otp).toBe('[REDACTED]');
    expect(out.nested.resetToken).toBe('[REDACTED]');
    expect(out.nested.safe).toBe('ok');
  });

  it('respects log level thresholds', () => {
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const logger = createLogger('info');
    logger.debug('hidden');
    logger.info('visible');
    logger.error('failure', { password: 'secret' });
    expect(logSpy).toHaveBeenCalledTimes(1);
    expect(errSpy).toHaveBeenCalledTimes(1);
    expect(errSpy.mock.calls[0][0]).not.toContain('secret');
    logSpy.mockRestore();
    errSpy.mockRestore();
  });
});
