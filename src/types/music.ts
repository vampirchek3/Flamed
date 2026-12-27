export type ProviderId = 'soundcloud' | 'spotify' | 'local';

export interface StreamInfo {
  transcodingUrl?: string;
  protocol: 'progressive' | 'hls' | 'local';
  mimeType?: string;
  snipped?: boolean;
  trackAuthorization?: string | null;
  directUrl?: string;
}

export interface Track {
  id: string;
  nativeId: string;
  provider: ProviderId;
  title: string;
  artist: string;
  artistAvatar?: string | null;
  artwork: string | null;
  durationMs: number;
  genre?: string | null;
  playbackCount?: number;
  likesCount?: number;
  permalinkUrl?: string | null;
  streamInfo?: StreamInfo | null;
  trackAuthorization?: string | null;
  createdAt?: string | null;
}

export interface UserPlaylist {
  id: string;
  name: string;
  description?: string;
  tracks: Track[];
  createdAt: string;
}

export interface RemotePlaylist {
  id: string;
  nativeId: string;
  provider: ProviderId;
  title: string;
  author: string;
  artwork: string | null;
  trackCount: number;
  permalinkUrl?: string | null;
  tracks?: Track[];
}

export type SearchCategory =
  | 'all'
  | 'tracks'
  | 'artists'
  | 'albums'
  | 'playlists'
  | 'genres'
  | 'lyrics';

export type NavTab = 'home' | 'search' | 'library' | 'social' | 'profile' | 'sources' | 'admin';

export type RepeatMode = 'off' | 'all' | 'one';

export const PROVIDER_META: Record<
  ProviderId,
  { name: string; color: string; short: string; icon: string }
> = {
  soundcloud: {
    name: 'SoundCloud',
    color: '#FF5500',
    short: 'SC',
    icon: 'cloud',
  },
  spotify: {
    name: 'Spotify',
    color: '#1DB954',
    short: 'SP',
    icon: 'graphic_eq',
  },
  local: {
    name: 'Локальные',
    color: '#8B5CF6',
    short: 'MP3',
    icon: 'folder_open',
  },
};
