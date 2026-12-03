import { QueueLessApiClient } from '@queueless/api-client';

export const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
export const WS_URL = process.env.NEXT_PUBLIC_WS_URL || API_URL;

const ACCESS_KEY = 'ql_access_token';
const REFRESH_KEY = 'ql_refresh_token';

export function getStoredAccessToken(): string | null {
  if (typeof window === 'undefined') return null;
  return window.localStorage.getItem(ACCESS_KEY);
}

export function getStoredRefreshToken(): string | null {
  if (typeof window === 'undefined') return null;
  return window.localStorage.getItem(REFRESH_KEY);
}

export function setStoredTokens(accessToken: string, refreshToken: string) {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(ACCESS_KEY, accessToken);
  window.localStorage.setItem(REFRESH_KEY, refreshToken);
}

export function clearStoredTokens() {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(ACCESS_KEY);
  window.localStorage.removeItem(REFRESH_KEY);
}

export const api = new QueueLessApiClient({
  baseUrl: API_URL,
  getAccessToken: getStoredAccessToken,
  getRefreshToken: getStoredRefreshToken,
  onTokensRefreshed: ({ accessToken, refreshToken }) => {
    setStoredTokens(accessToken, refreshToken);
  },
  onUnauthorized: () => {
    clearStoredTokens();
  },
});

export function formatWaitDuration(seconds: number): string {
  if (seconds <= 0) return 'Sıra sizde';
  const mins = Math.max(1, Math.round(seconds / 60));
  if (mins < 60) return `~${mins} dk`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m > 0 ? `~${h} sa ${m} dk` : `~${h} sa`;
}

export function formatCurrency(amount: number): string {
  // tr-TR prints "₺1.234,50" with the sign glued to the number; add a non-breaking
  // space after it ("₺ 1.234,50") so the symbol reads apart but never wraps alone.
  return new Intl.NumberFormat('tr-TR', {
    style: 'currency',
    currency: 'TRY',
    minimumFractionDigits: 2,
  })
    .formatToParts(amount)
    .map((part) => (part.type === 'currency' ? `${part.value} ` : part.value))
    .join('');
}
