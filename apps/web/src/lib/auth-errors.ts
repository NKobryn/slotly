import { pickFieldErrors } from './form-errors';

export type AuthField = 'email' | 'password' | 'name' | 'phone' | 'role';

/** Ukrainian text for each field the API can reject. */
const FIELD_MESSAGES: Record<AuthField, string> = {
  email: 'Введіть коректний email',
  password: 'Пароль має містити від 8 до 72 символів',
  name: "Ім'я має містити від 2 до 100 символів",
  phone: 'Номер телефону виглядає неправильно, приклад: +380 67 123 45 67',
  role: 'Оберіть, хто ви: клієнт чи майстер',
};

/** Maps the API's 400 messages to a message per form field. */
export function toFieldErrors(
  messages: string[],
): Partial<Record<AuthField, string>> {
  return pickFieldErrors(messages, FIELD_MESSAGES);
}
