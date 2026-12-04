import { API_BASE_URL } from '@/constants';
import type { ApiResponse } from '@/types';

let accessToken: string | null = null;

export function setAccessToken(token: string): void { accessToken = token; }
export function clearAccessToken(): void { accessToken = null; }
export function getAccessToken(): string | null { return accessToken; }

export class ApiRequestError extends Error {
  public readonly code: string;
  public readonly status: number;

  constructor(message: string, code: string, status: number) {
    super(message);
    this.name = 'ApiRequestError';
    this.code = code;
    this.status = status;
  }
}

interface RequestOptions {
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  path: string;
  body?: object | FormData;
  requiresAuth?: boolean;
}

type RefreshPayload = {
  accessToken: string;
  user: { id: string; email: string; name: string; isAdmin: boolean };
};

let refreshPromise: Promise<RefreshPayload> | null = null;

export function refreshSession(): Promise<RefreshPayload> {
  if (!refreshPromise) {
    refreshPromise = (async () => {
      const response = await fetch(`${API_BASE_URL}/api/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
      });
      const data = await response.json().catch(() => null) as ApiResponse<RefreshPayload> | null;

      if (!response.ok || !data || !data.success) {
        const code = data && !data.success ? data.error.code : 'ERR_HTTP_REQUEST_FAILED';
        const message = data && !data.success
          ? data.error.message
          : 'The server could not restore your session. Please try again.';
        if (response.status === 401 || code === 'ERR_AUTH_REFRESH_FAILED') {
          clearAccessToken();
        }
        throw new ApiRequestError(message, code, response.status);
      }

      setAccessToken(data.data.accessToken);
      return data.data;
    })().finally(() => {
      refreshPromise = null;
    });
  }
  return refreshPromise;
}

async function authorizedFetch(path: string, init: RequestInit, requiresAuth: boolean): Promise<Response> {
  const headers = new Headers(init.headers);
  if (requiresAuth && accessToken) headers.set('Authorization', `Bearer ${accessToken}`);
  let response = await fetch(`${API_BASE_URL}${path}`, { ...init, headers, credentials: 'include' });

  if (response.status === 401 && requiresAuth && accessToken) {
    const session = await refreshSession();
    headers.set('Authorization', `Bearer ${session.accessToken}`);
    response = await fetch(`${API_BASE_URL}${path}`, { ...init, headers, credentials: 'include' });
  }
  return response;
}

export async function apiRequest<T>(options: RequestOptions): Promise<T> {
  const { method, path, body, requiresAuth = true } = options;
  const headers: Record<string, string> = {};
  let fetchBody: BodyInit | undefined;
  if (body instanceof FormData) fetchBody = body;
  else if (body) { headers['Content-Type'] = 'application/json'; fetchBody = JSON.stringify(body); }

  const response = await authorizedFetch(path, { method, headers, body: fetchBody }, requiresAuth);
  const data = await response.json().catch(() => null) as ApiResponse<unknown> | null;

  if (!response.ok) {
    const message = data && !data.success
      ? data.error.message
      : 'The server could not complete your request. Please try again.';
    const code = data && !data.success ? data.error.code : 'ERR_HTTP_REQUEST_FAILED';
    throw new ApiRequestError(message, code, response.status);
  }

  return data as T;
}

export async function apiBinaryRequest(path: string): Promise<Blob> {
  const response = await authorizedFetch(path, { method: 'GET' }, true);
  if (!response.ok) {
    const error = await response.json().catch(() => null);
    throw new Error(error?.error?.message || 'Failed to retrieve document.');
  }
  return response.blob();
}
