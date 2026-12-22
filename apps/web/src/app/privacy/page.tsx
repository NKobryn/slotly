import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Політика конфіденційності',
  description: 'Які дані збирає Slotly, навіщо і як їх видалити.',
};

const REPO_ISSUES = 'https://github.com/NKobryn/slotly/issues';

/** Static, prerendered at build time. Required by Google and Facebook sign in. */
export default function PrivacyPage() {
  return (
    <article className="mx-auto max-w-3xl px-4 py-16 text-stone-700">
      <p className="text-xs font-semibold tracking-widest text-brand-600 uppercase">
        Документи
      </p>
      <h1 className="mt-2 font-display text-4xl font-semibold text-stone-900">
        Політика конфіденційності
      </h1>
      <p className="mt-2 text-sm text-stone-500">Оновлено 22 грудня 2026</p>

      <div className="mt-10 space-y-8 leading-relaxed">
        <Section title="Що це за сервіс">
          Slotly — навчальний портфоліо-проєкт: онлайн-запис до незалежних
          майстрів. Він не є комерційним сервісом і не продає жодних даних.
        </Section>

        <Section title="Які дані ми зберігаємо">
          <ul className="list-disc space-y-1 pl-5">
            <li>імʼя, email і, за бажанням, номер телефону;</li>
            <li>
              пароль лише у вигляді хешу bcrypt, сам пароль ніде не
              зберігається;
            </li>
            <li>
              під час входу через Google або Facebook: ідентифікатор акаунта,
              імʼя та email, які ці сервіси передають за вашою згодою;
            </li>
            <li>
              ваші записи до майстрів і коментарі до них; профілі, послуги й
              розклад майстрів.
            </li>
          </ul>
        </Section>

        <Section title="Навіщо">
          Щоб ви могли увійти, записатися до майстра чи приймати записи,
          отримати підтвердження й нагадування на пошту. Майстер бачить імʼя і
          телефон клієнтів, які записалися саме до нього.
        </Section>

        <Section title="Кому передаємо">
          Нікому, крім сервісів, без яких Slotly не працює: хостинг (Vercel,
          Render), база даних (Neon) і надсилання листів (Resend). Дані
          передаються зашифрованим зʼєднанням.
        </Section>

        <Section title="Як видалити свої дані">
          Створіть звернення в{' '}
          <a
            href={REPO_ISSUES}
            className="font-medium text-brand-700 underline"
            rel="noreferrer"
          >
            репозиторії проєкту на GitHub
          </a>{' '}
          із темою «Видалення даних» і вкажіть email акаунта, не публікуючи
          інших даних. Акаунт і всі повʼязані записи буде видалено протягом 30
          днів. Якщо ви входили через Facebook, також можна прибрати доступ
          Slotly в налаштуваннях Facebook, розділ «Програми та вебсайти».
        </Section>

        <Section title="Cookies">
          Slotly використовує лише необхідні cookies: сесію входу і тимчасовий
          захисний cookie під час входу через Google чи Facebook. Жодної реклами
          чи аналітики.
        </Section>
      </div>

      <Link href="/" className="btn-secondary mt-12">
        На головну
      </Link>
    </article>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section>
      <h2 className="text-xl font-semibold text-stone-900">{title}</h2>
      <div className="mt-2">{children}</div>
    </section>
  );
}
