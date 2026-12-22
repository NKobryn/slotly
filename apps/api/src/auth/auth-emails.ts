import type { Email } from '../mail/mail.service.js';
import { escapeHtml } from '../notifications/booking-emails.js';

export function verifyEmailEmail(
  user: { name: string; email: string },
  link: string,
): Email {
  const text = [
    `${user.name}, вітаємо у Slotly!`,
    '',
    'Підтвердіть свою пошту, щоб записуватися до майстрів:',
    link,
    '',
    'Посилання діє 24 години. Якщо ви не реєструвалися в Slotly, просто проігноруйте цей лист.',
  ].join('\n');

  const html = `<!doctype html>
<html lang="uk">
<body style="margin:0;padding:24px;background:#fafaf9;font-family:Arial,sans-serif;color:#1c1917">
  <div style="max-width:480px;margin:0 auto;background:#fff;border:1px solid #e7e5e4;border-radius:16px;padding:24px">
    <p style="margin:0 0 16px;font-size:20px;font-weight:bold;color:#8a2a45">Slotly</p>
    <p style="margin:0 0 12px">${escapeHtml(user.name)}, вітаємо у Slotly!</p>
    <p style="margin:0 0 20px">Підтвердіть свою пошту, щоб записуватися до майстрів.</p>
    <a href="${escapeHtml(link)}" style="display:inline-block;background:#8a2a45;color:#fff;text-decoration:none;padding:12px 20px;border-radius:12px;font-weight:bold;font-size:14px">Підтвердити пошту</a>
    <p style="margin:20px 0 0;font-size:12px;color:#78716c">Посилання діє 24 години. Якщо ви не реєструвалися в Slotly, просто проігноруйте цей лист.</p>
  </div>
</body>
</html>`;

  return {
    to: user.email,
    subject: 'Підтвердіть пошту в Slotly',
    text,
    html,
  };
}

export function resetPasswordEmail(
  user: { name: string; email: string },
  link: string,
): Email {
  const text = [
    `${user.name}, ви попросили змінити пароль у Slotly.`,
    '',
    'Відкрийте посилання, щоб задати новий пароль:',
    link,
    '',
    'Посилання діє 1 годину і спрацює один раз. Якщо ви не просили змінити пароль, просто проігноруйте цей лист: старий пароль працює.',
  ].join('\n');

  const html = `<!doctype html>
<html lang="uk">
<body style="margin:0;padding:24px;background:#fafaf9;font-family:Arial,sans-serif;color:#1c1917">
  <div style="max-width:480px;margin:0 auto;background:#fff;border:1px solid #e7e5e4;border-radius:16px;padding:24px">
    <p style="margin:0 0 16px;font-size:20px;font-weight:bold;color:#8a2a45">Slotly</p>
    <p style="margin:0 0 12px">${escapeHtml(user.name)}, ви попросили змінити пароль у Slotly.</p>
    <p style="margin:0 0 20px">Натисніть кнопку, щоб задати новий пароль.</p>
    <a href="${escapeHtml(link)}" style="display:inline-block;background:#8a2a45;color:#fff;text-decoration:none;padding:12px 20px;border-radius:12px;font-weight:bold;font-size:14px">Задати новий пароль</a>
    <p style="margin:20px 0 0;font-size:12px;color:#78716c">Посилання діє 1 годину і спрацює один раз. Якщо ви не просили змінити пароль, просто проігноруйте цей лист: старий пароль працює.</p>
  </div>
</body>
</html>`;

  return {
    to: user.email,
    subject: 'Новий пароль для Slotly',
    text,
    html,
  };
}
