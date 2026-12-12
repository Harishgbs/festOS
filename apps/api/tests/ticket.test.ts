import { describe, expect, it } from 'vitest';
import { generateTicketCode, slugifyTitle } from '../src/lib/ticket.js';

describe('ticket and slug helpers', () => {
  it('generates formatted unique ticket codes', () => {
    const codes = new Set<string>();
    for (let i = 0; i < 50; i++) {
      const code = generateTicketCode();
      expect(code).toMatch(/^FST-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{4}-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{4}$/);
      codes.add(code);
    }
    expect(codes.size).toBe(50);
  });

  it('creates clean URL slugs with random suffix', () => {
    const slug = slugifyTitle('  Spring Tech Fest 2026!!  ');
    expect(slug).toMatch(/^spring-tech-fest-2026-[0-9a-f]{6}$/);
  });
});
