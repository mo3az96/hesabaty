import axios, { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios';

import { ar } from '@/i18n/ar';

import { setOnline } from './offline/connection';

/** Same origin in development (Vite proxy) and in production, so the session cookie just works. */
export const http = axios.create({
  baseURL: '/api/v1',
  withCredentials: true,
  withXSRFToken: true,
  timeout: 20_000,
  headers: { Accept: 'application/json' },
});

export function fetchCsrfCookie() {
  return axios.get('/sanctum/csrf-cookie', { withCredentials: true });
}

let onUnauthenticated: () => void = () => {};

export function setUnauthenticatedHandler(handler: () => void) {
  onUnauthenticated = handler;
}

const arrived = (response: AxiosResponse) => {
  setOnline(true);
  return response;
};

http.interceptors.response.use(arrived, async (error: AxiosError) => {
  if (error.code !== AxiosError.ERR_CANCELED) setOnline(!!error.response);
  const config = error.config as (InternalAxiosRequestConfig & { retried?: boolean }) | undefined;

  // An expired CSRF token is refreshed once, then the request is repeated.
  if (error.response?.status === 419 && config && !config.retried) {
    config.retried = true;
    await fetchCsrfCookie();
    return http(config);
  }
  if (error.response?.status === 401) onUnauthenticated();

  throw error;
});

interface ErrorBody {
  message?: string;
  errors?: Record<string, string[]>;
}

export function errorBody(error: unknown): ErrorBody {
  const data: unknown = error instanceof AxiosError ? error.response?.data : undefined;
  return data && typeof data === 'object' ? data : {};
}

export function errorMessage(error: unknown): string {
  if (error instanceof AxiosError && !error.response) return ar.errors.network;
  const body = errorBody(error);
  const status = error instanceof AxiosError ? (error.response?.status ?? 0) : 0;
  // A server failure may carry an English message meant for nobody.
  if (status >= 500) return ar.errors.generic;

  return Object.values(body.errors ?? {})[0]?.[0] ?? body.message ?? ar.errors.generic;
}
