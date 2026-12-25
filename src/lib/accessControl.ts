export const ADMIN_EMAIL = 'sedirotomotiv42@gmail.com';
export const ALLOWED_EMAIL_MAX_LEN = 200;
export const ALLOWED_NOTE_MAX_LEN = 120;
export const EMAIL_PATTERN = /^[^/\s@]+@[^/\s@]+\.[^/\s@]+$/;

export function normalizeEmail(raw: string | null | undefined): string {
  return String(raw ?? '').trim().toLowerCase();
}

export function isValidEmail(raw: string | null | undefined): boolean {
  const email = normalizeEmail(raw);
  return (
    email.length >= 3 &&
    email.length <= ALLOWED_EMAIL_MAX_LEN &&
    EMAIL_PATTERN.test(email)
  );
}

export function isAdminEmail(raw: string | null | undefined): boolean {
  return normalizeEmail(raw) === ADMIN_EMAIL;
}

export function sanitizeAccessNote(raw: string | null | undefined): string {
  return String(raw ?? '').trim().slice(0, ALLOWED_NOTE_MAX_LEN);
}
