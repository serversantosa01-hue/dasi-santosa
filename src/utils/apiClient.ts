import type { UserRole } from '../types/school';

let inMemoryToken = '';
let adminReturnToken = '';

export function setAuthToken(token: string): void {
  inMemoryToken = token;
}

export function getAuthToken(): string {
  return inMemoryToken;
}

export function clearAuthToken(): void {
  inMemoryToken = '';
  adminReturnToken = '';
}

export function hasAdminReturnSession(): boolean {
  return Boolean(adminReturnToken);
}

export function restoreAdminSession(): boolean {
  if (!adminReturnToken) return false;
  inMemoryToken = adminReturnToken;
  adminReturnToken = '';
  return true;
}

export async function apiFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (inMemoryToken) {
    headers.set('Authorization', `Bearer ${inMemoryToken}`);
  }
  const response = await fetch(url, {
    ...options,
    headers,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const errMsg = (data as { error?: string }).error || `Permintaan gagal (${response.status})`;
    throw new Error(errMsg);
  }
  return data as T;
}

export async function loginWithRole(role: UserRole, username: string, password: string) {
  const res = await apiFetch<{ token: string; role: UserRole; username: string }>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ role, username, password }),
  });
  adminReturnToken = '';
  setAuthToken(res.token);
  return res;
}

export async function switchRoleSession(role: UserRole) {
  const previousToken = inMemoryToken;
  const res = await apiFetch<{ token: string; role: UserRole; username: string }>(
    '/api/auth/switch-role',
    {
      method: 'POST',
      body: JSON.stringify({ role }),
    }
  );
  if (previousToken && !adminReturnToken && role !== 'Admin') {
    adminReturnToken = previousToken;
  } else if (role === 'Admin') {
    adminReturnToken = '';
  }
  setAuthToken(res.token);
  return res;
}

export async function bootstrapAdmin(username: string, password: string) {
  const res = await apiFetch<{ token: string; role: UserRole; username: string }>('/api/auth/bootstrap', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  });
  adminReturnToken = '';
  setAuthToken(res.token);
  return res;
}
