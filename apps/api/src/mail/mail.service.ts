import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.js';

export interface Email {
  to: string;
  subject: string;
  text: string;
  html: string;
}

const RESEND_URL = 'https://api.resend.com/emails';
const SEND_TIMEOUT_MS = 10_000;

/**
 * Sends emails through Resend's HTTP API. Without RESEND_API_KEY (locally, in
 * tests, in CI) it writes them to the log instead, so nothing leaves the machine.
 */
@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly apiKey: string | undefined;
  private readonly from: string;
  private readonly production: boolean;

  constructor(config: ConfigService<Env, true>) {
    this.apiKey = config.get('RESEND_API_KEY', { infer: true });
    this.from = config.get('MAIL_FROM', { infer: true });
    this.production = config.get('NODE_ENV', { infer: true }) === 'production';
  }

  async send(email: Email): Promise<void> {
    if (!this.apiKey) {
      this.logger.log(
        `Not sent (no RESEND_API_KEY): "${email.subject}" to ${maskEmail(email.to)}`,
      );
      // Locally the text, with its links, is the only way to read the email.
      // Never in production: links in emails can be one-time secrets.
      if (!this.production) {
        this.logger.log(`\n${email.text}`);
      }
      return;
    }

    const response = await fetch(RESEND_URL, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${this.apiKey}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({ from: this.from, ...email }),
      // A hanging mail provider must not hang the request that sends the email.
      signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
    });
    if (!response.ok) {
      throw new Error(
        `Resend answered ${response.status}: ${await response.text()}`,
      );
    }
    this.logger.log(`Sent "${email.subject}" to ${maskEmail(email.to)}`);
  }
}

/** "client@example.com" -> "c***@example.com": logs don't need full addresses. */
export function maskEmail(address: string): string {
  const [name, domain] = address.split('@');
  return domain ? `${name.slice(0, 1)}***@${domain}` : '***';
}
