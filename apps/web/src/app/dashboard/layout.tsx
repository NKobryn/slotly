import type { Metadata } from 'next';
import { DashboardNav } from './dashboard-nav';

export const metadata: Metadata = {
  title: { template: '%s · Кабінет майстра', default: 'Кабінет майстра' },
};

/** Static frame of the dashboard; each page loads its own data in Suspense. */
export default function DashboardLayout({
  children,
}: LayoutProps<'/dashboard'>) {
  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <p className="text-sm font-medium text-brand-700">Кабінет майстра</p>
      <DashboardNav />
      <div className="mt-8">{children}</div>
    </div>
  );
}
