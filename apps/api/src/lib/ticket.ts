import { randomBytes } from 'node:crypto';

const CODE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

export function generateTicketCode(): string {
  const bytes = randomBytes(8);
  let raw = '';
  for (let i = 0; i < 8; i++) {
    const byte = bytes[i] ?? 0;
    raw += CODE_ALPHABET[byte % CODE_ALPHABET.length];
  }
  return `FST-${raw.slice(0, 4)}-${raw.slice(4, 8)}`;
}

export function slugifyTitle(title: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  const suffix = randomBytes(3).toString('hex');
  return `${base || 'event'}-${suffix}`;
}
