import type { Track } from '../types/music';
import { apiUrl } from '../utils/api';

export interface AuthUser {
  id: string;
  name: string;
  username?: string;
  email: string;
  avatarColor: string;
  avatarUrl?: string;
  bannerUrl?: string;
  status?: string;
  bio?: string;
  telegram?: string;
  discord?: string;
  profileLayout?: string;
  nickFont?: string;
  nickEffect?: string;
  isAdmin: boolean;
  isPlus?: boolean;
  plusExpiresAt?: string | null;
  createdAt: string;
}

export interface AdminUserRow extends AuthUser {
  likesCount: number;
  recentCount: number;
}

export interface AdminOverview {
  stats: {
    usersCount: number;
    activeSessions: number;
    totalLikes: number;
    totalRecent: number;
  };
  users: AdminUserRow[];
}

export interface SyncedUserData {
  likes: Track[];
  recent: Track[];
  settings: Record<string, unknown>;
}

const TOKEN_KEY = 'flamed_auth_token';

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null, remember = true): void {
  try {
    if (token) {
      if (remember) {
        localStorage.setItem(TOKEN_KEY, token);
        sessionStorage.removeItem(TOKEN_KEY);
      } else {
        sessionStorage.setItem(TOKEN_KEY, token);
        localStorage.removeItem(TOKEN_KEY);
      }
    } else {
      localStorage.removeItem(TOKEN_KEY);
      sessionStorage.removeItem(TOKEN_KEY);
    }
  } catch {
    // ignore
  }
}

async function authRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(apiUrl(path), { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `Ошибка (${res.status})`);
  }
  return data as T;
}

export async function registerAccount(
  email: string,
  password: string,
  confirmPassword: string,
  remember = true
): Promise<{ token: string; user: AuthUser; data: SyncedUserData }> {
  const result = await authRequest<{ token: string; user: AuthUser; data: SyncedUserData }>(
    '/api/auth/register',
    {
      method: 'POST',
      body: JSON.stringify({ email, password, confirmPassword }),
    }
  );
  setStoredToken(result.token, remember);
  return result;
}

export async function loginAccount(
  email: string,
  password: string,
  remember = true
): Promise<{ token: string; user: AuthUser; data: SyncedUserData }> {
  const result = await authRequest<{ token: string; user: AuthUser; data: SyncedUserData }>(
    '/api/auth/login',
    {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }
  );
  setStoredToken(result.token, remember);
  return result;
}

export async function logoutAccount(): Promise<void> {
  try {
    await authRequest('/api/auth/logout', { method: 'POST' });
  } catch {
    // ignore network error on logout
  }
  setStoredToken(null);
}

export async function fetchCurrentUser(): Promise<{ user: AuthUser; data: SyncedUserData } | null> {
  if (!getStoredToken()) return null;
  try {
    return await authRequest<{ user: AuthUser; data: SyncedUserData }>('/api/auth/me');
  } catch {
    setStoredToken(null);
    return null;
  }
}

export async function syncUserData(payload: {
  likes?: Track[];
  recent?: Track[];
  settings?: Record<string, unknown>;
  name?: string;
}): Promise<{ ok: boolean; user: AuthUser }> {
  return authRequest<{ ok: boolean; user: AuthUser }>('/api/user/data', {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export async function fetchAdminOverview(): Promise<AdminOverview> {
  return authRequest<AdminOverview>('/api/admin/overview');
}

export async function deleteAdminUser(userId: string): Promise<void> {
  await authRequest(`/api/admin/users/${encodeURIComponent(userId)}`, {
    method: 'DELETE',
  });
}

export async function updateUserProfile(payload: {
  name?: string;
  username?: string;
  status?: string;
  bio?: string;
  telegram?: string;
  discord?: string;
  avatarColor?: string;
  avatarUrl?: string;
  bannerUrl?: string;
  profileLayout?: string;
  nickFont?: string;
  nickEffect?: string;
}): Promise<{ ok: boolean; user: AuthUser }> {
  return authRequest<{ ok: boolean; user: AuthUser }>('/api/user/profile', {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export interface PlusKeyEntry {
  id: string;
  code: string;
  days: number;
  createdBy?: string;
  createdAt: string;
  usedBy?: string | null;
  usedAt?: string | null;
}

export async function redeemPlusKey(
  code: string
): Promise<{ ok: boolean; daysAdded: number; user: AuthUser }> {
  return authRequest<{ ok: boolean; daysAdded: number; user: AuthUser }>(
    '/api/user/plus/redeem',
    {
      method: 'POST',
      body: JSON.stringify({ code }),
    }
  );
}

export async function fetchAdminPlusKeys(): Promise<{ keys: PlusKeyEntry[] }> {
  return authRequest<{ keys: PlusKeyEntry[] }>('/api/admin/plus-keys');
}

export async function createAdminPlusKey(days: number): Promise<{ ok: boolean; key: PlusKeyEntry }> {
  return authRequest<{ ok: boolean; key: PlusKeyEntry }>('/api/admin/plus-keys', {
    method: 'POST',
    body: JSON.stringify({ days }),
  });
}

export async function toggleUserPlusAdmin(userId: string): Promise<{ ok: boolean; user: AuthUser }> {
  return authRequest<{ ok: boolean; user: AuthUser }>(
    `/api/admin/users/${encodeURIComponent(userId)}/toggle-plus`,
    { method: 'POST' }
  );
}

export async function deleteAdminPlusKey(keyId: string): Promise<void> {
  await authRequest(`/api/admin/plus-keys/${encodeURIComponent(keyId)}`, {
    method: 'DELETE',
  });
}

export async function clearAdminChat(): Promise<void> {
  await authRequest('/api/admin/chat', { method: 'DELETE' });
}

export async function toggleUserPlus(active: boolean): Promise<{ ok: boolean; user: AuthUser }> {
  return authRequest<{ ok: boolean; user: AuthUser }>('/api/user/plus', {
    method: 'POST',
    body: JSON.stringify({ active }),
  });
}

export async function toggleAdminRole(userId: string): Promise<{ ok: boolean; user: AuthUser }> {
  return authRequest<{ ok: boolean; user: AuthUser }>(
    `/api/admin/users/${encodeURIComponent(userId)}/toggle-admin`,
    { method: 'POST' }
  );
}

export interface ListenerRow {
  id: string;
  name: string;
  email: string;
  avatarColor: string;
  avatarUrl?: string;
  isAdmin: boolean;
  isPlus?: boolean;
  plays: number;
  likes: number;
}

export interface ChatMessage {
  id: string;
  userId?: string;
  author: string;
  avatarColor: string;
  text: string;
  createdAt: string;
}

export async function fetchSocialOverview(): Promise<{
  listeners: ListenerRow[];
  messages: ChatMessage[];
}> {
  return authRequest('/api/social/overview');
}

export async function fetchPublicProfile(userId: string): Promise<{
  user: AuthUser;
  likes: Track[];
  recent: Track[];
}> {
  return authRequest(`/api/users/${encodeURIComponent(userId)}/public`);
}

export async function sendChatMessage(text: string): Promise<{ message: ChatMessage }> {
  return authRequest('/api/social/chat', {
    method: 'POST',
    body: JSON.stringify({ text }),
  });
}
