import { firebaseRegister, firebaseSignIn } from './firebaseAuth';
import type {
  AdminOverview,
  AdminUserRecord,
  AspectRatio,
  AuthUser,
  BackendHealth,
  ContactMessageRecord,
  GenerationHistoryEntry,
  ThumbnailStyle,
  UserRole,
  UserStatus,
} from '../types';
import { isAllowedBackendUrl, normalizeBackendUrl } from './analytics';

/**
 * Typed client for the optional ThumbCraft secure backend (`backend/server.mjs`).
 *
 * Security notes:
 * - Session tokens are ALWAYS passed via `Authorization: Bearer <token>` from React memory.
 * - Tokens, user roles, and administrator permissions are NEVER stored in localStorage.
 * - Only the target HTTPS/localhost backend base URL is persisted in localStorage.
 */
export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function requestJson<T>(
  baseUrl: string,
  path: string,
  options: {
    method?: string;
    token?: string | null;
    body?: unknown;
  } = {}
): Promise<T> {
  const cleanBase = normalizeBackendUrl(baseUrl);
  if (!isAllowedBackendUrl(cleanBase)) {
    throw new ApiError('Backend URL must use HTTPS (or http://localhost for local testing).', 400);
  }

  const headers: Record<string, string> = {};
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }

  const res = await fetch(`${cleanBase}${path}`, {
    method: options.method ?? 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const payload = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) {
    throw new ApiError(payload.error || `Request failed (${res.status})`, res.status);
  }
  return payload;
}

export function fetchBackendHealth(baseUrl: string): Promise<BackendHealth> {
  return requestJson<BackendHealth>(baseUrl, '/api/health');
}

export async function loginRequest(
  baseUrl: string,
  email: string,
  password: string
): Promise<{ token: string; user: AuthUser }> {
  const token = await firebaseSignIn(email, password);
  return { token, ...(await fetchMeRequest(baseUrl, token)) };
}

export async function registerRequest(
  baseUrl: string,
  name: string,
  email: string,
  password: string
): Promise<{ token: string; user: AuthUser }> {
  const token = await firebaseRegister(name, email, password);
  return { token, ...(await fetchMeRequest(baseUrl, token)) };
}

export function setupInitialAdminRequest(
  baseUrl: string,
  name: string,
  email: string,
  password: string
): Promise<{ token: string; user: AuthUser }> {
  return requestJson(baseUrl, '/api/auth/setup-admin', {
    method: 'POST',
    body: { name, email, password },
  });
}

export function logoutRequest(baseUrl: string, token: string): Promise<{ ok: boolean }> {
  return requestJson(baseUrl, '/api/auth/logout', { method: 'POST', token });
}

export function fetchMeRequest(baseUrl: string, token: string): Promise<{ user: AuthUser }> {
  return requestJson(baseUrl, '/api/auth/me', { token });
}

export function logGenerationRequest(
  baseUrl: string,
  token: string,
  payload: {
    prompt: string;
    style: ThumbnailStyle;
    aspectRatio: AspectRatio;
    status: 'success' | 'failed';
    source: 'local' | 'proxy' | 'export';
  }
): Promise<{ entry: GenerationHistoryEntry }> {
  return requestJson(baseUrl, '/api/generations', {
    method: 'POST',
    token,
    body: payload,
  });
}

export function fetchMyHistoryRequest(
  baseUrl: string,
  token: string
): Promise<{ history: GenerationHistoryEntry[] }> {
  return requestJson(baseUrl, '/api/generations/mine', { token });
}

export function submitContactRequest(
  baseUrl: string,
  payload: { name: string; email: string; subject: string; message: string }
): Promise<{ ok: boolean; id: string }> {
  return requestJson(baseUrl, '/api/contact', {
    method: 'POST',
    body: payload,
  });
}

export function fetchAdminOverview(baseUrl: string, token: string): Promise<AdminOverview> {
  return requestJson(baseUrl, '/api/admin/overview', { token });
}

export function fetchAdminUsers(
  baseUrl: string,
  token: string,
  params: { q?: string; role?: string; status?: string } = {}
): Promise<{ users: AdminUserRecord[] }> {
  const qs = new URLSearchParams();
  if (params.q?.trim()) qs.set('q', params.q.trim());
  if (params.role && params.role !== 'all') qs.set('role', params.role);
  if (params.status && params.status !== 'all') qs.set('status', params.status);
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return requestJson(baseUrl, `/api/admin/users${suffix}`, { token });
}

export function updateAdminUser(
  baseUrl: string,
  token: string,
  userId: string,
  patch: { role?: UserRole; status?: UserStatus }
): Promise<{ user: AdminUserRecord }> {
  return requestJson(baseUrl, `/api/admin/users/${encodeURIComponent(userId)}`, {
    method: 'PATCH',
    token,
    body: patch,
  });
}

export function deleteAdminUser(
  baseUrl: string,
  token: string,
  userId: string
): Promise<{ ok: boolean }> {
  return requestJson(baseUrl, `/api/admin/users/${encodeURIComponent(userId)}`, {
    method: 'DELETE',
    token,
  });
}

export function fetchAdminMessages(
  baseUrl: string,
  token: string
): Promise<{ messages: ContactMessageRecord[] }> {
  return requestJson(baseUrl, '/api/admin/contact-messages', { token });
}
