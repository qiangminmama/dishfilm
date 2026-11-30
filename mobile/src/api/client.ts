import { API_BASE_URL } from './config';
import type { ApiErrorBody } from './types';
import { getToken } from '../lib/session';

/** Error thrown for any non-2xx response. `code` is the backend error code, e.g. "quota_exceeded". */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: string[];

  constructor(status: number, code: string, message: string, details: string[] = []) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

type Json = Record<string, unknown> | unknown[];

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  body?: Json;
  /** Skip the bearer token (used for the anonymous login call). */
  anonymous?: boolean;
};

async function request<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
  if (!opts.anonymous) {
    const token = await getToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, {
      method: opts.method ?? 'GET',
      headers,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    });
  } catch {
    throw new ApiError(0, 'network', 'Cannot reach the DishFilm server. Check your connection.');
  }

  if (res.status === 204) return undefined as T;

  const text = await res.text();
  const data = text ? safeParse(text) : undefined;

  if (!res.ok) {
    const err = (data as ApiErrorBody | undefined)?.error;
    throw new ApiError(
      res.status,
      err?.code ?? `http_${res.status}`,
      err?.message ?? `Request failed (${res.status})`,
      err?.details ?? [],
    );
  }
  return data as T;
}

function safeParse(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

/** Uploads one image as a raw body (the backend sniffs the bytes against Content-Type). */
export async function uploadImage(uri: string, mime: string): Promise<{ uploadId: string }> {
  const token = await getToken();
  const file = await fetch(uri);
  const blob = await file.blob();

  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}/v1/uploads`, {
      method: 'POST',
      headers: {
        'Content-Type': mime,
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: blob,
    });
  } catch {
    throw new ApiError(0, 'network', 'Cannot reach the DishFilm server. Check your connection.');
  }
  const data = (await res.json().catch(() => undefined)) as
    | { uploadId: string }
    | ApiErrorBody
    | undefined;
  if (!res.ok) {
    const err = (data as ApiErrorBody | undefined)?.error;
    throw new ApiError(res.status, err?.code ?? 'upload_failed', err?.message ?? 'Upload failed');
  }
  return data as { uploadId: string };
}

export const api = {
  get: <T>(path: string) => request<T>(path),
  post: <T>(path: string, body?: Json) => request<T>(path, { method: 'POST', body: body ?? {} }),
  /** POST without a bearer token, for the public recovery endpoint. */
  postPublic: <T>(path: string, body?: Json) =>
    request<T>(path, { method: 'POST', body: body ?? {}, anonymous: true }),
  put: <T>(path: string, body: Json) => request<T>(path, { method: 'PUT', body }),
  del: (path: string) => request<void>(path, { method: 'DELETE' }),
};
