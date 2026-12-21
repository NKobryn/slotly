import type { Email } from '../mail/mail.service.js';

/** Everything a booking email needs, loaded in one query. */
export interface BookingEmailData {
  id: string;
  startsAt: Date;
  endsAt: Date;
  note: string | null;
  client: { name: string; email: string };
  master: { slug: string; displayName: string; timezone: string };
  service: { name: string; priceCents: number; currency: string };
}

/** "понеділок, 21 грудня о 15:00" in the master's time zone. */
export function formatVisitTime(startsAt: Date, timezone: string): string {
  const day = new Intl.DateTimeFormat('uk-UA', {
    timeZone: timezone,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(startsAt);
  return `${day} о ${formatClock(startsAt, timezone)}`;
}

function formatClock(instant: Date, timezone: string): string {
  return new Intl.DateTimeFormat('uk-UA', {
    timeZone: timezone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(instant);
}

function formatPrice(priceCents: number, currency: string): string {
  if (priceCents === 0) {
    return 'безкоштовно';
  }
  return new Intl.NumberFormat('uk-UA', {
    style: 'currency',
    currency,
    minimumFractionDigits: priceCents % 100 === 0 ? 0 : 2,
  }).format(priceCents / 100);
}

/** Names and notes are typed by users: never put them into HTML unescaped. */
export function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function bookingConfirmedEmail(
  booking: BookingEmailData,
  appUrl: string,
): Email {
  return bookingEmail(booking, appUrl, {
    subject: `Запис підтверджено: ${booking.service.name}, ${formatVisitTime(booking.startsAt, booking.master.timezone)}`,
    lead: 'ваш запис підтверджено.',
  });
}

export function bookingReminderEmail(
  booking: BookingEmailData,
  appUrl: string,
): Email {
  return bookingEmail(booking, appUrl, {
    subject: `Нагадування: завтра ${booking.service.name} о ${formatClock(booking.startsAt, booking.master.timezone)}`,
    lead: 'нагадуємо про ваш візит.',
  });
}

function bookingEmail(
  booking: BookingEmailData,
  appUrl: string,
  { subject, lead }: { subject: string; lead: string },
): Email {
  const { master, service, client } = booking;
  const when = `${formatVisitTime(booking.startsAt, master.timezone)}-${formatClock(booking.endsAt, master.timezone)}`;
  const bookingsUrl = new URL('/bookings', appUrl).toString();
  const masterUrl = new URL(
    `/masters/${encodeURIComponent(master.slug)}`,
    appUrl,
  ).toString();

  const rows: [string, string][] = [
    ['Майстер', master.displayName],
    ['Послуга', service.name],
    ['Коли', when],
    ['Ціна', formatPrice(service.priceCents, service.currency)],
  ];
  if (booking.note) {
    rows.push(['Ваш коментар', booking.note]);
  }

  const text = [
    `${client.name}, ${lead}`,
    '',
    ...rows.map(([label, value]) => `${label}: ${value}`),
    `Час за поясом ${master.timezone}.`,
    '',
    `Скасувати або переглянути запис: ${bookingsUrl}`,
    `Сторінка майстра: ${masterUrl}`,
  ].join('\n');

  const html = `<!doctype html>
<html lang="uk">
<body style="margin:0;padding:24px;background:#fafaf9;font-family:Arial,sans-serif;color:#1c1917">
  <div style="max-width:480px;margin:0 auto;background:#fff;border:1px solid #e7e5e4;border-radius:16px;padding:24px">
    <p style="margin:0 0 16px;font-size:20px;font-weight:bold;color:#0f766e">Slotly</p>
    <p style="margin:0 0 16px">${escapeHtml(client.name)}, ${lead}</p>
    <table style="width:100%;border-collapse:collapse;font-size:14px">
      ${rows
        .map(
          ([label, value]) =>
            `<tr><td style="padding:6px 12px 6px 0;color:#78716c;vertical-align:top">${label}</td><td style="padding:6px 0">${escapeHtml(value)}</td></tr>`,
        )
        .join('\n      ')}
    </table>
    <p style="margin:12px 0 20px;font-size:12px;color:#78716c">Час за поясом ${escapeHtml(master.timezone)}.</p>
    <a href="${escapeHtml(bookingsUrl)}" style="display:inline-block;background:#0d9488;color:#fff;text-decoration:none;padding:10px 16px;border-radius:12px;font-weight:bold;font-size:14px">Мої записи</a>
  </div>
</body>
</html>`;

  return { to: client.email, subject, text, html };
}
