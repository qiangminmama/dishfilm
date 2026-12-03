import { API_BASE_URL } from './config';
import type { ApiErrorBody } from './types';
import { prepareForUpload } from '../lib/prepareImage';
import { clearSession, ensureSession, getToken } from '../lib/session';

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
  /** Override the default 20 s timeout for slow AI calls. */
  timeoutMs?: number;
};

const REQUEST_TIMEOUT_MS = 20_000;
const UPLOAD_TIMEOUT_MS = 120_000;
/** Recognition and fridge scans are synchronous vision calls; production takes 45-95 s. */
const SLOW_REQUEST_TIMEOUT_MS = 240_000;

/** A stalled radio used to hang the whole screen forever, so every call is bounded. */
async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs: number): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

function networkError(error: unknown): ApiError {
  if (error instanceof Error && error.name === 'AbortError') {
    return new ApiError(
      0,
      'timeout',
      'The DishFilm server is taking too long to respond. Check your connection and try again.',
    );
  }
  return new ApiError(0, 'network', 'Cannot reach the DishFilm server. Check your connection and try again.');
}

/**
 * The stored token can go stale (for example after an account is deleted or the
 * server data is reset). Recover once by starting a fresh anonymous session
 * instead of leaving the app stuck on errors.
 */
let recovery: Promise<string> | null = null;

function recoverSession(): Promise<string> {
  if (!recovery) {
    recovery = clearSession()
      .then(() => ensureSession())
      .finally(() => {
        recovery = null;
      });
  }
  return recovery;
}

async function request<T>(path: string, opts: RequestOptions = {}, retry = true): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
  if (!opts.anonymous) {
    const token = await getToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  let res: Response;
  try {
    res = await fetchWithTimeout(
      `${API_BASE_URL}${path}`,
      {
        method: opts.method ?? 'GET',
        headers,
        body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
      },
      opts.timeoutMs ?? REQUEST_TIMEOUT_MS,
    );
  } catch (e) {
    throw networkError(e);
  }

  if (res.status === 401 && !opts.anonymous && retry) {
    await recoverSession();
    return request<T>(path, opts, false);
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
export async function uploadImage(uri: string, mime: string, retry = true): Promise<{ uploadId: string }> {
  const token = await getToken();

  const prepared = await prepareForUpload(uri, mime);

  let blob: Blob;
  try {
    blob = await (await fetch(prepared.uri)).blob();
  } catch {
    throw new ApiError(0, 'read_failed', 'Could not read that photo from this device. Please choose it again.');
  }

  let res: Response;
  try {
    res = await fetchWithTimeout(
      `${API_BASE_URL}/v1/uploads`,
      {
        method: 'POST',
        headers: {
          'Content-Type': prepared.mime,
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: blob,
      },
      UPLOAD_TIMEOUT_MS,
    );
  } catch (e) {
    throw networkError(e);
  }

  if (res.status === 401 && retry) {
    await recoverSession();
    return uploadImage(uri, mime, false);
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
  /** POST for synchronous AI work (recognition, fridge scan) that can take minutes. */
  postSlow: <T>(path: string, body?: Json, timeoutMs = SLOW_REQUEST_TIMEOUT_MS) =>
    request<T>(path, { method: 'POST', body: body ?? {}, timeoutMs }),
  /** POST without a bearer token, for the public recovery endpoint. */
  postPublic: <T>(path: string, body?: Json) =>
    request<T>(path, { method: 'POST', body: body ?? {}, anonymous: true }),
  put: <T>(path: string, body: Json) => request<T>(path, { method: 'PUT', body }),
  del: (path: string) => request<void>(path, { method: 'DELETE' }),
};
