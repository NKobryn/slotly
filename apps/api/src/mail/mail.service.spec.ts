import type { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.js';
import { MailService, maskEmail } from './mail.service.js';

const email = {
  to: 'client@example.com',
  subject: 'Запис підтверджено',
  text: 'text',
  html: '<p>html</p>',
};

function mailService(settings: Partial<Env>) {
  const config = {
    get: (key: keyof Env) =>
      ({ MAIL_FROM: 'Slotly <mail@slotly.test>', ...settings })[key],
  } as unknown as ConfigService<Env, true>;
  return new MailService(config);
}

describe('MailService', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('does not call the network without an API key', async () => {
    await mailService({}).send(email);

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('posts the email to Resend with the sender from the settings', async () => {
    fetchMock.mockResolvedValue(new Response('{}', { status: 200 }));

    await mailService({ RESEND_API_KEY: 're_test' }).send(email);

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://api.resend.com/emails');
    expect(init.headers.authorization).toBe('Bearer re_test');
    expect(JSON.parse(init.body)).toEqual({
      from: 'Slotly <mail@slotly.test>',
      ...email,
    });
  });

  it('throws when Resend refuses, so the caller can retry later', async () => {
    fetchMock.mockResolvedValue(new Response('bad sender', { status: 422 }));

    await expect(
      mailService({ RESEND_API_KEY: 're_test' }).send(email),
    ).rejects.toThrow(/422/);
  });
});

describe('maskEmail', () => {
  it('keeps the first letter and the domain', () => {
    expect(maskEmail('client@example.com')).toBe('c***@example.com');
  });

  it('hides a value that is not an address', () => {
    expect(maskEmail('nonsense')).toBe('***');
  });
});
