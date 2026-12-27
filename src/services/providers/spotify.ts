import type { RemotePlaylist, Track } from '../../types/music';
import { apiUrl } from '../../utils/api';

export const DEFAULT_SPOTIFY_CLIENT_ID = '7e60c247e7c14558b64ca859f6b38569';

const STORAGE_KEYS = {
  verifier: 'flamed_sp_pkce_verifier',
  accessToken: 'flamed_sp_access_token',
  refreshToken: 'flamed_sp_refresh_token',
  expiresAt: 'flamed_sp_expires_at',
};

const SCOPES = [
  'user-read-private',
  'user-read-email',
  'user-library-read',
  'user-top-read',
  'playlist-read-private',
].join(' ');

export interface SpotifyProfile {
  id: string;
  display_name: string;
  email?: string;
  product?: string;
  images?: Array<{ url: string }>;
}

export function getSpotifyRedirectUri(): string {
  return `${window.location.origin}/callback/spotify`;
}

function generateRandomString(length: number): string {
  const possible = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  const values = crypto.getRandomValues(new Uint8Array(length));
  return Array.from(values, (v) => possible[v % possible.length]).join('');
}

async function sha256(plain: string): Promise<ArrayBuffer> {
  const encoder = new TextEncoder();
  return crypto.subtle.digest('SHA-256', encoder.encode(plain));
}

function base64UrlEncode(buffer: ArrayBuffer): string {
  return btoa(String.fromCharCode(...new Uint8Array(buffer)))
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

export function isSpotifyConnected(): boolean {
  const token = localStorage.getItem(STORAGE_KEYS.accessToken);
  const refresh = localStorage.getItem(STORAGE_KEYS.refreshToken);
  return Boolean(token || refresh);
}

export function disconnectSpotify(): void {
  localStorage.removeItem(STORAGE_KEYS.accessToken);
  localStorage.removeItem(STORAGE_KEYS.refreshToken);
  localStorage.removeItem(STORAGE_KEYS.expiresAt);
  localStorage.removeItem(STORAGE_KEYS.verifier);
}

export async function startSpotifyLogin(clientId: string): Promise<void> {
  const verifier = generateRandomString(64);
  const hashed = await sha256(verifier);
  const challenge = base64UrlEncode(hashed);

  localStorage.setItem(STORAGE_KEYS.verifier, verifier);

  const authUrl = new URL('https://accounts.spotify.com/authorize');
  authUrl.search = new URLSearchParams({
    response_type: 'code',
    client_id: clientId.trim(),
    scope: SCOPES,
    code_challenge_method: 'S256',
    code_challenge: challenge,
    redirect_uri: getSpotifyRedirectUri(),
  }).toString();

  window.location.href = authUrl.toString();
}

export async function handleSpotifyCallback(clientId: string): Promise<boolean> {
  const params = new URLSearchParams(window.location.search);
  const code = params.get('code');
  const error = params.get('error');

  if (error) {
    window.history.replaceState({}, document.title, '/');
    throw new Error(`Spotify авторизация отменена: ${error}`);
  }
  if (!code) return false;

  const verifier = localStorage.getItem(STORAGE_KEYS.verifier);
  if (!verifier) {
    window.history.replaceState({}, document.title, '/');
    throw new Error('Не найден PKCE verifier. Попробуйте войти в Spotify снова.');
  }

  const res = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: clientId.trim(),
      grant_type: 'authorization_code',
      code,
      redirect_uri: getSpotifyRedirectUri(),
      code_verifier: verifier,
    }),
  });

  const data = await res.json().catch(() => ({}));
  window.history.replaceState({}, document.title, '/');

  if (!res.ok || !data.access_token) {
    throw new Error(data.error_description || data.error || 'Не удалось получить токен Spotify');
  }

  localStorage.setItem(STORAGE_KEYS.accessToken, data.access_token);
  if (data.refresh_token) localStorage.setItem(STORAGE_KEYS.refreshToken, data.refresh_token);
  localStorage.setItem(
    STORAGE_KEYS.expiresAt,
    String(Date.now() + Number(data.expires_in || 3600) * 1000 - 30_000)
  );
  localStorage.removeItem(STORAGE_KEYS.verifier);
  return true;
}

async function getValidAccessToken(clientId: string): Promise<string | null> {
  const accessToken = localStorage.getItem(STORAGE_KEYS.accessToken);
  const expiresAt = Number(localStorage.getItem(STORAGE_KEYS.expiresAt) || 0);
  if (accessToken && Date.now() < expiresAt) return accessToken;

  const refreshToken = localStorage.getItem(STORAGE_KEYS.refreshToken);
  if (!refreshToken) return null;

  const res = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'refresh_token',
      refresh_token: refreshToken,
      client_id: clientId.trim(),
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.access_token) {
    disconnectSpotify();
    return null;
  }

  localStorage.setItem(STORAGE_KEYS.accessToken, data.access_token);
  if (data.refresh_token) localStorage.setItem(STORAGE_KEYS.refreshToken, data.refresh_token);
  localStorage.setItem(
    STORAGE_KEYS.expiresAt,
    String(Date.now() + Number(data.expires_in || 3600) * 1000 - 30_000)
  );
  return data.access_token;
}

async function spotifyFetch<T>(endpoint: string, clientId: string): Promise<T> {
  const token = await getValidAccessToken(clientId);
  if (!token) throw new Error('Войдите в Spotify во вкладке «Настройки»');
  const res = await fetch(`https://api.spotify.com/v1${endpoint}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error?.message || `Spotify API ошибка (${res.status})`);
  }
  return data as T;
}

interface RawSpotifyTrack {
  id: string;
  name: string;
  duration_ms: number;
  preview_url?: string | null;
  external_urls?: { spotify?: string };
  artists?: Array<{ name: string }>;
  album?: { images?: Array<{ url: string }> };
}

function normalizeSpotifyTrack(raw: RawSpotifyTrack): Track {
  return {
    id: `sp_${raw.id}`,
    nativeId: raw.id,
    provider: 'spotify',
    title: raw.name || 'Без названия',
    artist: raw.artists?.map((a) => a.name).join(', ') || 'Spotify Artist',
    artwork: raw.album?.images?.[0]?.url || raw.album?.images?.[1]?.url || null,
    durationMs: Number(raw.duration_ms || 0),
    permalinkUrl: raw.external_urls?.spotify || null,
    streamInfo: raw.preview_url
      ? {
          protocol: 'local',
          directUrl: raw.preview_url,
          mimeType: 'audio/mpeg',
          snipped: true,
        }
      : null,
  };
}

export async function getSpotifyProfile(clientId: string): Promise<SpotifyProfile | null> {
  if (!isSpotifyConnected()) return null;
  try {
    return await spotifyFetch<SpotifyProfile>('/me', clientId);
  } catch {
    return null;
  }
}

export async function searchSpotify(query: string, _clientId: string, limit = 20): Promise<Track[]> {
  if (!query.trim()) return [];
  const res = await fetch(
    apiUrl(`/api/spotify/search?q=${encodeURIComponent(query.trim())}&limit=${limit}`)
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `Spotify поиск ошибка (${res.status})`);
  }
  return (data as { tracks?: Track[] }).tracks || [];
}

export async function searchSpotifyPlaylists(query: string, limit = 16): Promise<RemotePlaylist[]> {
  if (!query.trim()) return [];
  const res = await fetch(
    apiUrl(`/api/spotify/playlists?q=${encodeURIComponent(query.trim())}&limit=${limit}`)
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok) return [];
  return (data as { playlists?: RemotePlaylist[] }).playlists || [];
}

export async function getSpotifyPlaylistTracks(playlistId: string): Promise<Track[]> {
  const res = await fetch(
    apiUrl(`/api/spotify/playlist/${encodeURIComponent(playlistId)}/tracks`)
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok) return [];
  return (data as { tracks?: Track[] }).tracks || [];
}

export async function getSpotifySavedTracks(clientId: string, limit = 20): Promise<Track[]> {
  const data = await spotifyFetch<{ items?: Array<{ track: RawSpotifyTrack }> }>(
    `/me/tracks?limit=${limit}`,
    clientId
  );
  return (data.items || [])
    .map((item) => item.track)
    .filter(Boolean)
    .map(normalizeSpotifyTrack);
}

export const SPOTIFY_SETUP_STEPS = [
  'Открой Spotify Developer Dashboard → своё приложение',
  'В разделе Redirect URIs добавь адрес ниже и сохрани',
  'Нажми «Подключить Spotify» для входа через OAuth PKCE',
];
