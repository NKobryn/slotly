import { listenPort, validateEnv } from './env.js';

describe('listenPort', () => {
  it('uses API_PORT locally', () => {
    expect(listenPort({ PORT: undefined, API_PORT: 4000 })).toBe(4000);
  });

  it('prefers the PORT set by the hosting platform', () => {
    expect(listenPort({ PORT: 10000, API_PORT: 4000 })).toBe(10000);
  });

  it('reads PORT from the environment as a number', () => {
    const env = validateEnv({
      DATABASE_URL: 'postgresql://user:pass@localhost:5432/db',
      JWT_SECRET: 'a'.repeat(32),
      PORT: '10000',
    });
    expect(listenPort(env)).toBe(10000);
  });
});

describe('validateEnv', () => {
  const validEnv = {
    DATABASE_URL: 'postgresql://user:pass@localhost:5432/db',
    JWT_SECRET: 'a'.repeat(32),
  };

  it('applies defaults', () => {
    const env = validateEnv(validEnv);

    expect(env.API_PORT).toBe(4000);
    expect(env.NODE_ENV).toBe('development');
    expect(env.CORS_ORIGIN).toBe('http://localhost:3000');
  });

  it('coerces API_PORT to a number', () => {
    const env = validateEnv({ ...validEnv, API_PORT: '5000' });

    expect(env.API_PORT).toBe(5000);
  });

  it('throws when DATABASE_URL is missing', () => {
    expect(() => validateEnv({})).toThrow(/DATABASE_URL/);
  });

  it('throws when DATABASE_URL is not a URL', () => {
    expect(() => validateEnv({ DATABASE_URL: 'not-a-url' })).toThrow(
      /DATABASE_URL/,
    );
  });

  it('throws when JWT_SECRET is too short', () => {
    expect(() => validateEnv({ ...validEnv, JWT_SECRET: 'short' })).toThrow(
      /JWT_SECRET/,
    );
  });

  it('defaults JWT_TTL_SECONDS to one day', () => {
    expect(validateEnv(validEnv).JWT_TTL_SECONDS).toBe(86_400);
  });
});

describe('mail and reminder settings', () => {
  const validEnv = {
    DATABASE_URL: 'postgresql://user:pass@localhost:5432/db',
    JWT_SECRET: 'a'.repeat(32),
  };

  it('are optional: emails go to the log, reminders are off', () => {
    const env = validateEnv(validEnv);
    expect(env.RESEND_API_KEY).toBeUndefined();
    expect(env.CRON_SECRET).toBeUndefined();
    expect(env.APP_URL).toBe('http://localhost:3000');
  });

  it('read an empty value from .env as not set', () => {
    const env = validateEnv({
      ...validEnv,
      RESEND_API_KEY: '',
      CRON_SECRET: '',
    });
    expect(env.RESEND_API_KEY).toBeUndefined();
    expect(env.CRON_SECRET).toBeUndefined();
  });

  it('reject a short CRON_SECRET', () => {
    expect(() => validateEnv({ ...validEnv, CRON_SECRET: 'short' })).toThrow(
      /CRON_SECRET/,
    );
  });
});
