export function normalizePhoneDigits(phone: string): string {
  return phone.replace(/\D/g, '');
}

export function isValidPhoneNumber(phone: string): boolean {
  return /^\d{10}$/.test(normalizePhoneDigits(phone));
}

export function getPhoneValidationErrorMessage(): string {
  return 'Please enter a valid 10-digit phone number.';
}
