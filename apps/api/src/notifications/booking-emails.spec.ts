import {
  type BookingEmailData,
  bookingConfirmedEmail,
  bookingReminderEmail,
  escapeHtml,
  formatVisitTime,
} from './booking-emails.js';

const APP_URL = 'https://slotly.example';

const booking: BookingEmailData = {
  id: 'booking-id',
  // 15:00-15:45 in Kyiv (UTC+2 in winter).
  startsAt: new Date('2026-12-21T13:00:00Z'),
  endsAt: new Date('2026-12-21T13:45:00Z'),
  note: null,
  client: { name: 'Марта', email: 'marta@example.com' },
  master: {
    slug: 'dmytro-barber',
    displayName: 'Дмитро Савченко',
    timezone: 'Europe/Kyiv',
  },
  service: { name: 'Стрижка', priceCents: 50000, currency: 'UAH' },
};

describe('formatVisitTime', () => {
  it('uses the master time zone, not the server one', () => {
    expect(formatVisitTime(booking.startsAt, 'Europe/Kyiv')).toBe(
      'понеділок, 21 грудня о 15:00',
    );
    expect(formatVisitTime(booking.startsAt, 'Europe/London')).toBe(
      'понеділок, 21 грудня о 13:00',
    );
  });
});

describe('bookingConfirmedEmail', () => {
  const email = bookingConfirmedEmail(booking, APP_URL);

  it('goes to the client with the visit in the subject', () => {
    expect(email.to).toBe('marta@example.com');
    expect(email.subject).toBe(
      'Запис підтверджено: Стрижка, понеділок, 21 грудня о 15:00',
    );
  });

  it('has the details and a link to the bookings page in both versions', () => {
    for (const body of [email.text, email.html]) {
      expect(body).toContain('Дмитро Савченко');
      expect(body).toContain('15:00-15:45');
      expect(body).toContain('500');
      expect(body).toContain('https://slotly.example/bookings');
    }
  });
});

describe('bookingReminderEmail', () => {
  it('says the time of tomorrow\u2019s visit', () => {
    expect(bookingReminderEmail(booking, APP_URL).subject).toBe(
      'Нагадування: завтра Стрижка о 15:00',
    );
  });
});

describe('user text in HTML', () => {
  it('is escaped, so a name cannot inject markup', () => {
    const email = bookingConfirmedEmail(
      {
        ...booking,
        client: { ...booking.client, name: '<img src=x onerror=alert(1)>' },
        note: '<b>note</b>',
      },
      APP_URL,
    );
    expect(email.html).not.toContain('<img');
    expect(email.html).toContain('&lt;img src=x');
    expect(email.html).toContain('&lt;b&gt;note&lt;/b&gt;');
    // The plain text version stays readable as typed.
    expect(email.text).toContain('<b>note</b>');
  });

  it('escapes all five special characters', () => {
    expect(escapeHtml(`<a href="x">'&'</a>`)).toBe(
      '&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;',
    );
  });
});
