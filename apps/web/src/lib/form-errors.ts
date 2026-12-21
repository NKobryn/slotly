/**
 * The API answers 400 with messages like "name: Too small: expected...".
 * The API stays the single source of validation rules; here we only map
 * each failing field to a Ukrainian message for the form.
 */
export function pickFieldErrors<F extends string>(
  messages: string[],
  fieldMessages: Record<F, string>,
): Partial<Record<F, string>> {
  const errors: Partial<Record<F, string>> = {};
  for (const message of messages) {
    // "intervals.3: Overlaps..." belongs to the "intervals" field.
    const field = message.split(':')[0]?.split('.')[0]?.trim();
    if (field && Object.hasOwn(fieldMessages, field)) {
      errors[field as F] = fieldMessages[field as F];
    }
  }
  return errors;
}
