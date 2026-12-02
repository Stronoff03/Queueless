import { describe, expect, it } from 'vitest';
import { generatePairingCode, hashPassword, slugify, verifyPassword } from '../lib/crypto.js';
import { signAccessToken, signGuestToken, signKioskToken, verifyAccessToken, verifyGuestToken, verifyKioskToken } from '../lib/jwt.js';

describe('API Security & Crypto Primitives', () => {
  it('hashes and verifies passwords with scrypt timingSafeEqual', async () => {
    const hash = await hashPassword('QueueLess2026!');
    expect(hash.startsWith('scrypt:')).toBe(true);
    expect(await verifyPassword('QueueLess2026!', hash)).toBe(true);
    expect(await verifyPassword('wrong-password', hash)).toBe(false);
  });

  it('signs and verifies access, guest, and kiosk tokens independently', () => {
    const access = signAccessToken({ sub: 'u1', email: 'a@b.com', role: 'BUSINESS_OWNER' });
    expect(verifyAccessToken(access).sub).toBe('u1');

    const guest = signGuestToken({ kind: 'guest_queue', entryId: 'e1', businessId: 'b1' });
    expect(verifyGuestToken(guest).entryId).toBe('e1');
    expect(() => verifyAccessToken(guest)).toThrow();

    const kiosk = signKioskToken({ kind: 'kiosk', deviceId: 'd1', businessId: 'b1', mode: 'TV_DISPLAY' });
    expect(verifyKioskToken(kiosk).mode).toBe('TV_DISPLAY');
    expect(() => verifyGuestToken(kiosk)).toThrow();
  });

  it('generates readable 6-char pairing codes and Turkish-safe slugs', () => {
    const code = generatePairingCode();
    expect(code).toMatch(/^[A-Z2-9]{6}$/);
    expect(slugify('Hafize Fırın & Pastane — Bostanlı')).toBe('hafize-firin-pastane-bostanli');
  });
});
