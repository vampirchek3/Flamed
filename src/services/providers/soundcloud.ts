import type { RemotePlaylist, Track } from '../../types/music';
import { apiUrl } from '../../utils/api';

export const DEFAULT_SOUNDCLOUD_CLIENT_ID = 'QhVEWrrJKvW4uSU5u5EoI0FTXYUGzy5k';

function headers(clientId?: string): HeadersInit {
  const h: Record<string, string> = {};
  if (clientId && clientId.trim()) {
    h['X-SoundCloud-Client-Id'] = clientId.trim();
  }
  return h;
}

async function fetchJson<T>(url: string, clientId?: string): Promise<T> {
  const res = await fetch(apiUrl(url), { headers: headers(clientId) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `Ошибка запроса (${res.status})`);
  }
  return data as T;
}

export async function verifySoundCloudClientId(clientId: string): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetchJson<{ ok: boolean; valid: boolean }>(
      '/api/soundcloud/verify',
      clientId
    );
    return { ok: Boolean(res.ok && res.valid) };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Ошибка проверки' };
  }
}

export async function searchSoundCloud(
  query: string,
  clientId?: string,
  limit = 24
): Promise<Track[]> {
  if (!query.trim()) return [];
  const data = await fetchJson<{ tracks: Track[] }>(
    `/api/soundcloud/search?q=${encodeURIComponent(query.trim())}&limit=${limit}`,
    clientId
  );
  return data.tracks || [];
}

export async function searchSoundCloudPlaylists(
  query: string,
  clientId?: string,
  limit = 16
): Promise<RemotePlaylist[]> {
  if (!query.trim()) return [];
  const data = await fetchJson<{ playlists: RemotePlaylist[] }>(
    `/api/soundcloud/playlists?q=${encodeURIComponent(query.trim())}&limit=${limit}`,
    clientId
  );
  return data.playlists || [];
}

export async function getSoundCloudTrending(
  genre = 'all-music',
  clientId?: string,
  limit = 20
): Promise<Track[]> {
  const data = await fetchJson<{ tracks: Track[] }>(
    `/api/soundcloud/trending?genre=${encodeURIComponent(genre)}&limit=${limit}`,
    clientId
  );
  return data.tracks || [];
}

export async function resolveSoundCloudUrl(
  url: string,
  clientId?: string
): Promise<{ kind: string; title?: string; tracks: Track[] }> {
  return fetchJson<{ kind: string; title?: string; tracks: Track[] }>(
    `/api/soundcloud/resolve?url=${encodeURIComponent(url.trim())}`,
    clientId
  );
}

export async function resolveSoundCloudStream(
  track: Track,
  clientId?: string
): Promise<{ url: string; proxiedUrl: string; protocol: 'progressive' | 'hls' }> {
  const params = new URLSearchParams();
  if (track.streamInfo?.transcodingUrl) {
    params.set('transcodingUrl', track.streamInfo.transcodingUrl);
    params.set('protocol', track.streamInfo.protocol);
    if (track.streamInfo.trackAuthorization || track.trackAuthorization) {
      params.set(
        'trackAuthorization',
        track.streamInfo.trackAuthorization || track.trackAuthorization || ''
      );
    }
  } else {
    params.set('trackId', track.nativeId || track.id);
  }
  return fetchJson<{ url: string; proxiedUrl: string; protocol: 'progressive' | 'hls' }>(
    `/api/soundcloud/stream?${params.toString()}`,
    clientId
  );
}
