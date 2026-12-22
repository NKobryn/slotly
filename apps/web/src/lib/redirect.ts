/**
 * Only same-site paths are allowed after sign in. Without this check,
 * /login?next=https://evil.example would send users to another site (open redirect).
 */
export function safeRedirectPath(
  value: FormDataEntryValue | string | null | undefined,
  fallback = '/',
): string {
  if (typeof value !== 'string') {
    return fallback;
  }
  // "//evil.example" and "/\evil.example" are treated by browsers as other hosts.
  if (
    !value.startsWith('/') ||
    value.startsWith('//') ||
    value.startsWith('/\\')
  ) {
    return fallback;
  }
  return value;
}

/** Where to go after signing in when no page asked for it. */
export function homeFor(role: string): string {
  return role === 'MASTER' ? '/dashboard' : '/';
}
