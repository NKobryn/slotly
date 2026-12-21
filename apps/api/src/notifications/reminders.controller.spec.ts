import { NotFoundException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.js';
import type { NotificationsService } from './notifications.service.js';
import { isSameSecret, RemindersController } from './reminders.controller.js';

describe('isSameSecret', () => {
  const expected = `Bearer ${'s'.repeat(32)}`;

  it('accepts the exact header', () => {
    expect(isSameSecret(expected, expected)).toBe(true);
  });

  it.each([undefined, '', 'Bearer wrong', `${expected}x`])(
    'rejects %j',
    (received) => {
      expect(isSameSecret(received, expected)).toBe(false);
    },
  );
});

describe('RemindersController', () => {
  const notifications = { sendDueReminders: vi.fn() };
  const controller = (secret?: string) =>
    new RemindersController(
      notifications as unknown as NotificationsService,
      { get: () => secret } as unknown as ConfigService<Env, true>,
    );

  it('is switched off (404) when no secret is configured', () => {
    expect(() => controller(undefined).run('Bearer anything')).toThrow(
      NotFoundException,
    );
  });

  it('runs the reminders for the right secret', () => {
    const secret = 's'.repeat(32);
    void controller(secret).run(`Bearer ${secret}`);
    expect(notifications.sendDueReminders).toHaveBeenCalled();
  });
});
