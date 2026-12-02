import jwt, { type SignOptions } from 'jsonwebtoken';
import { env } from '../config/env.js';
import type { UserRole } from '@queueless/shared';

export interface AccessTokenPayload {
  sub: string;
  role: UserRole;
  email: string;
}

export interface GuestTokenPayload {
  kind: 'guest_queue' | 'guest_appointment';
  entryId: string;
  businessId: string;
}

export interface KioskTokenPayload {
  kind: 'kiosk';
  deviceId: string;
  businessId: string;
  mode: 'TV_DISPLAY' | 'SELF_CHECKIN';
}

export function signAccessToken(payload: AccessTokenPayload): string {
  return jwt.sign(payload, env.JWT_ACCESS_SECRET, {
    expiresIn: env.JWT_ACCESS_EXPIRES_IN as SignOptions['expiresIn'],
  });
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  return jwt.verify(token, env.JWT_ACCESS_SECRET) as AccessTokenPayload;
}

export function signGuestToken(payload: GuestTokenPayload): string {
  return jwt.sign(payload, env.GUEST_TOKEN_SECRET, { expiresIn: '24h' });
}

export function verifyGuestToken(token: string): GuestTokenPayload {
  return jwt.verify(token, env.GUEST_TOKEN_SECRET) as GuestTokenPayload;
}

export function signKioskToken(payload: KioskTokenPayload): string {
  return jwt.sign(payload, env.KIOSK_TOKEN_SECRET, { expiresIn: '180d' });
}

export function verifyKioskToken(token: string): KioskTokenPayload {
  return jwt.verify(token, env.KIOSK_TOKEN_SECRET) as KioskTokenPayload;
}
