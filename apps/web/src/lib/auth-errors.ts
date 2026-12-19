export type AuthField = 'email' | 'password' | 'name' | 'phone' | 'role';

/** Ukrainian text for each field the API can reject. */
const FIELD_MESSAGES: Record<AuthField, string> = {
  email: 'Введіть коректний email',
  password: 'Пароль має містити від 8 до 72 символів',
  name: "Ім'я має містити від 2 до 100 символів",
  phone: 'Номер телефону виглядає неправильно, приклад: +380 67 123 45 67',
  role: 'Оберіть, хто ви: клієнт чи майстер',
};

/**
 * The API answers 400 with messages like "password: Password must be...".
 * The API stays the single source of validation rules; here we only map
 * each failing field to a message for the form.
 */
export function toFieldErrors(
  messages: string[],
): Partial<Record<AuthField, string>> {
  const errors: Partial<Record<AuthField, string>> = {};
  for (const message of messages) {
    const field = message.split(':')[0]?.trim();
    if (field && field in FIELD_MESSAGES) {
      errors[field as AuthField] = FIELD_MESSAGES[field as AuthField];
    }
  }
  return errors;
}
