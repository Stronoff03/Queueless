import { io, type Socket } from 'socket.io-client';
import type { ClientToServerEvents, ServerToClientEvents } from '@queueless/shared';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export interface ApiClientConfig {
  baseUrl: string;
  getAccessToken?: () => string | null | Promise<string | null>;
  getRefreshToken?: () => string | null | Promise<string | null>;
  onTokensRefreshed?: (tokens: { accessToken: string; refreshToken: string }) => void | Promise<void>;
  onUnauthorized?: () => void | Promise<void>;
}

export class QueueLessApiClient {
  private refreshingPromise: Promise<string | null> | null = null;

  constructor(private readonly config: ApiClientConfig) {}

  async request<T>(
    path: string,
    init: RequestInit & { skipAuth?: boolean; extraHeaders?: Record<string, string> } = {},
  ): Promise<T> {
    const url = `${this.config.baseUrl.replace(/\/$/, '')}${path}`;
    const headers: Record<string, string> = {
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      ...(init.extraHeaders ?? {}),
    };

    if (!init.skipAuth && this.config.getAccessToken) {
      const token = await this.config.getAccessToken();
      if (token) headers['Authorization'] = `Bearer ${token}`;
    }

    const res = await fetch(url, {
      ...init,
      headers: { ...headers, ...(init.headers as Record<string, string> | undefined) },
      credentials: 'include',
    });

    if (res.status === 401 && !init.skipAuth && this.config.getRefreshToken) {
      const nextToken = await this.tryRefresh();
      if (nextToken) {
        headers['Authorization'] = `Bearer ${nextToken}`;
        const retryRes = await fetch(url, {
          ...init,
          headers: { ...headers, ...(init.headers as Record<string, string> | undefined) },
          credentials: 'include',
        });
        return this.parseResponse<T>(retryRes);
      }
      await this.config.onUnauthorized?.();
    }

    return this.parseResponse<T>(res);
  }

  private async tryRefresh(): Promise<string | null> {
    if (this.refreshingPromise) return this.refreshingPromise;
    this.refreshingPromise = (async () => {
      try {
        const refreshToken = await this.config.getRefreshToken?.();
        if (!refreshToken) return null;
        const res = await fetch(`${this.config.baseUrl.replace(/\/$/, '')}/api/auth/refresh`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refreshToken }),
          credentials: 'include',
        });
        if (!res.ok) return null;
        const data = (await res.json()) as { accessToken: string; refreshToken: string };
        await this.config.onTokensRefreshed?.(data);
        return data.accessToken;
      } catch {
        return null;
      } finally {
        this.refreshingPromise = null;
      }
    })();
    return this.refreshingPromise;
  }

  private async parseResponse<T>(res: Response): Promise<T> {
    if (res.status === 204) return undefined as T;
    const text = await res.text();
    let json: unknown = undefined;
    try {
      json = text ? JSON.parse(text) : undefined;
    } catch {
      json = { error: text };
    }
    if (!res.ok) {
      const errObj = json as { error?: string; message?: string; details?: unknown } | undefined;
      throw new ApiError(res.status, errObj?.error ?? errObj?.message ?? `HTTP ${res.status}`, errObj?.details);
    }
    return json as T;
  }

  get<T>(path: string, opts?: { skipAuth?: boolean; extraHeaders?: Record<string, string> }) {
    return this.request<T>(path, { method: 'GET', ...opts });
  }

  post<T>(path: string, body?: unknown, opts?: { skipAuth?: boolean; extraHeaders?: Record<string, string> }) {
    return this.request<T>(path, {
      method: 'POST',
      body: body !== undefined ? JSON.stringify(body) : undefined,
      ...opts,
    });
  }

  patch<T>(path: string, body?: unknown, opts?: { skipAuth?: boolean; extraHeaders?: Record<string, string> }) {
    return this.request<T>(path, {
      method: 'PATCH',
      body: body !== undefined ? JSON.stringify(body) : undefined,
      ...opts,
    });
  }

  delete<T>(path: string, opts?: { skipAuth?: boolean; extraHeaders?: Record<string, string> }) {
    return this.request<T>(path, { method: 'DELETE', ...opts });
  }
}

export type QueueLessSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

export function createQueueLessSocket(
  wsUrl: string,
  auth: { accessToken?: string; guestToken?: string; kioskToken?: string },
): QueueLessSocket {
  return io(wsUrl, {
    transports: ['websocket', 'polling'],
    auth,
    autoConnect: true,
    reconnection: true,
    reconnectionDelay: 1000,
  });
}
