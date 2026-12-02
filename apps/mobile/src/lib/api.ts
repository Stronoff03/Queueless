import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { QueueLessApiClient } from '@queueless/api-client';

const DEFAULT_HOST = Platform.OS === 'android' ? 'http://10.0.2.2:4000' : 'http://localhost:4000';
export const API_URL = process.env.EXPO_PUBLIC_API_URL || DEFAULT_HOST;
export const WS_URL = process.env.EXPO_PUBLIC_WS_URL || API_URL;

const ACCESS_KEY = 'ql_mobile_access';
const REFRESH_KEY = 'ql_mobile_refresh';

export async function getAccessToken(): Promise<string | null> {
  return SecureStore.getItemAsync(ACCESS_KEY);
}

export async function getRefreshToken(): Promise<string | null> {
  return SecureStore.getItemAsync(REFRESH_KEY);
}

export async function saveTokens(accessToken: string, refreshToken: string) {
  await Promise.all([
    SecureStore.setItemAsync(ACCESS_KEY, accessToken),
    SecureStore.setItemAsync(REFRESH_KEY, refreshToken),
  ]);
}

export async function clearTokens() {
  await Promise.all([
    SecureStore.deleteItemAsync(ACCESS_KEY),
    SecureStore.deleteItemAsync(REFRESH_KEY),
  ]);
}

export const mobileApi = new QueueLessApiClient({
  baseUrl: API_URL,
  getAccessToken,
  getRefreshToken,
  onTokensRefreshed: async ({ accessToken, refreshToken }) => {
    await saveTokens(accessToken, refreshToken);
  },
  onUnauthorized: async () => {
    await clearTokens();
  },
});

export function formatWaitMin(seconds: number): string {
  if (seconds <= 0) return 'Sıra sizde';
  return `~${Math.max(1, Math.round(seconds / 60))} dk`;
}
