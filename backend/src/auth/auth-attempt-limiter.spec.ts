import { AuthAttemptLimiter } from './auth-attempt-limiter';

describe('AuthAttemptLimiter', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-01-01T00:00:00.000Z'));
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('limita Google a cinco inicios por IP y libera el límite tras 15 minutos', () => {
    const limiter = new AuthAttemptLimiter();

    for (let attempt = 0; attempt < 5; attempt += 1) {
      expect(limiter.consumeGoogleAttempt('203.0.113.1', 'start')).toBe(0);
    }
    expect(
      limiter.consumeGoogleAttempt('203.0.113.1', 'start'),
    ).toBeGreaterThan(0);

    limiter.clearGoogleAttempts('203.0.113.1', 'start');
    expect(limiter.consumeGoogleAttempt('203.0.113.1', 'start')).toBe(0);

    jest.advanceTimersByTime(15 * 60 * 1000);
    expect(limiter.consumeGoogleAttempt('203.0.113.1', 'start')).toBe(0);
  });

  it('cuenta fallos por combinación de IP y correo, y permite limpiar tras login exitoso', () => {
    const limiter = new AuthAttemptLimiter();

    for (let attempt = 0; attempt < 5; attempt += 1) {
      limiter.recordCredentialFailure('203.0.113.1', 'USER@example.com');
    }

    expect(
      limiter.getCredentialRetryAfter('203.0.113.1', 'user@example.com'),
    ).toBeGreaterThan(0);
    expect(
      limiter.getCredentialRetryAfter('203.0.113.1', 'other@example.com'),
    ).toBe(0);

    limiter.clearCredentialFailures('203.0.113.1', 'user@example.com');
    expect(
      limiter.getCredentialRetryAfter('203.0.113.1', 'user@example.com'),
    ).toBe(0);
  });

  it('deja vencer los fallos de credenciales al cumplir 15 minutos', () => {
    const limiter = new AuthAttemptLimiter();

    for (let attempt = 0; attempt < 5; attempt += 1) {
      limiter.recordCredentialFailure('203.0.113.1', 'user@example.com');
    }

    jest.advanceTimersByTime(15 * 60 * 1000);
    expect(
      limiter.getCredentialRetryAfter('203.0.113.1', 'user@example.com'),
    ).toBe(0);
  });
});
