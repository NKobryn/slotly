/**
 * Demo data for local development: `npm run db:seed --workspace=api`.
 * Safe to run many times: it removes the previous demo accounts first.
 * Every demo account uses the password DEMO_PASSWORD.
 */
import { PrismaPg } from '@prisma/adapter-pg';
import bcrypt from 'bcryptjs';
import { config } from 'dotenv';
import { PrismaClient } from '../src/generated/prisma/client.js';

config({ path: ['.env', '../../.env'], quiet: true });

const DEMO_DOMAIN = '@demo.slotly.test';
const DEMO_PASSWORD = 'demo12345';

const hours = (h: number, m = 0) => h * 60 + m;
const WEEKDAYS = [1, 2, 3, 4, 5];

/** Mon-Fri with a lunch break (if the day spans it), optionally a short Saturday. */
function weeklySchedule(start: number, end: number, saturday = false) {
  const lunchStart = hours(13);
  const lunchEnd = hours(14);
  const spansLunch = start < lunchStart && end > lunchEnd;
  const intervals = spansLunch
    ? [
        { startMinute: start, endMinute: lunchStart },
        { startMinute: lunchEnd, endMinute: end },
      ]
    : [{ startMinute: start, endMinute: end }];

  const days = WEEKDAYS.flatMap((dayOfWeek) =>
    intervals.map((interval) => ({ dayOfWeek, ...interval })),
  );
  if (saturday) {
    days.push({ dayOfWeek: 6, startMinute: hours(10), endMinute: hours(15) });
  }
  return days;
}

interface DemoMaster {
  login: string;
  name: string;
  slug: string;
  specialty: string;
  city: string;
  bio: string;
  services: { name: string; durationMinutes: number; price: number }[];
  schedule: ReturnType<typeof weeklySchedule>;
}

const masters: DemoMaster[] = [
  {
    login: 'oleh',
    name: 'Олег Коваль',
    slug: 'oleh-barber',
    specialty: 'Барбер',
    city: 'Київ',
    bio: 'Класичні та сучасні чоловічі стрижки, догляд за бородою. 8 років досвіду.',
    services: [
      { name: 'Чоловіча стрижка', durationMinutes: 60, price: 600 },
      { name: 'Стрижка бороди', durationMinutes: 30, price: 350 },
      { name: 'Стрижка + борода', durationMinutes: 90, price: 850 },
    ],
    schedule: weeklySchedule(hours(10), hours(19), true),
  },
  {
    login: 'iryna',
    name: 'Ірина Мельник',
    slug: 'iryna-nails',
    specialty: 'Манікюр',
    city: 'Львів',
    bio: 'Апаратний манікюр, покриття гель-лаком, дизайн. Стерильні інструменти.',
    services: [
      { name: 'Манікюр з покриттям', durationMinutes: 90, price: 550 },
      { name: 'Манікюр без покриття', durationMinutes: 45, price: 300 },
      { name: 'Педикюр', durationMinutes: 75, price: 650 },
    ],
    schedule: weeklySchedule(hours(9), hours(18), true),
  },
  {
    login: 'anna',
    name: 'Анна Шевченко',
    slug: 'anna-psychologist',
    specialty: 'Психолог',
    city: 'Київ',
    bio: 'Когнітивно-поведінкова терапія. Тривожність, стрес, вигорання. Онлайн та офлайн.',
    services: [
      { name: 'Консультація 50 хв', durationMinutes: 50, price: 1200 },
      { name: 'Перша зустріч-знайомство', durationMinutes: 30, price: 500 },
    ],
    schedule: weeklySchedule(hours(11), hours(20)),
  },
  {
    login: 'taras',
    name: 'Тарас Бондар',
    slug: 'taras-english',
    specialty: 'Репетитор з англійської',
    city: 'Одеса',
    bio: 'Підготовка до IELTS, розмовна англійська для IT. Рівні від A2 до C1.',
    services: [
      { name: 'Індивідуальне заняття', durationMinutes: 60, price: 500 },
      { name: 'Підготовка до IELTS', durationMinutes: 90, price: 800 },
      { name: 'Пробний урок', durationMinutes: 30, price: 0 },
    ],
    schedule: weeklySchedule(hours(9), hours(21), true),
  },
  {
    login: 'kateryna',
    name: 'Катерина Литвин',
    slug: 'kateryna-massage',
    specialty: 'Масаж',
    city: 'Львів',
    bio: 'Класичний, спортивний та лімфодренажний масаж. Сертифікований масажист.',
    services: [
      { name: 'Масаж спини', durationMinutes: 45, price: 600 },
      { name: 'Загальний масаж', durationMinutes: 90, price: 1100 },
    ],
    schedule: weeklySchedule(hours(10), hours(19)),
  },
  {
    login: 'sofiia',
    name: 'Софія Ткаченко',
    slug: 'sofiia-brows',
    specialty: 'Брови та вії',
    city: 'Київ',
    bio: 'Архітектура брів, ламінування брів і вій, фарбування хною.',
    services: [
      { name: 'Корекція та фарбування брів', durationMinutes: 45, price: 450 },
      { name: 'Ламінування вій', durationMinutes: 60, price: 700 },
    ],
    schedule: weeklySchedule(hours(10), hours(18), true),
  },
  {
    login: 'dmytro',
    name: 'Дмитро Савченко',
    slug: 'dmytro-barber',
    specialty: 'Барбер',
    city: 'Одеса',
    bio: 'Фейди, кроп, текстурні стрижки. Гарячий рушник у подарунок.',
    services: [
      { name: 'Чоловіча стрижка', durationMinutes: 45, price: 500 },
      { name: 'Дитяча стрижка', durationMinutes: 30, price: 350 },
    ],
    schedule: weeklySchedule(hours(11), hours(20), true),
  },
  {
    login: 'mariia',
    name: 'Марія Кравчук',
    slug: 'mariia-math',
    specialty: 'Репетитор з математики',
    city: 'Харків',
    bio: 'Підготовка до НМТ з математики. Пояснюю складне простими словами.',
    services: [
      { name: 'Заняття для школяра', durationMinutes: 60, price: 450 },
      { name: 'Підготовка до НМТ', durationMinutes: 90, price: 650 },
    ],
    schedule: weeklySchedule(hours(14), hours(20)),
  },
];

async function main() {
  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
  });

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
  const demoUsers = { email: { endsWith: DEMO_DOMAIN } };

  try {
    // One transaction: if anything fails, the database is left as it was.
    await prisma.$transaction(
      async (tx) => {
        // Bookings first: a service can't be removed while bookings point to it.
        await tx.booking.deleteMany({
          where: {
            OR: [{ client: demoUsers }, { master: { user: demoUsers } }],
          },
        });
        await tx.user.deleteMany({ where: demoUsers });
        await createDemoData(tx, passwordHash);
      },
      { timeout: 30_000 },
    );

    console.log(
      `Seeded ${masters.length} masters and 1 client. Password for every demo account: ${DEMO_PASSWORD}`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

type Tx = Parameters<Parameters<PrismaClient['$transaction']>[0]>[0];

async function createDemoData(prisma: Tx, passwordHash: string) {
  await prisma.user.create({
    data: {
      email: `client${DEMO_DOMAIN}`,
      name: 'Демо Клієнт',
      role: 'CLIENT',
      passwordHash,
      emailVerifiedAt: new Date(),
    },
  });

  for (const master of masters) {
    await prisma.user.create({
      data: {
        email: `${master.login}${DEMO_DOMAIN}`,
        name: master.name,
        role: 'MASTER',
        passwordHash,
        emailVerifiedAt: new Date(),
        masterProfile: {
          create: {
            slug: master.slug,
            displayName: master.name,
            specialty: master.specialty,
            city: master.city,
            bio: master.bio,
            services: {
              create: master.services.map(({ price, ...service }) => ({
                ...service,
                priceCents: price * 100,
              })),
            },
            workingHours: { create: master.schedule },
          },
        },
      },
    });
  }
}

await main();
