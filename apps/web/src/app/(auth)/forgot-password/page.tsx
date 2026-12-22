import type { Metadata } from 'next';
import { ForgotPasswordForm } from './forgot-password-form';

export const metadata: Metadata = { title: 'Відновлення пароля' };

export default function ForgotPasswordPage() {
  return (
    <>
      <h1 className="text-2xl font-bold">Забули пароль?</h1>
      <p className="mt-1 mb-6 text-sm text-stone-600">
        Вкажіть пошту акаунта, і ми надішлемо посилання, щоб задати новий
        пароль.
      </p>
      <ForgotPasswordForm />
    </>
  );
}
