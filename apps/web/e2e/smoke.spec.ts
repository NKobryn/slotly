import { expect, type Page, test } from '@playwright/test';

// Demo accounts from apps/api/prisma/seed.ts (local and CI databases only).
const DEMO_PASSWORD = 'demo12345';
const CLIENT_EMAIL = 'client@demo.slotly.test';
const MASTER_EMAIL = 'dmytro@demo.slotly.test';

async function signIn(page: Page, email: string) {
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Пароль').fill(DEMO_PASSWORD);
  await page.getByRole('button', { name: 'Увійти' }).click();
}

test('a client finds a master, books a visit and cancels it', async ({
  page,
}) => {
  await page.goto('/masters');
  await expect(page.getByRole('heading', { name: 'Майстри' })).toBeVisible();
  await page
    .getByRole('link', { name: /Дмитро Савченко/ })
    .first()
    .click();

  await expect(
    page.getByRole('heading', { name: 'Дмитро Савченко' }),
  ).toBeVisible();
  await page.getByRole('link', { name: 'Записатися онлайн' }).click();

  // Late in the evening today may have no free time left: try the next days.
  // The slots stream in after the page shell, so wait for either outcome.
  const timeStep = page.getByRole('region', { name: /Час$/ });
  const freeSlots = timeStep.getByRole('link', { name: /^\d{2}:\d{2}$/ });
  const nextDay = timeStep.getByRole('link', { name: /Наступний день/ });
  for (let day = 0; day < 7; day++) {
    await expect(freeSlots.first().or(nextDay)).toBeVisible();
    if ((await freeSlots.count()) > 0) {
      break;
    }
    const href = (await nextDay.getAttribute('href')) ?? '';
    await nextDay.click();
    await page.waitForURL(href);
  }
  const time = (await freeSlots.first().textContent())?.trim() ?? '';
  await freeSlots.first().click();

  // A guest signs in and comes back to the same time.
  await page.getByRole('link', { name: 'Увійти, щоб записатися' }).click();
  await signIn(page, CLIENT_EMAIL);
  await expect(page.getByRole('heading', { name: 'Ваш запис' })).toBeVisible();
  await expect(page.getByRole('complementary')).toContainText(time);

  // Unique per run: cancelled visits of earlier runs stay in the list.
  const note = `Smoke test ${Date.now()}`;
  await page.getByLabel(/Коментар для майстра/).fill(note);
  await page.getByRole('button', { name: 'Підтвердити запис' }).click();

  await expect(page).toHaveURL(/\/bookings\?booked=/);
  const banner = page.getByRole('status');
  await expect(banner).toContainText('Готово, ви записані!');
  await expect(banner).toContainText(time);

  // Cancel it again, so the demo slot stays free for the next run.
  const card = page.locator('article').filter({ hasText: note });
  await card.getByRole('button', { name: 'Скасувати запис' }).click();
  await card.getByRole('button', { name: 'Так, скасувати' }).click();
  await expect(card).toContainText('Скасовано');
});

test('a master opens the dashboard after signing in', async ({ page }) => {
  await page.goto('/dashboard');
  await expect(page).toHaveURL(/\/login\?next=%2Fdashboard/);
  await signIn(page, MASTER_EMAIL);

  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole('heading', { name: 'Розклад' })).toBeVisible();
  await expect(page.getByText('Найближчі 7 днів')).toBeVisible();

  await page.getByRole('link', { name: 'Робочі години' }).click();
  await expect(page.getByRole('checkbox', { name: 'Понеділок' })).toBeChecked();

  await page.getByRole('link', { name: 'Послуги' }).click();
  await expect(
    page.getByRole('heading', { name: 'Нова послуга' }),
  ).toBeVisible();
});
