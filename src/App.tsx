import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Hls from 'hls.js';
import { AuthModal } from './components/AuthModal';
import { HalftoneWave } from './components/HalftoneWave';
import { Icon } from './components/Icon';
import { ListenersLeaderboard } from './components/ListenersLeaderboard';
import { WAVE_MOODS, type WaveMood } from './components/MyWaveCard';
import { ProfileSettingsCard } from './components/ProfileSettingsCard';
import { ProfileView } from './components/ProfileView';
import { SettingsView } from './components/SettingsView';
import { Snowfall } from './components/Snowfall';
import { TitleBar } from './components/TitleBar';
import { TrackCard } from './components/TrackCard';
import { TrackRow } from './components/TrackRow';
import { VolumeControl } from './components/VolumeControl';
import { WavyProgressBar } from './components/WavyProgressBar';
import {
  clearAdminChat,
  createAdminPlusKey,
  deleteAdminPlusKey,
  deleteAdminUser,
  fetchAdminOverview,
  fetchAdminPlusKeys,
  fetchCurrentUser,
  fetchPublicProfile,
  fetchSocialOverview,
  logoutAccount,
  sendChatMessage,
  syncUserData,
  toggleAdminRole,
  toggleUserPlusAdmin,
  type AdminOverview,
  type AuthUser,
  type ChatMessage,
  type ListenerRow,
  type PlusKeyEntry,
} from './services/auth';
import {
  DEFAULT_SOUNDCLOUD_CLIENT_ID,
  getSoundCloudTrending,
  resolveSoundCloudStream,
  resolveSoundCloudUrl,
  searchSoundCloud,
  searchSoundCloudPlaylists,
  verifySoundCloudClientId,
} from './services/providers/soundcloud';
import {
  DEFAULT_SPOTIFY_CLIENT_ID,
  disconnectSpotify,
  getSpotifyPlaylistTracks,
  getSpotifyProfile,
  getSpotifyRedirectUri,
  getSpotifySavedTracks,
  handleSpotifyCallback,
  isSpotifyConnected,
  searchSpotify,
  searchSpotifyPlaylists,
  SPOTIFY_SETUP_STEPS,
  startSpotifyLogin,
  type SpotifyProfile,
} from './services/providers/spotify';
import {
  applyMaterialYouTheme,
  extractDominantColor,
  SEED_PRESETS,
  type ThemeMode,
} from './theme/materialYou';
import {
  PROVIDER_META,
  type NavTab,
  type ProviderId,
  type RemotePlaylist,
  type RepeatMode,
  type SearchCategory,
  type Track,
} from './types/music';
import { formatTime, getGreeting } from './utils/format';

const GENRE_CHIPS = [
  { id: 'all-music', label: 'Всё' },
  { id: 'onda-andar', label: 'ONDA ANDAR' },
  { id: 'poshlaya-molly', label: 'Пошлая Молли' },
  { id: 'peremotka', label: 'Перемотка' },
  { id: 'post-punk', label: 'Пост-панк' },
  { id: 'indie-alt', label: 'Инди-рок' },
  { id: 'pop-punk', label: 'Поп-панк' },
  { id: 'similar', label: 'Похожие' },
];

const MOOD_OPTIONS = [
  { id: 'normal', label: 'Обычное', icon: 'auto_awesome', query: 'хиты микс' },
  { id: 'chill', label: 'Чилл', icon: 'local_cafe', query: 'chill lofi' },
  { id: 'happy', label: 'Весёлое', icon: 'wb_sunny', query: 'веселая музыка поп' },
  { id: 'sleep', label: 'Сон', icon: 'bedtime', query: 'ambient sleep' },
  { id: 'hype', label: 'Хайп', icon: 'local_fire_department', query: 'фонк дрифт' },
  { id: 'night', label: 'Ночное', icon: 'dark_mode', query: 'night drive synth' },
  { id: 'sad', label: 'Грустное', icon: 'rainy', query: 'грустный рэп лирика' },
  { id: 'hard', label: 'Жёсткое', icon: 'bolt', query: 'hard bass phonk' },
  { id: 'focus', label: 'Концентрация', icon: 'center_focus_strong', query: 'instrumental focus' },
  { id: 'summer', label: 'Летнее', icon: 'sunny', query: 'летние хиты' },
];

const LANG_OPTIONS = [
  { id: 'any', label: 'Любые', suffix: '' },
  { id: 'cis', label: 'RU · UA', suffix: 'русский' },
  { id: 'en', label: 'EN', suffix: 'english' },
];

const QUICK_SEARCHES = ['ONDA ANDAR', 'Пошлая Молли', 'Перемотка', 'Молчат Дома', 'ssshhhiiittt!', 'Френдзона'];

const STORAGE_KEYS = {
  likes: 'flamed_likes_v1',
  recent: 'flamed_recent_v1',
  scClientId: 'flamed_sc_client_id',
  spotifyClientId: 'flamed_spotify_client_id',
  themeMode: 'flamed_theme_mode',
  seedHex: 'flamed_seed_hex',
  dynamicColor: 'flamed_dynamic_color',
  wavyBar: 'flamed_wavy_bar',
  volume: 'flamed_volume',
  autoplay: 'flamed_autoplay',
  spotifyBridge: 'flamed_spotify_bridge',
};

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeStorage(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota errors
  }
}

export default function App() {
  // Navigation & UI state
  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [showNowPlaying, setShowNowPlaying] = useState(false);
  const [showQueue, setShowQueue] = useState(false);
  const [showCmdSearch, setShowCmdSearch] = useState(false);
  const [showMoodPopover, setShowMoodPopover] = useState(false);
  const [selectedMood, setSelectedMood] = useState('normal');
  const [selectedLang, setSelectedLang] = useState('cis');
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'register'>('login');
  const [toast, setToast] = useState<string | null>(null);

  // Social state (leaderboard & chat)
  const [socialListeners, setSocialListeners] = useState<ListenerRow[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatDraft, setChatDraft] = useState('');

  // Account & Admin state
  const [user, setUser] = useState<AuthUser | null>(null);
  const [viewingProfile, setViewingProfile] = useState<{
    user: AuthUser;
    likes: Track[];
    recent: Track[];
  } | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [adminData, setAdminData] = useState<AdminOverview | null>(null);
  const [adminPlusKeys, setAdminPlusKeys] = useState<PlusKeyEntry[]>([]);
  const [adminUserSearch, setAdminUserSearch] = useState('');
  const [newKeyDays, setNewKeyDays] = useState(30);
  const [loadingAdmin, setLoadingAdmin] = useState(false);

  // My Wave state
  const [waveMood, setWaveMood] = useState<string>(WAVE_MOODS[0].id);
  const [waveActive, setWaveActive] = useState(false);
  const [loadingWave, setLoadingWave] = useState(false);

  // Theme & UI preferences (Material You)
  const [themeMode, setThemeMode] = useState<ThemeMode>(() =>
    readStorage<ThemeMode>(STORAGE_KEYS.themeMode, 'dark')
  );
  const [seedHex, setSeedHex] = useState<string>(() =>
    readStorage<string>(STORAGE_KEYS.seedHex, SEED_PRESETS[0].hex)
  );
  const [dynamicColorEnabled, setDynamicColorEnabled] = useState<boolean>(() =>
    readStorage<boolean>(STORAGE_KEYS.dynamicColor, true)
  );
  const [wavyBarEnabled, setWavyBarEnabled] = useState<boolean>(() =>
    readStorage<boolean>(STORAGE_KEYS.wavyBar, true)
  );
  const [autoplayEnabled, setAutoplayEnabled] = useState<boolean>(() =>
    readStorage<boolean>(STORAGE_KEYS.autoplay, true)
  );
  const [spotifyBridgeEnabled, setSpotifyBridgeEnabled] = useState<boolean>(() =>
    readStorage<boolean>(STORAGE_KEYS.spotifyBridge, true)
  );
  const [snowEnabled, setSnowEnabled] = useState<boolean>(() =>
    readStorage<boolean>('flamed_snow_enabled', true)
  );
  const [animationsEnabled, setAnimationsEnabled] = useState<boolean>(() =>
    readStorage<boolean>('flamed_animations_enabled', true)
  );
  const [bgImageUrl, setBgImageUrl] = useState<string>(() =>
    readStorage<string>('flamed_bg_image_url', '')
  );
  const [bgBlur, setBgBlur] = useState<number>(() =>
    readStorage<number>('flamed_bg_blur', 8)
  );
  const [bgOpacity, setBgOpacity] = useState<number>(() =>
    readStorage<number>('flamed_bg_opacity', 0.35)
  );
  const [playbackRate, setPlaybackRate] = useState<number>(() =>
    readStorage<number>('flamed_playback_rate', 1)
  );
  const [extractedHex, setExtractedHex] = useState<string | null>(null);

  // Provider configuration
  const [scClientId, setScClientId] = useState<string>(() =>
    readStorage<string>(STORAGE_KEYS.scClientId, DEFAULT_SOUNDCLOUD_CLIENT_ID)
  );
  const [scClientIdDraft, setScClientIdDraft] = useState(scClientId);
  const [scStatus, setScStatus] = useState<'idle' | 'checking' | 'ok' | 'error'>('idle');
  const [scStatusMsg, setScStatusMsg] = useState<string>('');

  const [spotifyClientId, setSpotifyClientId] = useState<string>(() =>
    readStorage<string>(STORAGE_KEYS.spotifyClientId, DEFAULT_SPOTIFY_CLIENT_ID)
  );
  const [spotifyClientIdDraft, setSpotifyClientIdDraft] = useState(spotifyClientId);
  const [spotifyProfile, setSpotifyProfile] = useState<SpotifyProfile | null>(null);
  const [spotifySavedTracks, setSpotifySavedTracks] = useState<Track[]>([]);

  // Content state
  const [selectedGenre, setSelectedGenre] = useState('all-music');
  const [trendingTracks, setTrendingTracks] = useState<Track[]>([]);
  const [loadingTrending, setLoadingTrending] = useState(false);
  const [trendingError, setTrendingError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchPlatform, setSearchPlatform] = useState<'all' | ProviderId>('all');
  const [searchCategory, setSearchCategory] = useState<SearchCategory>('all');
  const [searchResults, setSearchResults] = useState<Track[]>([]);
  const [playlistResults, setPlaylistResults] = useState<RemotePlaylist[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  // Library state
  const [likedTracks, setLikedTracks] = useState<Track[]>(() =>
    readStorage<Track[]>(STORAGE_KEYS.likes, [])
  );
  const [recentTracks, setRecentTracks] = useState<Track[]>(() =>
    readStorage<Track[]>(STORAGE_KEYS.recent, [])
  );
  const [localTracks, setLocalTracks] = useState<Track[]>([]);
  const [libraryFilter, setLibraryFilter] = useState<'likes' | 'recent' | 'spotify' | 'local'>('likes');
  const [librarySearch, setLibrarySearch] = useState('');
  const [librarySort, setLibrarySort] = useState<'default' | 'title' | 'artist'>('default');

  // Player state
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const hlsRef = useRef<Hls | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [queue, setQueue] = useState<Track[]>([]);
  const [queueIndex, setQueueIndex] = useState<number>(-1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState<number>(() =>
    readStorage<number>(STORAGE_KEYS.volume, 0.85)
  );
  const [isMuted, setIsMuted] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>('off');
  const [playerError, setPlayerError] = useState<string | null>(null);

  const currentTrack = queueIndex >= 0 ? queue[queueIndex] ?? null : null;
  const likedIds = useMemo(() => new Set(likedTracks.map((t) => t.id)), [likedTracks]);
  const spotifyConnected = Boolean(spotifyProfile) || isSpotifyConnected();

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2800);
  }, []);

  // Persist user preferences locally
  useEffect(() => writeStorage(STORAGE_KEYS.themeMode, themeMode), [themeMode]);
  useEffect(() => writeStorage(STORAGE_KEYS.seedHex, seedHex), [seedHex]);
  useEffect(() => writeStorage(STORAGE_KEYS.dynamicColor, dynamicColorEnabled), [dynamicColorEnabled]);
  useEffect(() => writeStorage(STORAGE_KEYS.wavyBar, wavyBarEnabled), [wavyBarEnabled]);
  useEffect(() => writeStorage(STORAGE_KEYS.autoplay, autoplayEnabled), [autoplayEnabled]);
  useEffect(() => writeStorage(STORAGE_KEYS.spotifyBridge, spotifyBridgeEnabled), [spotifyBridgeEnabled]);
  useEffect(() => writeStorage('flamed_snow_enabled', snowEnabled), [snowEnabled]);
  useEffect(() => writeStorage('flamed_animations_enabled', animationsEnabled), [animationsEnabled]);
  useEffect(() => writeStorage('flamed_bg_image_url', bgImageUrl), [bgImageUrl]);
  useEffect(() => writeStorage('flamed_bg_blur', bgBlur), [bgBlur]);
  useEffect(() => writeStorage('flamed_bg_opacity', bgOpacity), [bgOpacity]);
  useEffect(() => writeStorage('flamed_playback_rate', playbackRate), [playbackRate]);
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate, currentTrack?.id]);
  useEffect(() => writeStorage(STORAGE_KEYS.volume, volume), [volume]);
  useEffect(() => writeStorage(STORAGE_KEYS.scClientId, scClientId), [scClientId]);
  useEffect(() => writeStorage(STORAGE_KEYS.spotifyClientId, spotifyClientId), [spotifyClientId]);
  useEffect(() => writeStorage(STORAGE_KEYS.likes, likedTracks), [likedTracks]);
  useEffect(() => writeStorage(STORAGE_KEYS.recent, recentTracks), [recentTracks]);

  // Restore Flamed account session on startup (mandatory auth gate)
  useEffect(() => {
    fetchCurrentUser()
      .then((res) => {
        if (res?.user) {
          setUser(res.user);
          if (Array.isArray(res.data?.likes) && res.data.likes.length > 0) {
            setLikedTracks(res.data.likes);
          }
          if (Array.isArray(res.data?.recent) && res.data.recent.length > 0) {
            setRecentTracks(res.data.recent);
          }
        }
      })
      .finally(() => {
        setAuthChecked(true);
      });
  }, []);

  const loadAdminPanel = useCallback(async () => {
    if (!user?.isAdmin) return;
    setLoadingAdmin(true);
    try {
      const [overview, keysRes] = await Promise.all([
        fetchAdminOverview(),
        fetchAdminPlusKeys().catch(() => ({ keys: [] as PlusKeyEntry[] })),
      ]);
      setAdminData(overview);
      setAdminPlusKeys(keysRes.keys || []);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Ошибка загрузки админ-панели');
    } finally {
      setLoadingAdmin(false);
    }
  }, [user?.isAdmin, showToast]);

  useEffect(() => {
    if (activeTab === 'admin' && user?.isAdmin) {
      loadAdminPanel();
    }
  }, [activeTab, user?.isAdmin, loadAdminPanel]);

  const loadSocial = useCallback(async () => {
    if (!user) return;
    try {
      const res = await fetchSocialOverview();
      setSocialListeners(res.listeners || []);
      setChatMessages(res.messages || []);
    } catch {
      // silent
    }
  }, [user]);

  useEffect(() => {
    if (activeTab === 'social' && user) {
      loadSocial();
    }
  }, [activeTab, user, loadSocial]);

  // Ctrl+K shortcut to open floating search command pill
  useEffect(() => {
    const onCmdK = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setShowCmdSearch((v) => !v);
      } else if (e.key === 'Escape') {
        setShowCmdSearch(false);
        setShowMoodPopover(false);
      }
    };
    window.addEventListener('keydown', onCmdK);
    return () => window.removeEventListener('keydown', onCmdK);
  }, []);

  // Sync account data whenever likes/recent change while signed in
  useEffect(() => {
    if (!user) return;
    const timer = window.setTimeout(async () => {
      setSyncing(true);
      try {
        await syncUserData({
          likes: likedTracks,
          recent: recentTracks,
          settings: {
            themeMode,
            seedHex,
            dynamicColorEnabled,
            wavyBarEnabled,
            autoplayEnabled,
            spotifyBridgeEnabled,
          },
        });
      } catch {
        // Silent fail if offline
      } finally {
        setSyncing(false);
      }
    }, 900);
    return () => window.clearTimeout(timer);
  }, [
    user,
    likedTracks,
    recentTracks,
    themeMode,
    seedHex,
    dynamicColorEnabled,
    wavyBarEnabled,
    autoplayEnabled,
    spotifyBridgeEnabled,
  ]);

  // Handle Spotify OAuth PKCE callback & load Spotify profile
  useEffect(() => {
    const initSpotify = async () => {
      try {
        if (window.location.search.includes('code=') || window.location.search.includes('error=')) {
          const done = await handleSpotifyCallback(spotifyClientId);
          if (done) {
            showToast('Spotify успешно подключён!');
            setActiveTab('sources');
          }
        }
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Ошибка входа в Spotify');
      }
      const profile = await getSpotifyProfile(spotifyClientId);
      setSpotifyProfile(profile);
      if (profile) {
        getSpotifySavedTracks(spotifyClientId, 24)
          .then(setSpotifySavedTracks)
          .catch(() => {});
      }
    };
    initSpotify();
  }, [spotifyClientId, showToast]);

  // Apply Material You dynamic theme
  useEffect(() => {
    const activeSeed = dynamicColorEnabled && extractedHex ? extractedHex : seedHex;
    applyMaterialYouTheme(activeSeed, themeMode);
  }, [seedHex, extractedHex, dynamicColorEnabled, themeMode]);

  // Extract dominant color from active track artwork
  useEffect(() => {
    if (!dynamicColorEnabled || !currentTrack?.artwork) {
      setExtractedHex(null);
      return;
    }
    let cancelled = false;
    extractDominantColor(currentTrack.artwork).then((hex) => {
      if (!cancelled) setExtractedHex(hex);
    });
    return () => {
      cancelled = true;
    };
  }, [currentTrack?.artwork, dynamicColorEnabled]);

  // Load SoundCloud trending tracks
  const loadTrending = useCallback(
    async (genre: string) => {
      setLoadingTrending(true);
      setTrendingError(null);
      try {
        const tracks = await getSoundCloudTrending(genre, scClientId, 20);
        setTrendingTracks(tracks);
      } catch (err) {
        setTrendingError(
          err instanceof Error
            ? err.message
            : 'Не удалось загрузить тренды SoundCloud. Проверьте Client ID.'
        );
      } finally {
        setLoadingTrending(false);
      }
    },
    [scClientId]
  );

  useEffect(() => {
    loadTrending(selectedGenre);
  }, [selectedGenre, loadTrending]);

  // Debounced search (SoundCloud + Spotify + Local + SoundCloud URL resolve)
  useEffect(() => {
    const q = searchQuery.trim();
    if (!q) {
      setSearchResults([]);
      setSearchError(null);
      setSearching(false);
      return;
    }

    if (searchPlatform === 'local') {
      const lower = q.toLowerCase();
      setSearchResults(
        localTracks.filter(
          (t) =>
            t.title.toLowerCase().includes(lower) ||
            t.artist.toLowerCase().includes(lower)
        )
      );
      return;
    }

    const timer = window.setTimeout(async () => {
      setSearching(true);
      setSearchError(null);
      try {
        if (q.includes('soundcloud.com/')) {
          const resolved = await resolveSoundCloudUrl(q, scClientId);
          setSearchResults(resolved.tracks || []);
          return;
        }

        const results: Track[] = [];
        const errors: string[] = [];

        if (searchPlatform === 'all') {
          const lower = q.toLowerCase();
          results.push(
            ...localTracks.filter(
              (t) =>
                t.title.toLowerCase().includes(lower) ||
                t.artist.toLowerCase().includes(lower)
            )
          );
        }

        if (searchPlatform === 'all' || searchPlatform === 'spotify') {
          try {
            const spTracks = await searchSpotify(q, spotifyClientId, 16);
            results.push(...spTracks);
          } catch (err) {
            if (searchPlatform === 'spotify') {
              errors.push(err instanceof Error ? err.message : 'Ошибка поиска Spotify');
            }
          }
        }

        if (searchPlatform === 'all' || searchPlatform === 'soundcloud') {
          try {
            const scTracks = await searchSoundCloud(q, scClientId, 20);
            results.push(...scTracks);
          } catch (err) {
            errors.push(err instanceof Error ? err.message : 'Ошибка поиска SoundCloud');
          }
        }

        // Fetch SoundCloud & Spotify playlists in parallel when relevant
        if (searchCategory === 'all' || searchCategory === 'playlists' || searchCategory === 'albums') {
          const plPromises: Promise<RemotePlaylist[]>[] = [];
          if (searchPlatform === 'all' || searchPlatform === 'soundcloud') {
            plPromises.push(searchSoundCloudPlaylists(q, scClientId, 12).catch(() => []));
          }
          if (searchPlatform === 'all' || searchPlatform === 'spotify') {
            plPromises.push(searchSpotifyPlaylists(q, 12).catch(() => []));
          }
          const plChunks = await Promise.all(plPromises);
          setPlaylistResults(plChunks.flat());
        } else {
          setPlaylistResults([]);
        }

        setSearchResults(results);
        if (results.length === 0 && errors.length > 0) {
          setSearchError(errors[0]);
        }
      } catch (err) {
        setSearchError(err instanceof Error ? err.message : 'Ошибка поиска');
      } finally {
        setSearching(false);
      }
    }, 380);

    return () => window.clearTimeout(timer);
  }, [searchQuery, searchPlatform, searchCategory, scClientId, spotifyClientId, spotifyConnected, localTracks]);

  const destroyHls = useCallback(() => {
    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }
  }, []);

  const playSoundCloudTrack = useCallback(
    async (track: Track, audio: HTMLAudioElement) => {
      const stream = await resolveSoundCloudStream(track, scClientId);
      if (stream.protocol === 'hls') {
        if (Hls.isSupported()) {
          const hls = new Hls({ enableWorker: true });
          hlsRef.current = hls;
          hls.loadSource(stream.url);
          hls.attachMedia(audio);
          hls.on(Hls.Events.MANIFEST_PARSED, () => {
            audio.play().catch((err) => {
              setPlayerError(err?.message || 'Ошибка запуска HLS потока');
            });
          });
          hls.on(Hls.Events.ERROR, (_event, data) => {
            if (data.fatal) {
              setPlayerError('Не удалось воспроизвести HLS поток SoundCloud');
              setIsBuffering(false);
              setIsPlaying(false);
            }
          });
        } else if (audio.canPlayType('application/vnd.apple.mpegurl')) {
          audio.src = stream.url;
          await audio.play();
        } else {
          throw new Error('Браузер не поддерживает HLS потоки');
        }
      } else {
        audio.src = stream.proxiedUrl || stream.url;
        await audio.play();
      }
    },
    [scClientId]
  );

  // Load and play any track (SoundCloud, Spotify w/ smart SC bridge, or Local)
  const startPlayback = useCallback(
    async (track: Track) => {
      const audio = audioRef.current;
      if (!audio) return;

      destroyHls();
      setPlayerError(null);
      setIsBuffering(true);
      setCurrentTime(0);
      setDuration(track.durationMs > 0 ? track.durationMs / 1000 : 0);

      setRecentTracks((prev) => [track, ...prev.filter((i) => i.id !== track.id)].slice(0, 30));

      try {
        if (track.provider === 'local' && track.streamInfo?.directUrl) {
          audio.src = track.streamInfo.directUrl;
          await audio.play();
          setIsPlaying(true);
          return;
        }

        if (track.provider === 'spotify') {
          if (spotifyBridgeEnabled) {
            showToast('Ищем полную версию в SoundCloud...');
            const matches = await searchSoundCloud(`${track.artist} ${track.title}`, scClientId, 1);
            if (matches.length > 0) {
              await playSoundCloudTrack(matches[0], audio);
              setIsPlaying(true);
              showToast(`Воспроизведение через SoundCloud: ${matches[0].title}`);
              return;
            }
          }
          if (track.streamInfo?.directUrl) {
            audio.src = track.streamInfo.directUrl;
            await audio.play();
            setIsPlaying(true);
            showToast('Воспроизведение 30с превью Spotify');
            return;
          }
          throw new Error('Для этого трека Spotify не дал превью — включи мост SoundCloud в настройках');
        }

        if (track.provider === 'soundcloud') {
          await playSoundCloudTrack(track, audio);
          setIsPlaying(true);
          return;
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Ошибка воспроизведения';
        setPlayerError(msg);
        showToast(msg);
        setIsPlaying(false);
      } finally {
        setIsBuffering(false);
      }
    },
    [destroyHls, playSoundCloudTrack, scClientId, showToast, spotifyBridgeEnabled]
  );

  const playTrackFromList = useCallback(
    (track: Track, list: Track[]) => {
      const idx = list.findIndex((t) => t.id === track.id);
      if (currentTrack?.id === track.id) {
        const audio = audioRef.current;
        if (!audio) return;
        if (isPlaying) {
          audio.pause();
          setIsPlaying(false);
        } else {
          audio.play().catch(() => startPlayback(track));
          setIsPlaying(true);
        }
        return;
      }
      setQueue(list.length > 0 ? list : [track]);
      setQueueIndex(idx >= 0 ? idx : 0);
      startPlayback(track);
    },
    [currentTrack?.id, isPlaying, startPlayback]
  );

  const handleTogglePlay = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !currentTrack) return;
    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
    } else {
      if (!audio.src && !hlsRef.current) startPlayback(currentTrack);
      else {
        audio.play().catch(() => startPlayback(currentTrack));
        setIsPlaying(true);
      }
    }
  }, [currentTrack, isPlaying, startPlayback]);

  const handleNext = useCallback(() => {
    if (queue.length === 0) return;
    if (shuffle && queue.length > 1) {
      let nextIdx = queueIndex;
      while (nextIdx === queueIndex) nextIdx = Math.floor(Math.random() * queue.length);
      setQueueIndex(nextIdx);
      startPlayback(queue[nextIdx]);
      return;
    }
    if (queueIndex < queue.length - 1) {
      const nextIdx = queueIndex + 1;
      setQueueIndex(nextIdx);
      startPlayback(queue[nextIdx]);
    } else if (repeatMode === 'all') {
      setQueueIndex(0);
      startPlayback(queue[0]);
    } else {
      setIsPlaying(false);
    }
  }, [queue, queueIndex, shuffle, repeatMode, startPlayback]);

  const handlePrev = useCallback(() => {
    const audio = audioRef.current;
    if (audio && audio.currentTime > 3) {
      audio.currentTime = 0;
      setCurrentTime(0);
      return;
    }
    if (queue.length === 0) return;
    const prevIdx = queueIndex > 0 ? queueIndex - 1 : repeatMode === 'all' ? queue.length - 1 : 0;
    setQueueIndex(prevIdx);
    startPlayback(queue[prevIdx]);
  }, [queue, queueIndex, repeatMode, startPlayback]);

  const handleSeek = useCallback((time: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.currentTime = time;
    setCurrentTime(time);
  }, []);

  const handleVolumeChange = useCallback((nextVolume: number) => {
    const clamped = Math.max(0, Math.min(1, nextVolume));
    setVolume(clamped);
    setIsMuted(clamped === 0);
  }, []);

  const handleAddToQueue = useCallback(
    (track: Track) => {
      setQueue((prev) => {
        if (prev.length === 0) {
          setQueueIndex(0);
          startPlayback(track);
          return [track];
        }
        if (prev.some((t) => t.id === track.id)) {
          showToast('Трек уже в очереди');
          return prev;
        }
        showToast('Добавлено в очередь');
        return [...prev, track];
      });
    },
    [showToast, startPlayback]
  );

  const handleToggleLike = useCallback(
    (track: Track) => {
      setLikedTracks((prev) => {
        const exists = prev.some((t) => t.id === track.id);
        if (exists) {
          showToast('Удалено из любимых');
          return prev.filter((t) => t.id !== track.id);
        }
        showToast('Добавлено в любимые');
        return [track, ...prev];
      });
    },
    [showToast]
  );

  // Local audio file upload
  const handleLocalFiles = useCallback(
    (files: FileList | null) => {
      if (!files || files.length === 0) return;
      const added: Track[] = [];
      Array.from(files).forEach((file) => {
        if (!file.type.startsWith('audio/')) return;
        const objectUrl = URL.createObjectURL(file);
        const cleanName = file.name.replace(/\.[^/.]+$/, '');
        const parts = cleanName.split(' - ');
        const artist = parts.length > 1 ? parts[0].trim() : 'Локальный файл';
        const title = parts.length > 1 ? parts.slice(1).join(' - ').trim() : cleanName;
        added.push({
          id: `local_${file.name}_${file.size}_${Date.now()}`,
          nativeId: file.name,
          provider: 'local',
          title,
          artist,
          artwork: null,
          durationMs: 0,
          streamInfo: { protocol: 'local', directUrl: objectUrl, mimeType: file.type },
        });
      });
      if (added.length > 0) {
        setLocalTracks((prev) => [...added, ...prev]);
        setLibraryFilter('local');
        setActiveTab('library');
        showToast(`Добавлено файлов: ${added.length}`);
      }
    },
    [showToast]
  );

  // Sync audio volume
  useEffect(() => {
    const audio = audioRef.current;
    if (audio) audio.volume = isMuted ? 0 : volume;
  }, [volume, isMuted]);

  // Wire audio element events
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const onTimeUpdate = () => setCurrentTime(audio.currentTime || 0);
    const onDurationChange = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) setDuration(audio.duration);
    };
    const onWaiting = () => setIsBuffering(true);
    const onPlaying = () => {
      setIsBuffering(false);
      setIsPlaying(true);
    };
    const onPause = () => setIsPlaying(false);
    const onEnded = () => {
      if (repeatMode === 'one') {
        audio.currentTime = 0;
        audio.play().catch(() => {});
      } else if (autoplayEnabled) {
        handleNext();
      } else {
        setIsPlaying(false);
      }
    };

    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('durationchange', onDurationChange);
    audio.addEventListener('waiting', onWaiting);
    audio.addEventListener('playing', onPlaying);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('ended', onEnded);

    return () => {
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('durationchange', onDurationChange);
      audio.removeEventListener('waiting', onWaiting);
      audio.removeEventListener('playing', onPlaying);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('ended', onEnded);
    };
  }, [handleNext, repeatMode, autoplayEnabled]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      ) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        handleTogglePlay();
      } else if (e.key === 'm' || e.key === 'M' || e.key === 'ь' || e.key === 'Ь') {
        setIsMuted((m) => !m);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        handleVolumeChange(volume + 0.05);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        handleVolumeChange(volume - 0.05);
      } else if (e.key === 'ArrowRight' && duration > 0) {
        handleSeek(Math.min(duration, currentTime + 5));
      } else if (e.key === 'ArrowLeft' && duration > 0) {
        handleSeek(Math.max(0, currentTime - 5));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleTogglePlay, handleVolumeChange, volume, duration, currentTime, handleSeek]);

  useEffect(() => () => destroyHls(), [destroyHls]);

  const handleVerifySc = async () => {
    setScStatus('checking');
    setScStatusMsg('');
    const candidate = scClientIdDraft.trim();
    const result = await verifySoundCloudClientId(candidate);
    if (result.ok) {
      setScClientId(candidate);
      setScStatus('ok');
      setScStatusMsg('Client ID работает! SoundCloud подключён.');
      showToast('SoundCloud Client ID подтверждён');
    } else {
      setScStatus('error');
      setScStatusMsg(result.error || 'Не удалось проверить Client ID');
    }
  };

  const handleExportLibrary = () => {
    const payload = JSON.stringify(
      { exportedAt: new Date().toISOString(), likes: likedTracks, recent: recentTracks },
      null,
      2
    );
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'flamed-library.json';
    a.click();
    URL.revokeObjectURL(url);
    showToast('Медиатека экспортирована в JSON');
  };

  const startMyWave = useCallback(
    async (mood: WaveMood) => {
      setWaveMood(mood.id);
      setLoadingWave(true);
      try {
        let tracks: Track[] = [];

        if (mood.id === 'vibe' || mood.id === 'foryou' || mood.id === 'normal') {
          // Diverse multi-artist mix for «Для тебя» / «Обычное»
          const seeds = [
            'ONDA ANDAR',
            'Пошлая Молли',
            'Перемотка',
            'Молчат Дома',
            'ssshhhiiittt',
            'Френдзона',
            'Буерак',
            'Дора',
          ];
          const results = await Promise.allSettled(
            seeds.map((q) => searchSoundCloud(q, scClientId, 6))
          );
          const buckets: Track[][] = [];
          const seen = new Set<string>();
          for (const res of results) {
            if (res.status !== 'fulfilled' || res.value.length === 0) continue;
            const filtered = res.value.filter((t) => {
              if (seen.has(t.id)) return false;
              seen.add(t.id);
              return true;
            });
            if (filtered.length > 0) {
              buckets.push([...filtered].sort(() => Math.random() - 0.5));
            }
          }
          // Round-robin interleave so artists constantly alternate
          const maxLen = buckets.reduce((m, b) => Math.max(m, b.length), 0);
          for (let i = 0; i < maxLen; i++) {
            const layer: Track[] = [];
            for (const bucket of buckets) {
              if (bucket[i]) layer.push(bucket[i]);
            }
            layer.sort(() => Math.random() - 0.5);
            tracks.push(...layer);
          }
        } else {
          tracks = await searchSoundCloud(mood.query, scClientId, 24);
          if (tracks.length === 0 && mood.query.includes(' ')) {
            const firstWord = mood.query.split(/\s+/)[0];
            if (firstWord) tracks = await searchSoundCloud(firstWord, scClientId, 24);
          }
          tracks = [...tracks].sort(() => Math.random() - 0.5);
        }

        if (tracks.length === 0 && trendingTracks.length > 0) {
          tracks = [...trendingTracks].sort(() => Math.random() - 0.5);
        }
        if (tracks.length === 0) {
          showToast('Не удалось подобрать треки для волны');
          return;
        }
        setQueue(tracks);
        setQueueIndex(0);
        setWaveActive(true);
        startPlayback(tracks[0]);
        showToast(`Моя волна: ${mood.label}`);
      } catch (err) {
        if (trendingTracks.length > 0) {
          const shuffled = [...trendingTracks].sort(() => Math.random() - 0.5);
          setQueue(shuffled);
          setQueueIndex(0);
          setWaveActive(true);
          startPlayback(shuffled[0]);
          showToast(`Моя волна: ${mood.label}`);
        } else {
          showToast(err instanceof Error ? err.message : 'Ошибка запуска Моей волны');
        }
      } finally {
        setLoadingWave(false);
      }
    },
    [scClientId, showToast, startPlayback, trendingTracks]
  );

  const handleToggleWave = useCallback(() => {
    if (waveActive && currentTrack) {
      handleTogglePlay();
      return;
    }
    const chosen = WAVE_MOODS.find((m) => m.id === waveMood) || WAVE_MOODS[0];
    startMyWave(chosen);
  }, [waveActive, currentTrack, handleTogglePlay, waveMood, startMyWave]);

  const openAuth = (mode: 'login' | 'register') => {
    setAuthModalMode(mode);
    setShowAuthModal(true);
  };

  const libraryList = useMemo(() => {
    const base =
      libraryFilter === 'likes'
        ? likedTracks
        : libraryFilter === 'recent'
        ? recentTracks
        : libraryFilter === 'spotify'
        ? spotifySavedTracks
        : localTracks;
    const q = librarySearch.trim().toLowerCase();
    let filtered = q
      ? base.filter(
          (t) =>
            t.title.toLowerCase().includes(q) ||
            t.artist.toLowerCase().includes(q)
        )
      : [...base];
    if (librarySort === 'title') {
      filtered.sort((a, b) => a.title.localeCompare(b.title, 'ru'));
    } else if (librarySort === 'artist') {
      filtered.sort((a, b) => a.artist.localeCompare(b.artist, 'ru'));
    }
    return filtered;
  }, [libraryFilter, likedTracks, recentTracks, spotifySavedTracks, localTracks, librarySearch, librarySort]);

  const libraryMeta = {
    likes: { title: 'Любимые', sub: 'Лайкнутые треки', icon: 'favorite', filled: true },
    recent: { title: 'Недавние', sub: 'История прослушиваний', icon: 'history', filled: false },
    local: { title: 'Локальные', sub: 'Файлы с устройства', icon: 'download', filled: false },
    spotify: { title: 'Spotify', sub: 'Сохранённые треки Spotify', icon: 'graphic_eq', filled: false },
  }[libraryFilter];

  const userInitial = user ? user.name.trim().charAt(0).toUpperCase() : '?';

  const isDesktop =
    typeof window !== 'undefined' &&
    (window.location.protocol === 'tauri:' ||
      window.location.hostname === 'tauri.localhost' ||
      '__TAURI_INTERNALS__' in window ||
      '__TAURI__' in window);

  return (
    <div className={`flamed-app ${isDesktop ? 'has-titlebar' : ''} ${!animationsEnabled ? 'no-animations' : ''}`}>
      {bgImageUrl && (
        <div
          className="custom-bg-layer"
          style={{
            backgroundImage: `url(${bgImageUrl})`,
            filter: `blur(${bgBlur}px)`,
            opacity: bgOpacity,
          }}
          aria-hidden="true"
        />
      )}
      <TitleBar
        currentTrackTitle={currentTrack?.title}
        currentTrackArtist={currentTrack?.artist}
        isPlaying={isPlaying}
        onOpenSearch={() => setShowCmdSearch(true)}
      />
      <Snowfall enabled={snowEnabled} />
      <audio ref={audioRef} preload="metadata" />
      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*"
        multiple
        style={{ display: 'none' }}
        onChange={(e) => handleLocalFiles(e.target.files)}
      />

      {/* ============ SLEEK NAVIGATION RAIL ============ */}
      <aside className="m3-nav-rail" aria-label="Навигация">
        <div
          className="m3-brand"
          onClick={() => setActiveTab('home')}
          role="button"
          tabIndex={0}
          title="Flamed"
        >
          <div className="m3-brand-logo flamed-img-logo">
            <img src="/flamed-logo.png" alt="Flamed" />
          </div>
        </div>

        <nav className="m3-nav-items">
          {[
            { id: 'home', label: 'Главная', icon: 'home' },
            { id: 'search', label: 'Поиск (Ctrl+K)', icon: 'search' },
            { id: 'library', label: 'Медиатека', icon: 'folder' },
            { id: 'social', label: 'Сообщество', icon: 'forum' },
          ].map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                className={`m3-nav-item ${active ? 'active' : ''}`}
                title={item.label}
                onClick={() => {
                  if (item.id === 'search') {
                    setShowCmdSearch(true);
                  } else {
                    setActiveTab(item.id as NavTab);
                  }
                }}
              >
                <span className="m3-nav-pill">
                  <Icon name={item.icon} filled={active} size={22} />
                </span>
              </button>
            );
          })}
        </nav>

        <div className="m3-nav-bottom">
          {user?.isAdmin && (
            <button
              className={`m3-icon-btn ${activeTab === 'admin' ? 'active' : ''}`}
              onClick={() => setActiveTab('admin')}
              title="Админ-панель"
            >
              <Icon name="admin_panel_settings" filled={activeTab === 'admin'} size={21} />
            </button>
          )}
          <button
            className={`m3-icon-btn ${activeTab === 'sources' ? 'active' : ''}`}
            onClick={() => setActiveTab('sources')}
            title="Настройки"
          >
            <Icon name="settings" filled={activeTab === 'sources'} size={21} />
          </button>
          {user && (
            <button
              className="m3-avatar"
              style={{
                width: 34,
                height: 34,
                fontSize: 13,
                backgroundColor: user.avatarColor,
                border: '2px solid rgba(255,255,255,0.16)',
                overflow: 'hidden',
                padding: 0,
              }}
              onClick={() => {
                setViewingProfile(null);
                setActiveTab('profile');
              }}
              title={`Профиль: ${user.name}`}
            >
              {user.avatarUrl ? (
                <img src={user.avatarUrl} alt={user.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              ) : (
                userInitial
              )}
            </button>
          )}
        </div>
      </aside>

      {/* ============ MAIN CONTENT ============ */}
      <main className="flamed-main">
        {/* HOME TAB */}
        {activeTab === 'home' && (
          <div className="m3-page">
            <section className="home-ref-hero">
              <div className="home-ref-hero-left">
                <h1 className="home-ref-title">
                  Твоя музыка,
                  <br />
                  под <span className="muted-word">настроение</span>
                </h1>
                <p className="home-ref-subtitle">
                  Персональный поток Flamed · SoundCloud и Spotify
                </p>

                <div className="home-ref-actions">
                  <button
                    className="ref-play-pill"
                    onClick={handleToggleWave}
                    disabled={loadingWave}
                  >
                    <Icon
                      name={loadingWave ? 'progress_activity' : waveActive && isPlaying ? 'pause' : 'play_arrow'}
                      className={loadingWave ? 'm3-spin' : ''}
                      filled
                      size={20}
                    />
                    {waveActive && isPlaying ? 'Пауза' : 'Слушать'}
                  </button>

                  <button
                    className={`ref-circle-btn ${currentTrack && likedIds.has(currentTrack.id) ? 'active' : ''}`}
                    onClick={() => currentTrack && handleToggleLike(currentTrack)}
                    title="Нравится"
                  >
                    <Icon
                      name="favorite"
                      filled={Boolean(currentTrack && likedIds.has(currentTrack.id))}
                      size={20}
                    />
                  </button>

                  <button
                    className={`ref-circle-btn ${showMoodPopover ? 'active' : ''}`}
                    onClick={() => setShowMoodPopover((v) => !v)}
                    title="Настроить настроение волны"
                  >
                    <Icon name="tune" size={20} />
                  </button>

                  {showMoodPopover && (
                    <div className="mood-popover" onClick={(e) => e.stopPropagation()}>
                      <p className="mood-popover-title">Какое настроение?</p>
                      <div className="mood-grid">
                        {MOOD_OPTIONS.map((m) => (
                          <button
                            key={m.id}
                            className={`mood-pill-btn ${selectedMood === m.id ? 'active' : ''}`}
                            onClick={() => {
                              setSelectedMood(m.id);
                              const langSuffix =
                                LANG_OPTIONS.find((l) => l.id === selectedLang)?.suffix || '';
                              startMyWave({
                                id: m.id,
                                label: m.label,
                                query: `${m.query} ${langSuffix}`.trim(),
                                icon: m.icon,
                              });
                              setShowMoodPopover(false);
                            }}
                          >
                            <Icon name={m.icon} size={15} />
                            {m.label}
                          </button>
                        ))}
                      </div>

                      <p className="mood-popover-title" style={{ marginTop: 4 }}>
                        Язык
                      </p>
                      <div className="mood-lang-row">
                        {LANG_OPTIONS.map((lang) => (
                          <button
                            key={lang.id}
                            className={selectedLang === lang.id ? 'active' : ''}
                            onClick={() => setSelectedLang(lang.id)}
                          >
                            {lang.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="halftone-wave-wrap">
                <HalftoneWave isPlaying={isPlaying} />
              </div>
            </section>

            {/* Halftone Mix Cards Row */}
            {trendingTracks.length > 0 && (
              <section className="mix-cards-row">
                {[
                  {
                    id: 'foryou',
                    title: 'Для вас',
                    sub: trendingTracks.slice(0, 2).map((t) => t.artist).join(', ') || 'Подобрано под вкус',
                    art: trendingTracks[0]?.artwork,
                    query: 'пошлая молли',
                  },
                  {
                    id: 'discover',
                    title: 'Открытия',
                    sub: trendingTracks.slice(2, 4).map((t) => t.artist).join(', ') || 'Свежие находки',
                    art: trendingTracks[1]?.artwork,
                    query: 'перемотка',
                  },
                  {
                    id: 'new',
                    title: 'Новые имена',
                    sub: trendingTracks.slice(4, 6).map((t) => t.artist).join(', ') || 'Молодые артисты',
                    art: trendingTracks[2]?.artwork,
                    query: 'onda andar',
                  },
                  {
                    id: 'trackvibe',
                    title: 'Вкус по треку',
                    sub: currentTrack ? `${currentTrack.artist} — ${currentTrack.title}` : 'Пост-панк и инди',
                    art: currentTrack?.artwork || trendingTracks[3]?.artwork,
                    query: currentTrack ? currentTrack.artist : 'молчат дома',
                  },
                ].map((mix) => (
                  <div
                    key={mix.id}
                    className="mix-card"
                    onClick={() =>
                      startMyWave({
                        id: mix.id,
                        label: mix.title,
                        query: mix.query,
                        icon: 'auto_awesome',
                      })
                    }
                  >
                    <div className="mix-card-cover">
                      {mix.art && <img src={mix.art} alt={mix.title} loading="lazy" />}
                    </div>
                    <div>
                      <h3 className="mix-card-title">{mix.title}</h3>
                      <p className="mix-card-sub">{mix.sub}</p>
                    </div>
                  </div>
                ))}
              </section>
            )}

            {/* Compact 2-Row Recent Strip */}
            {(recentTracks.length > 0 || trendingTracks.length > 0) && (
              <section className="m3-section" style={{ gap: 12 }}>
                <div className="m3-section-header">
                  <h2
                    className="m3-section-title"
                    style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 4 }}
                    onClick={() => {
                      setLibraryFilter('recent');
                      setActiveTab('library');
                    }}
                  >
                    Недавнее
                    <Icon name="chevron_right" size={22} />
                  </h2>
                </div>
                <div className="recent-compact-grid">
                  {(recentTracks.length > 0 ? recentTracks : trendingTracks)
                    .slice(0, 12)
                    .map((track) => (
                      <div
                        key={`rc_${track.id}`}
                        className={`recent-compact-item ${currentTrack?.id === track.id ? 'active' : ''}`}
                        onClick={() =>
                          playTrackFromList(
                            track,
                            recentTracks.length > 0 ? recentTracks : trendingTracks
                          )
                        }
                      >
                        <div className="recent-compact-art">
                          {track.artwork ? (
                            <img src={track.artwork} alt={track.title} loading="lazy" />
                          ) : (
                            <div className="m3-art-placeholder small">
                              <Icon name="music_note" size={18} />
                            </div>
                          )}
                        </div>
                        <div className="recent-compact-info">
                          <div className="recent-compact-title">{track.title}</div>
                          <div className="recent-compact-artist">{track.artist}</div>
                        </div>
                        <span className="recent-compact-dur">
                          {track.durationMs > 0 ? formatTime(track.durationMs / 1000) : ''}
                        </span>
                      </div>
                    ))}
                </div>
              </section>
            )}

            {/* Genre Filter Chips */}
            <section className="m3-section">
              <div className="m3-section-header">
                <h2 className="m3-section-title">Сейчас в тренде</h2>
                <button
                  className="m3-icon-btn"
                  onClick={() => loadTrending(selectedGenre)}
                  title="Обновить"
                >
                  <Icon name="refresh" className={loadingTrending ? 'm3-spin' : ''} size={20} />
                </button>
              </div>

              <div className="m3-chips-row">
                {GENRE_CHIPS.map((g) => (
                  <button
                    key={g.id}
                    className={`m3-chip ${selectedGenre === g.id ? 'selected' : ''}`}
                    onClick={() => setSelectedGenre(g.id)}
                  >
                    {g.label}
                  </button>
                ))}
              </div>

              {loadingTrending ? (
                <div className="m3-skeleton-grid">
                  {Array.from({ length: 8 }).map((_, idx) => (
                    <div key={idx} className="m3-skeleton-card" />
                  ))}
                </div>
              ) : trendingTracks.length > 0 ? (
                <div className="m3-tracks-grid">
                  {trendingTracks.map((track) => (
                    <TrackCard
                      key={track.id}
                      track={track}
                      isActive={currentTrack?.id === track.id}
                      isPlaying={isPlaying}
                      isLiked={likedIds.has(track.id)}
                      onPlay={() => playTrackFromList(track, trendingTracks)}
                      onToggleLike={() => handleToggleLike(track)}
                      onAddToQueue={() => handleAddToQueue(track)}
                    />
                  ))}
                </div>
              ) : (
                !trendingError && (
                  <div className="m3-empty">
                    <Icon name="cloud_off" size={44} />
                    <h3>Треки не найдены</h3>
                    <button className="m3-btn-filled" onClick={() => setActiveTab('search')}>
                      Открыть поиск
                    </button>
                  </div>
                )
              )}
            </section>

            {recentTracks.length > 0 && (
              <section className="m3-section">
                <div className="m3-section-header">
                  <h2 className="m3-section-title">Недавно прослушано</h2>
                  <button
                    className="m3-btn-outlined"
                    onClick={() => {
                      setLibraryFilter('recent');
                      setActiveTab('library');
                    }}
                  >
                    Показать все
                  </button>
                </div>
                <div className="m3-tracks-list">
                  {recentTracks.slice(0, 5).map((track, i) => (
                    <TrackRow
                      key={track.id}
                      track={track}
                      index={i}
                      isActive={currentTrack?.id === track.id}
                      isPlaying={isPlaying}
                      isLiked={likedIds.has(track.id)}
                      onPlay={() => playTrackFromList(track, recentTracks)}
                      onToggleLike={() => handleToggleLike(track)}
                      onAddToQueue={() => handleAddToQueue(track)}
                    />
                  ))}
                </div>
              </section>
            )}
          </div>
        )}

        {/* SEARCH TAB */}
        {activeTab === 'search' && (
          <div className="m3-page">
            <header className="m3-hero">
              <div>
                <h1 className="m3-hero-title">Поиск музыки</h1>
                <p className="m3-hero-sub">
                  Ищи одновременно в SoundCloud, Spotify и локальных файлах — или вставь ссылку
                  SoundCloud
                </p>
              </div>
            </header>

            <div className="m3-search-shell">
              <Icon name="search" size={24} />
              <input
                type="text"
                className="m3-search-input"
                placeholder="Трек, артист или ссылка https://soundcloud.com/..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                autoFocus
              />
              {searching && <Icon name="progress_activity" className="m3-spin" size={22} />}
              {searchQuery && (
                <button
                  className="m3-icon-btn small"
                  onClick={() => setSearchQuery('')}
                  aria-label="Очистить поиск"
                >
                  <Icon name="close" size={20} />
                </button>
              )}
            </div>

            <div className="search-cat-tabs">
              {[
                { id: 'all', label: 'Все' },
                { id: 'tracks', label: 'Треки' },
                { id: 'artists', label: 'Артисты' },
                { id: 'albums', label: 'Альбомы' },
                { id: 'playlists', label: 'Плейлисты' },
                { id: 'genres', label: 'Жанры' },
                { id: 'lyrics', label: 'По тексту' },
              ].map((cat) => (
                <button
                  key={cat.id}
                  className={`search-cat-btn ${searchCategory === cat.id ? 'active' : ''}`}
                  onClick={() => setSearchCategory(cat.id as SearchCategory)}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            <div className="m3-chips-row">
              {[
                { id: 'all', label: 'Все площадки', color: 'var(--md-sys-color-primary)' },
                { id: 'soundcloud', label: 'SoundCloud', color: PROVIDER_META.soundcloud.color },
                {
                  id: 'spotify',
                  label: 'Spotify',
                  color: PROVIDER_META.spotify.color,
                },
                { id: 'local', label: 'Локальные', color: PROVIDER_META.local.color },
              ].map((p) => (
                <button
                  key={p.id}
                  className={`m3-chip ${searchPlatform === p.id ? 'selected' : ''}`}
                  onClick={() => setSearchPlatform(p.id as 'all' | ProviderId)}
                >
                  {p.id === 'soundcloud' || p.id === 'spotify' ? (
                    <img
                      src={p.id === 'soundcloud' ? '/soundcloud-icon.png' : '/spotify-icon.png'}
                      alt={p.label}
                      className="m3-provider-mini-icon"
                    />
                  ) : (
                    <span className="m3-chip-dot" style={{ backgroundColor: p.color }} />
                  )}
                  {p.label}
                </button>
              ))}
            </div>

            {searchError ? (
              <div className="m3-error-banner">
                <span>{searchError}</span>
                <button className="m3-btn-tonal" onClick={() => setActiveTab('sources')}>
                  Настроить
                </button>
              </div>
            ) : !searchQuery.trim() ? (
              <div className="m3-section">
                <h2 className="m3-section-title">Популярные запросы</h2>
                <div className="m3-chips-row">
                  {QUICK_SEARCHES.map((term) => (
                    <button key={term} className="m3-chip" onClick={() => setSearchQuery(term)}>
                      <Icon name="trending_up" size={16} />
                      {term}
                    </button>
                  ))}
                </div>
              </div>
            ) : (searchCategory === 'playlists' || searchCategory === 'albums') && playlistResults.length > 0 ? (
              <div className="playlists-grid">
                {playlistResults.map((pl) => (
                  <div
                    key={pl.id}
                    className="playlist-card"
                    onClick={async () => {
                      let tracks = pl.tracks || [];
                      if (tracks.length === 0 && pl.provider === 'spotify') {
                        showToast(`Загружаем плейлист «${pl.title}»...`);
                        tracks = await getSpotifyPlaylistTracks(pl.nativeId);
                      } else if (tracks.length === 0 && pl.permalinkUrl) {
                        showToast(`Загружаем плейлист «${pl.title}»...`);
                        const resolved = await resolveSoundCloudUrl(pl.permalinkUrl, scClientId);
                        tracks = resolved.tracks || [];
                      }
                      if (tracks.length > 0) {
                        setQueue(tracks);
                        setQueueIndex(0);
                        startPlayback(tracks[0]);
                        showToast(`Играет плейлист: ${pl.title} (${tracks.length})`);
                      } else {
                        showToast('В плейлисте нет доступных треков');
                      }
                    }}
                  >
                    <div className="playlist-card-art">
                      {pl.artwork ? (
                        <img src={pl.artwork} alt={pl.title} loading="lazy" />
                      ) : (
                        <div className="m3-art-placeholder">
                          <Icon name="queue_music" size={34} />
                        </div>
                      )}
                      <span
                        className="m3-provider-badge"
                        style={{ ['--badge-color' as string]: PROVIDER_META[pl.provider].color }}
                      >
                        {PROVIDER_META[pl.provider].short}
                      </span>
                    </div>
                    <div>
                      <h3 className="playlist-card-title">{pl.title}</h3>
                      <p className="playlist-card-sub">
                        {pl.author} · {pl.trackCount} треков
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            ) : searchResults.length > 0 || playlistResults.length > 0 ? (
              <div className="m3-section" style={{ gap: 22 }}>
                {searchCategory === 'all' && playlistResults.length > 0 && (
                  <div className="m3-section" style={{ gap: 12 }}>
                    <h2 className="m3-section-title">Плейлисты (SoundCloud & Spotify)</h2>
                    <div className="playlists-grid">
                      {playlistResults.slice(0, 6).map((pl) => (
                        <div
                          key={pl.id}
                          className="playlist-card"
                          onClick={async () => {
                            let tracks = pl.tracks || [];
                            if (tracks.length === 0 && pl.provider === 'spotify') {
                              showToast(`Загружаем «${pl.title}»...`);
                              tracks = await getSpotifyPlaylistTracks(pl.nativeId);
                            } else if (tracks.length === 0 && pl.permalinkUrl) {
                              showToast(`Загружаем «${pl.title}»...`);
                              const resolved = await resolveSoundCloudUrl(pl.permalinkUrl, scClientId);
                              tracks = resolved.tracks || [];
                            }
                            if (tracks.length > 0) {
                              setQueue(tracks);
                              setQueueIndex(0);
                              startPlayback(tracks[0]);
                              showToast(`Играет: ${pl.title}`);
                            } else {
                              showToast('Нет доступных треков');
                            }
                          }}
                        >
                          <div className="playlist-card-art">
                            {pl.artwork ? (
                              <img src={pl.artwork} alt={pl.title} loading="lazy" />
                            ) : (
                              <div className="m3-art-placeholder">
                                <Icon name="queue_music" size={30} />
                              </div>
                            )}
                            <span
                              className="m3-provider-badge"
                              style={{ ['--badge-color' as string]: PROVIDER_META[pl.provider].color }}
                            >
                              {PROVIDER_META[pl.provider].short}
                            </span>
                          </div>
                          <div>
                            <h3 className="playlist-card-title">{pl.title}</h3>
                            <p className="playlist-card-sub">
                              {pl.author} · {pl.trackCount} треков
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {searchResults.length > 0 && (
                  <div className="m3-tracks-list">
                    {searchResults.map((track, idx) => (
                      <TrackRow
                        key={track.id}
                        track={track}
                        index={idx}
                        isActive={currentTrack?.id === track.id}
                        isPlaying={isPlaying}
                        isLiked={likedIds.has(track.id)}
                        onPlay={() => playTrackFromList(track, searchResults)}
                        onToggleLike={() => handleToggleLike(track)}
                        onAddToQueue={() => handleAddToQueue(track)}
                      />
                    ))}
                  </div>
                )}
              </div>
            ) : (
              !searching && (
                <div className="m3-empty">
                  <Icon name="search_off" size={44} />
                  <h3>Ничего не найдено</h3>
                  <p>Попробуй другой запрос или переключи фильтр площадок</p>
                </div>
              )
            )}
          </div>
        )}

        {/* LIBRARY TAB */}
        {activeTab === 'library' && (
          <div className="m3-page">
            <header className="m3-hero">
              <div className="lib-top-tabs">
                <button
                  className={`lib-tab-btn ${libraryFilter === 'likes' ? 'active' : ''}`}
                  onClick={() => setLibraryFilter('likes')}
                >
                  Любимые
                </button>
                <button
                  className={`lib-tab-btn ${libraryFilter === 'recent' ? 'active' : ''}`}
                  onClick={() => setLibraryFilter('recent')}
                >
                  Недавние
                </button>
                <button
                  className={`lib-tab-btn ${libraryFilter === 'local' ? 'active' : ''}`}
                  onClick={() => setLibraryFilter('local')}
                >
                  Локальные
                </button>
                <button
                  className={`lib-tab-btn ${libraryFilter === 'spotify' ? 'active' : ''}`}
                  onClick={() => setLibraryFilter('spotify')}
                >
                  Spotify
                </button>
              </div>
              <button className="m3-icon-btn" onClick={() => fileInputRef.current?.click()} title="Импорт MP3 / FLAC">
                <Icon name="add" size={24} />
              </button>
            </header>

            <section className="lib-detail-hero">
              <div className="lib-detail-cover">
                <Icon name={libraryMeta.icon} filled={libraryMeta.filled} size={60} />
              </div>
              <div className="lib-detail-meta">
                <h1 className="lib-detail-title">{libraryMeta.title}</h1>
                <p className="lib-detail-sub">{libraryMeta.sub}</p>
                <span className="lib-detail-count">{libraryList.length} треков</span>
              </div>
            </section>

            <div className="lib-detail-toolbar">
              <div className="lib-detail-actions">
                <button
                  className="ref-play-pill"
                  disabled={libraryList.length === 0}
                  onClick={() => {
                    if (libraryList.length > 0) {
                      playTrackFromList(libraryList[0], libraryList);
                    }
                  }}
                >
                  <Icon name="play_arrow" filled size={20} />
                  Слушать
                </button>

                <button
                  className="ref-circle-btn"
                  title="Перемешать"
                  disabled={libraryList.length === 0}
                  onClick={() => {
                    if (libraryList.length === 0) return;
                    const shuffled = [...libraryList].sort(() => Math.random() - 0.5);
                    setQueue(shuffled);
                    setQueueIndex(0);
                    setShuffle(true);
                    startPlayback(shuffled[0]);
                    showToast('Перемешанное воспроизведение');
                  }}
                >
                  <Icon name="shuffle" size={19} />
                </button>

                <button
                  className="lib-action-pill"
                  disabled={libraryList.length === 0}
                  onClick={() => {
                    if (libraryList.length === 0) return;
                    setQueue((prev) => {
                      const existing = new Set(prev.map((t) => t.id));
                      const toAdd = libraryList.filter((t) => !existing.has(t.id));
                      if (toAdd.length === 0) {
                        showToast('Все треки уже в очереди');
                        return prev;
                      }
                      showToast(`Добавлено в очередь: ${toAdd.length}`);
                      return [...prev, ...toAdd];
                    });
                  }}
                >
                  <Icon name="playlist_add" size={19} />
                  В очередь
                </button>

                <button
                  className="ref-circle-btn"
                  title={libraryFilter === 'local' ? 'Импорт MP3 / FLAC' : 'Экспорт в JSON'}
                  onClick={() => {
                    if (libraryFilter === 'local') fileInputRef.current?.click();
                    else handleExportLibrary();
                  }}
                >
                  <Icon name={libraryFilter === 'local' ? 'upload_file' : 'download'} size={19} />
                </button>
              </div>

              <div className="lib-detail-actions">
                <button
                  className="lib-action-pill"
                  onClick={() =>
                    setLibrarySort((s) =>
                      s === 'default' ? 'title' : s === 'title' ? 'artist' : 'default'
                    )
                  }
                  title="Сортировка"
                >
                  <Icon name="sort" size={18} />
                  {librarySort === 'default'
                    ? 'По порядку'
                    : librarySort === 'title'
                    ? 'По названию'
                    : 'По автору'}
                </button>

                <div className="lib-inline-search">
                  <Icon name="search" size={17} />
                  <input
                    type="text"
                    placeholder="Найти"
                    value={librarySearch}
                    onChange={(e) => setLibrarySearch(e.target.value)}
                  />
                  {librarySearch && (
                    <button
                      onClick={() => setLibrarySearch('')}
                      style={{ display: 'inline-flex', color: 'var(--md-sys-color-on-surface-variant)' }}
                      aria-label="Очистить"
                    >
                      <Icon name="close" size={16} />
                    </button>
                  )}
                </div>
              </div>
            </div>

            {libraryList.length > 0 ? (
              <div className="m3-tracks-list">
                {libraryList.map((track, idx) => (
                  <TrackRow
                    key={track.id}
                    track={track}
                    index={idx}
                    isActive={currentTrack?.id === track.id}
                    isPlaying={isPlaying}
                    isLiked={likedIds.has(track.id)}
                    onPlay={() => playTrackFromList(track, libraryList)}
                    onToggleLike={() => handleToggleLike(track)}
                    onAddToQueue={() => handleAddToQueue(track)}
                  />
                ))}
              </div>
            ) : (
              <div className="m3-empty">
                <Icon
                  name={
                    libraryFilter === 'local'
                      ? 'audio_file'
                      : libraryFilter === 'spotify'
                      ? 'graphic_eq'
                      : 'favorite'
                  }
                  size={44}
                />
                <h3>
                  {libraryFilter === 'likes'
                    ? 'Пока нет любимых треков'
                    : libraryFilter === 'recent'
                    ? 'История пуста'
                    : libraryFilter === 'spotify'
                    ? 'Spotify не подключён или треков нет'
                    : 'Локальные файлы не добавлены'}
                </h3>
                {libraryFilter === 'spotify' && (
                  <button className="m3-btn-filled" onClick={() => setActiveTab('sources')}>
                    Подключить Spotify
                  </button>
                )}
                {libraryFilter === 'local' && (
                  <button className="m3-btn-filled" onClick={() => fileInputRef.current?.click()}>
                    Выбрать файлы
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* FULL CATEGORIZED SETTINGS & PLUS TAB */}
        {activeTab === 'sources' && user && (
            <SettingsView
            user={user}
            syncing={syncing}
            likedCount={likedTracks.length}
            recentCount={recentTracks.length}
            themeMode={themeMode}
            seedHex={seedHex}
            dynamicColorEnabled={dynamicColorEnabled}
            snowEnabled={snowEnabled}
            wavyBarEnabled={wavyBarEnabled}
            animationsEnabled={animationsEnabled}
            bgImageUrl={bgImageUrl}
            bgBlur={bgBlur}
            bgOpacity={bgOpacity}
            playbackRate={playbackRate}
            autoplayEnabled={autoplayEnabled}
            spotifyBridgeEnabled={spotifyBridgeEnabled}
            volume={volume}
            isMuted={isMuted}
            onUserUpdated={(updated) => setUser(updated)}
            onLogout={() => {
              setUser(null);
              showToast('Ты вышел из аккаунта');
            }}
            onThemeMode={setThemeMode}
            onSeedHex={(hex) => {
              setSeedHex(hex);
              setExtractedHex(null);
            }}
            onDynamicColor={setDynamicColorEnabled}
            onSnow={setSnowEnabled}
            onWavyBar={setWavyBarEnabled}
            onAnimations={setAnimationsEnabled}
            onBgImageUrl={setBgImageUrl}
            onBgBlur={setBgBlur}
            onBgOpacity={setBgOpacity}
            onPlaybackRate={setPlaybackRate}
            onAutoplay={setAutoplayEnabled}
            onSpotifyBridge={setSpotifyBridgeEnabled}
            onVolumeChange={handleVolumeChange}
            onToggleMute={() => setIsMuted((m) => !m)}
            onExportLibrary={handleExportLibrary}
            onClearHistory={() => {
              setRecentTracks([]);
              showToast('История очищена');
            }}
            onToast={showToast}
          />
        )}
        {/* PROFILE TAB */}
        {activeTab === 'profile' && user && (
          <ProfileView
            user={viewingProfile ? viewingProfile.user : user}
            isOwnProfile={!viewingProfile || viewingProfile.user.id === user.id}
            likedTracks={viewingProfile ? viewingProfile.likes : likedTracks}
            recentTracks={viewingProfile ? viewingProfile.recent : recentTracks}
            currentTrack={currentTrack}
            isPlaying={isPlaying}
            likedIds={likedIds}
            onPlayTrack={playTrackFromList}
            onToggleLike={handleToggleLike}
            onAddToQueue={handleAddToQueue}
            onOpenSettings={() => setActiveTab('sources')}
            onBack={() => {
              setViewingProfile(null);
              setActiveTab('social');
            }}
          />
        )}

        {/* SOCIAL / COMMUNITY TAB (Chats & Listeners Leaderboard) */}
        {activeTab === 'social' && (
          <div className="m3-page">
            <header className="m3-hero">
              <div>
                <h1 className="m3-hero-title">Сообщество</h1>
                <p className="m3-hero-sub">Общий чат и рейтинг слушателей Flamed</p>
              </div>
              <button className="m3-btn-tonal" onClick={loadSocial}>
                <Icon name="refresh" size={18} />
                Обновить
              </button>
            </header>

            <section className="m3-section">
              <h2 className="m3-section-title">Общий чат</h2>
              <div className="social-chat-box">
                <div className="social-messages">
                  {chatMessages.map((msg) => (
                    <div key={msg.id} className="social-msg">
                      <span
                        className="m3-avatar"
                        style={{
                          width: 32,
                          height: 32,
                          fontSize: 12,
                          backgroundColor: msg.avatarColor || '#fff',
                          color: msg.avatarColor === '#ffffff' ? '#09090b' : '#fff',
                        }}
                      >
                        {msg.author.charAt(0).toUpperCase()}
                      </span>
                      <div>
                        <div className="social-msg-author">{msg.author}</div>
                        <div className="social-msg-text">{msg.text}</div>
                      </div>
                    </div>
                  ))}
                </div>

                <form
                  style={{ display: 'flex', gap: 10 }}
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const clean = chatDraft.trim();
                    if (!clean) return;
                    try {
                      const res = await sendChatMessage(clean);
                      setChatMessages((prev) => [...prev, res.message]);
                      setChatDraft('');
                    } catch (err) {
                      showToast(err instanceof Error ? err.message : 'Ошибка отправки');
                    }
                  }}
                >
                  <input
                    type="text"
                    className="m3-input"
                    placeholder="Написать в общий чат..."
                    value={chatDraft}
                    onChange={(e) => setChatDraft(e.target.value)}
                  />
                  <button type="submit" className="m3-btn-filled">
                    <Icon name="send" size={18} />
                  </button>
                </form>
              </div>
            </section>

            <section className="m3-section">
              <h2 className="m3-section-title">Слушатели</h2>
              <ListenersLeaderboard
                listeners={socialListeners}
                currentUser={user}
                myPlays={recentTracks.length}
                myLikes={likedTracks.length}
                onOpenUser={async (userId) => {
                  if (user && userId === user.id) {
                    setViewingProfile(null);
                    setActiveTab('profile');
                    return;
                  }
                  try {
                    const data = await fetchPublicProfile(userId);
                    setViewingProfile(data);
                    setActiveTab('profile');
                  } catch (err) {
                    showToast(err instanceof Error ? err.message : 'Не удалось открыть профиль');
                  }
                }}
              />
            </section>
          </div>
        )}

        {/* ADMIN PANEL TAB (vampir only) */}
        {activeTab === 'admin' && user?.isAdmin && (
          <div className="m3-page">
            <header className="m3-hero">
              <div>
                <h1 className="m3-hero-title">Админ-панель</h1>
                <p className="m3-hero-sub">
                  Управление пользователями и статистика сервера Flamed ({user.email})
                </p>
              </div>
              <button className="m3-btn-tonal" onClick={loadAdminPanel} disabled={loadingAdmin}>
                <Icon
                  name={loadingAdmin ? 'progress_activity' : 'refresh'}
                  className={loadingAdmin ? 'm3-spin' : ''}
                  size={18}
                />
                Обновить
              </button>
            </header>

            <div className="admin-stats-grid">
              <div className="admin-stat-card">
                <span className="admin-stat-value">{adminData?.stats.usersCount ?? '—'}</span>
                <span className="admin-stat-label">Пользователей</span>
              </div>
              <div className="admin-stat-card">
                <span className="admin-stat-value">{adminData?.stats.activeSessions ?? '—'}</span>
                <span className="admin-stat-label">Активных сессий</span>
              </div>
              <div className="admin-stat-card">
                <span className="admin-stat-value">{adminData?.stats.totalLikes ?? '—'}</span>
                <span className="admin-stat-label">Всего лайков</span>
              </div>
              <div className="admin-stat-card">
                <span className="admin-stat-value">{adminData?.stats.totalRecent ?? '—'}</span>
                <span className="admin-stat-label">Прослушиваний</span>
              </div>
            </div>

            <div className="m3-cards-grid">
              <div className="m3-card">
                <div className="m3-card-head">
                  <div className="m3-card-brand">
                    <div
                      className="m3-provider-icon"
                      style={{ background: PROVIDER_META.soundcloud.color }}
                    >
                      <Icon name="key" size={22} />
                    </div>
                    <div>
                      <h3 style={{ margin: 0 }}>Ключи интеграций (Admin)</h3>
                      <span style={{ fontSize: 13, color: 'var(--md-sys-color-on-surface-variant)' }}>
                        Видно только администратору vampir
                      </span>
                    </div>
                  </div>
                </div>

                <div>
                  <label className="m3-field-label" htmlFor="admin-sc-id">
                    SoundCloud Client ID
                  </label>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <input
                      id="admin-sc-id"
                      type="text"
                      className="m3-input"
                      value={scClientIdDraft}
                      onChange={(e) => setScClientIdDraft(e.target.value)}
                    />
                    <button
                      className="m3-btn-filled"
                      onClick={handleVerifySc}
                      disabled={scStatus === 'checking' || !scClientIdDraft.trim()}
                    >
                      <Icon
                        name={scStatus === 'checking' ? 'progress_activity' : 'verified'}
                        className={scStatus === 'checking' ? 'm3-spin' : ''}
                        size={18}
                      />
                    </button>
                  </div>
                  {scStatusMsg && (
                    <div
                      style={{
                        marginTop: 6,
                        fontSize: 12.5,
                        color: scStatus === 'ok' ? '#4ade80' : 'var(--md-sys-color-error)',
                      }}
                    >
                      {scStatusMsg}
                    </div>
                  )}
                </div>

                <div>
                  <label className="m3-field-label" htmlFor="admin-sp-id">
                    Spotify Client ID
                  </label>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <input
                      id="admin-sp-id"
                      type="text"
                      className="m3-input"
                      value={spotifyClientIdDraft}
                      onChange={(e) => setSpotifyClientIdDraft(e.target.value)}
                    />
                    <button
                      className="m3-btn-tonal"
                      onClick={() => {
                        setSpotifyClientId(spotifyClientIdDraft.trim());
                        showToast('Spotify Client ID обновлён');
                      }}
                    >
                      Сохранить
                    </button>
                  </div>
                </div>

                <div>
                  <span className="m3-field-label">Spotify Redirect URI</span>
                  <div className="m3-code-copy">
                    <span style={{ flex: 1 }}>{getSpotifyRedirectUri()}</span>
                    <button
                      className="m3-icon-btn small"
                      onClick={() => {
                        navigator.clipboard?.writeText(getSpotifyRedirectUri());
                        showToast('Скопировано');
                      }}
                    >
                      <Icon name="content_copy" size={16} />
                    </button>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  {spotifyConnected ? (
                    <button
                      className="m3-btn-outlined"
                      onClick={() => {
                        disconnectSpotify();
                        setSpotifyProfile(null);
                        setSpotifySavedTracks([]);
                        showToast('Spotify отключён');
                      }}
                    >
                      <Icon name="link_off" size={18} />
                      Отключить Spotify
                    </button>
                  ) : (
                    <button
                      className="m3-btn-filled"
                      style={{ background: PROVIDER_META.spotify.color, color: '#000' }}
                      onClick={() => startSpotifyLogin(spotifyClientId)}
                    >
                      <Icon name="login" size={18} />
                      Войти через Spotify
                    </button>
                  )}
                </div>
              </div>

              <div className="m3-card">
                <div className="m3-card-head">
                  <div className="m3-card-brand">
                    <div
                      className="m3-provider-icon"
                      style={{ background: 'var(--md-sys-color-primary)', color: 'var(--md-sys-color-on-primary)' }}
                    >
                      <Icon name="group" size={22} />
                    </div>
                    <div>
                      <h3 style={{ margin: 0 }}>Пользователи</h3>
                      <span style={{ fontSize: 13, color: 'var(--md-sys-color-on-surface-variant)' }}>
                        Зарегистрированные аккаунты
                      </span>
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  <input
                    type="text"
                    className="m3-input"
                    placeholder="Поиск пользователя..."
                    value={adminUserSearch}
                    onChange={(e) => setAdminUserSearch(e.target.value)}
                    style={{ height: 38, flex: 1, minWidth: 160 }}
                  />
                  <button
                    className="m3-btn-outlined"
                    style={{ height: 38, padding: '0 14px', fontSize: 12.5 }}
                    onClick={async () => {
                      try {
                        await clearAdminChat();
                        setChatMessages([]);
                        showToast('Общий чат очищен');
                      } catch (err) {
                        showToast(err instanceof Error ? err.message : 'Ошибка очистки чата');
                      }
                    }}
                  >
                    <Icon name="cleaning_services" size={16} />
                    Очистить чат
                  </button>
                </div>

                <div className="admin-users-list">
                  {adminData?.users && adminData.users.length > 0 ? (
                    adminData.users
                      .filter(
                        (u) =>
                          !adminUserSearch.trim() ||
                          u.name.toLowerCase().includes(adminUserSearch.trim().toLowerCase()) ||
                          u.email.toLowerCase().includes(adminUserSearch.trim().toLowerCase())
                      )
                      .map((u) => (
                      <div key={u.id} className="admin-user-row">
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <span className="m3-avatar" style={{ backgroundColor: u.avatarColor }}>
                            {u.name.charAt(0).toUpperCase()}
                          </span>
                          <div>
                            <div style={{ fontWeight: 700, fontSize: 14, display: 'flex', alignItems: 'center', gap: 6 }}>
                              {u.name}
                              {u.isAdmin && <span className="m3-badge ok">Admin</span>}
                            </div>
                            <div style={{ fontSize: 12, color: 'var(--md-sys-color-on-surface-variant)' }}>
                              {u.email} · {u.likesCount} лайков · {u.recentCount} в истории
                            </div>
                          </div>
                        </div>

                        {u.id !== user.id && (
                          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                            <button
                              className="m3-icon-btn small"
                              title={u.isPlus ? 'Снять Plus' : 'Выдать Plus на 30 дней'}
                              onClick={async () => {
                                try {
                                  const res = await toggleUserPlusAdmin(u.id);
                                  showToast(
                                    res.user.isPlus
                                      ? `Plus выдан для ${u.email}`
                                      : `Plus снят с ${u.email}`
                                  );
                                  loadAdminPanel();
                                } catch (err) {
                                  showToast(err instanceof Error ? err.message : 'Ошибка');
                                }
                              }}
                            >
                              <Icon name="diamond" filled={Boolean(u.isPlus)} size={19} />
                            </button>
                            <button
                              className="m3-icon-btn small"
                              title={u.isAdmin ? 'Снять права админа' : 'Выдать права админа'}
                              onClick={async () => {
                                try {
                                  const res = await toggleAdminRole(u.id);
                                  showToast(
                                    res.user.isAdmin
                                      ? `Выданы права Admin для ${u.email}`
                                      : `Права Admin сняты с ${u.email}`
                                  );
                                  loadAdminPanel();
                                } catch (err) {
                                  showToast(err instanceof Error ? err.message : 'Ошибка');
                                }
                              }}
                            >
                              <Icon name="shield" filled={u.isAdmin} size={19} />
                            </button>
                            <button
                              className="m3-icon-btn small"
                              title="Удалить пользователя"
                              onClick={async () => {
                                try {
                                  await deleteAdminUser(u.id);
                                  showToast(`Аккаунт ${u.email} удалён`);
                                  loadAdminPanel();
                                } catch (err) {
                                  showToast(err instanceof Error ? err.message : 'Ошибка удаления');
                                }
                              }}
                            >
                              <Icon name="delete" size={19} />
                            </button>
                          </div>
                        )}
                      </div>
                    ))
                  ) : (
                    <div style={{ fontSize: 13, color: 'var(--md-sys-color-on-surface-variant)' }}>
                      {loadingAdmin ? 'Загрузка...' : 'Нет данных'}
                    </div>
                  )}
                </div>
              </div>
              <div className="m3-card" style={{ gridColumn: '1 / -1' }}>
                <div className="m3-card-head">
                  <div className="m3-card-brand">
                    <div
                      className="m3-provider-icon"
                      style={{
                        background: 'var(--md-sys-color-primary-container)',
                        color: 'var(--md-sys-color-on-primary-container)',
                      }}
                    >
                      <Icon name="vpn_key" size={22} />
                    </div>
                    <div>
                      <h3 style={{ margin: 0 }}>Ключи активации Flamed Plus</h3>
                      <span style={{ fontSize: 13, color: 'var(--md-sys-color-on-surface-variant)' }}>
                        Создавай одноразовые промокоды на 7, 30, 90 или 365 дней
                      </span>
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                  {[7, 30, 90, 365].map((d) => (
                    <button
                      key={d}
                      className={`m3-chip ${newKeyDays === d ? 'selected' : ''}`}
                      onClick={() => setNewKeyDays(d)}
                    >
                      {d} дн.
                    </button>
                  ))}
                  <button
                    className="m3-btn-filled"
                    onClick={async () => {
                      try {
                        const res = await createAdminPlusKey(newKeyDays);
                        setAdminPlusKeys((prev) => [res.key, ...prev]);
                        navigator.clipboard?.writeText(res.key.code);
                        showToast(`Создан и скопирован: ${res.key.code}`);
                      } catch (err) {
                        showToast(err instanceof Error ? err.message : 'Ошибка создания ключа');
                      }
                    }}
                  >
                    <Icon name="add" size={18} />
                    Сгенерировать ключ
                  </button>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {adminPlusKeys.length > 0 ? (
                    adminPlusKeys.slice(0, 12).map((k) => (
                      <div key={k.id} className="admin-key-row">
                        <span style={{ fontWeight: 700, opacity: k.usedBy ? 0.5 : 1 }}>{k.code}</span>
                        <span style={{ fontSize: 12, color: 'var(--md-sys-color-on-surface-variant)' }}>
                          {k.days} дн. · {k.usedBy ? `Использован: ${k.usedBy}` : 'Свободен'}
                        </span>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                          {!k.usedBy && (
                            <button
                              className="m3-icon-btn small"
                              title="Скопировать ключ"
                              onClick={() => {
                                navigator.clipboard?.writeText(k.code);
                                showToast('Ключ скопирован');
                              }}
                            >
                              <Icon name="content_copy" size={16} />
                            </button>
                          )}
                          <button
                            className="m3-icon-btn small"
                            title="Удалить ключ"
                            onClick={async () => {
                              try {
                                await deleteAdminPlusKey(k.id);
                                setAdminPlusKeys((prev) => prev.filter((item) => item.id !== k.id));
                                showToast('Ключ удалён');
                              } catch (err) {
                                showToast(err instanceof Error ? err.message : 'Ошибка удаления');
                              }
                            }}
                          >
                            <Icon name="delete" size={16} />
                          </button>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div style={{ fontSize: 13, color: 'var(--md-sys-color-on-surface-variant)' }}>
                      Ключи ещё не созданы
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* ============ DOCKED BOTTOM PLAYER BAR ============ */}
      <footer className="m3-player-bar">
        <div
          className="player-bg-progress"
          style={{ width: `${duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0}%` }}
        />
        <div className="m3-player-left">
          <div
            className="m3-player-art"
            onClick={() => currentTrack && setShowNowPlaying(true)}
            title="Развернуть плеер"
          >
            {currentTrack?.artwork ? (
              <img src={currentTrack.artwork} alt={currentTrack.title} />
            ) : (
              <div className="m3-art-placeholder">
                <Icon name="music_note" size={24} />
              </div>
            )}
          </div>

          <div
            className="m3-player-meta"
            onClick={() => currentTrack && setShowNowPlaying(true)}
          >
            <span className="m3-player-title">
              {currentTrack ? currentTrack.title : 'Ничего не играет'}
            </span>
            <span className="m3-player-artist">
              {currentTrack ? (
                <>
                  <span
                    className="m3-provider-dot"
                    style={{ backgroundColor: PROVIDER_META[currentTrack.provider].color }}
                  />
                  {currentTrack.artist}
                </>
              ) : (
                'Выбери трек из ленты или поиска'
              )}
            </span>
          </div>

          {currentTrack && (
            <button
              className={`m3-icon-btn small ${likedIds.has(currentTrack.id) ? 'liked' : ''}`}
              onClick={() => handleToggleLike(currentTrack)}
              title="В любимые"
            >
              <Icon name="favorite" filled={likedIds.has(currentTrack.id)} size={20} />
            </button>
          )}
        </div>

        <div className="m3-player-center">
          <div className="m3-player-controls">
            <button
              className={`m3-icon-btn small ${shuffle ? 'active' : ''}`}
              onClick={() => setShuffle((s) => !s)}
              title="Перемешать"
            >
              <Icon name="shuffle" size={20} />
            </button>
            <button className="m3-icon-btn" onClick={handlePrev} title="Предыдущий">
              <Icon name="skip_previous" filled size={24} />
            </button>
            <button
              className={`m3-play-fab ${isPlaying ? 'playing' : ''}`}
              onClick={handleTogglePlay}
              disabled={!currentTrack}
              title={isPlaying ? 'Пауза' : 'Воспроизвести'}
            >
              {isBuffering ? (
                <Icon name="progress_activity" className="m3-spin" size={24} />
              ) : (
                <Icon name={isPlaying ? 'pause' : 'play_arrow'} filled size={28} />
              )}
            </button>
            <button className="m3-icon-btn" onClick={handleNext} title="Следующий">
              <Icon name="skip_next" filled size={24} />
            </button>
            <button
              className={`m3-icon-btn small ${repeatMode !== 'off' ? 'active' : ''}`}
              onClick={() =>
                setRepeatMode((m) => (m === 'off' ? 'all' : m === 'all' ? 'one' : 'off'))
              }
              title="Повтор"
            >
              <Icon name={repeatMode === 'one' ? 'repeat_one' : 'repeat'} size={20} />
            </button>
          </div>

          <div className="m3-progress-row">
            <span className="m3-time">{formatTime(currentTime)}</span>
            <WavyProgressBar
              currentTime={currentTime}
              duration={duration}
              isPlaying={isPlaying && wavyBarEnabled}
              onSeek={handleSeek}
              compact
            />
            <span className="m3-time">{formatTime(duration)}</span>
          </div>
        </div>

        <div className="m3-player-right">
          <button
            className={`m3-icon-btn small ${showQueue ? 'active' : ''}`}
            onClick={() => setShowQueue((q) => !q)}
            title="Очередь"
          >
            <Icon name="queue_music" size={21} />
          </button>

          <VolumeControl
            volume={volume}
            isMuted={isMuted}
            onChange={handleVolumeChange}
            onToggleMute={() => setIsMuted((m) => !m)}
            showPercent
          />

          {currentTrack && (
            <button
              className="m3-icon-btn small"
              onClick={() => setShowNowPlaying(true)}
              title="На весь экран"
            >
              <Icon name="open_in_full" size={19} />
            </button>
          )}
        </div>
      </footer>

      {/* ============ FULLSCREEN NOW PLAYING ============ */}
      {showNowPlaying && currentTrack && (
        <div className="m3-now-playing" role="dialog" aria-label="Сейчас играет">
          <div className="m3-np-header">
            <button
              className="m3-icon-btn"
              onClick={() => setShowNowPlaying(false)}
              title="Свернуть"
            >
              <Icon name="keyboard_arrow_down" size={30} />
            </button>
            <span className="m3-status-pill">
              <span
                className="m3-provider-dot"
                style={{ backgroundColor: PROVIDER_META[currentTrack.provider].color }}
              />
              {PROVIDER_META[currentTrack.provider].name}
            </span>
            <button
              className="m3-icon-btn"
              onClick={() => {
                setShowNowPlaying(false);
                setShowQueue(true);
              }}
              title="Очередь"
            >
              <Icon name="queue_music" size={24} />
            </button>
          </div>

          <div className="m3-np-content">
            <div className={`m3-np-art ${isPlaying ? 'playing' : ''}`}>
              {currentTrack.artwork ? (
                <img src={currentTrack.artwork} alt={currentTrack.title} />
              ) : (
                <div className="m3-art-placeholder">
                  <Icon name="music_note" size={96} />
                </div>
              )}
            </div>

            <div className="m3-np-controls-panel">
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'flex-start',
                  gap: 16,
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <h2 className="m3-np-title">{currentTrack.title}</h2>
                  <p className="m3-np-artist">{currentTrack.artist}</p>
                </div>
                <button
                  className={`m3-icon-btn ${likedIds.has(currentTrack.id) ? 'liked' : ''}`}
                  onClick={() => handleToggleLike(currentTrack)}
                >
                  <Icon name="favorite" filled={likedIds.has(currentTrack.id)} size={28} />
                </button>
              </div>

              {playerError && <div className="m3-error-banner">{playerError}</div>}

              <div>
                <WavyProgressBar
                  currentTime={currentTime}
                  duration={duration}
                  isPlaying={isPlaying && wavyBarEnabled}
                  onSeek={handleSeek}
                />
                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 4 }}>
                  <span className="m3-time">{formatTime(currentTime)}</span>
                  <span className="m3-time">{formatTime(duration)}</span>
                </div>
              </div>

              <div className="m3-np-transport">
                <button
                  className={`m3-icon-btn ${shuffle ? 'active' : ''}`}
                  onClick={() => setShuffle((s) => !s)}
                >
                  <Icon name="shuffle" size={24} />
                </button>
                <button className="m3-icon-btn" onClick={handlePrev}>
                  <Icon name="skip_previous" filled size={36} />
                </button>
                <button
                  className={`m3-play-fab large ${isPlaying ? 'playing' : ''}`}
                  onClick={handleTogglePlay}
                >
                  {isBuffering ? (
                    <Icon name="progress_activity" className="m3-spin" size={34} />
                  ) : (
                    <Icon name={isPlaying ? 'pause' : 'play_arrow'} filled size={40} />
                  )}
                </button>
                <button className="m3-icon-btn" onClick={handleNext}>
                  <Icon name="skip_next" filled size={36} />
                </button>
                <button
                  className={`m3-icon-btn ${repeatMode !== 'off' ? 'active' : ''}`}
                  onClick={() =>
                    setRepeatMode((m) => (m === 'off' ? 'all' : m === 'all' ? 'one' : 'off'))
                  }
                >
                  <Icon name={repeatMode === 'one' ? 'repeat_one' : 'repeat'} size={24} />
                </button>
              </div>

              <VolumeControl
                volume={volume}
                isMuted={isMuted}
                onChange={handleVolumeChange}
                onToggleMute={() => setIsMuted((m) => !m)}
                showPercent
                wide
              />
            </div>
          </div>
        </div>
      )}

      {/* ============ QUEUE DRAWER ============ */}
      {showQueue && (
        <div className="m3-drawer-backdrop" onClick={() => setShowQueue(false)}>
          <div className="m3-drawer" onClick={(e) => e.stopPropagation()}>
            <div className="m3-drawer-header">
              <h3>Очередь ({queue.length})</h3>
              <div style={{ display: 'flex', gap: 6 }}>
                {queue.length > 0 && (
                  <button
                    className="m3-btn-outlined"
                    style={{ height: 34, padding: '0 14px', fontSize: 12.5 }}
                    onClick={() => {
                      setQueue([]);
                      setQueueIndex(-1);
                      audioRef.current?.pause();
                      setIsPlaying(false);
                    }}
                  >
                    Очистить
                  </button>
                )}
                <button className="m3-icon-btn small" onClick={() => setShowQueue(false)}>
                  <Icon name="close" size={22} />
                </button>
              </div>
            </div>

            <div className="m3-drawer-body">
              {queue.length === 0 ? (
                <div className="m3-empty">
                  <Icon name="queue_music" size={40} />
                  <p>Очередь пока пуста</p>
                </div>
              ) : (
                queue.map((track, idx) => (
                  <TrackRow
                    key={`${track.id}_${idx}`}
                    track={track}
                    index={idx}
                    isActive={idx === queueIndex}
                    isPlaying={isPlaying}
                    isLiked={likedIds.has(track.id)}
                    onPlay={() => {
                      setQueueIndex(idx);
                      startPlayback(track);
                    }}
                    onToggleLike={() => handleToggleLike(track)}
                    onRemove={() => {
                      setQueue((prev) => prev.filter((_, i) => i !== idx));
                      if (idx < queueIndex) setQueueIndex((q) => q - 1);
                      else if (idx === queueIndex) setQueueIndex(-1);
                    }}
                  />
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* ============ MANDATORY FULLSCREEN AUTH GATE ============ */}
      {authChecked && !user && (
        <AuthModal
          initialMode="login"
          mandatory
          onSuccess={(authedUser, data, isRegister) => {
            setUser(authedUser);
            if (!isRegister) {
              if (data?.likes?.length) setLikedTracks(data.likes);
              if (data?.recent?.length) setRecentTracks(data.recent);
            }
            showToast(
              isRegister
                ? `Добро пожаловать, ${authedUser.name}!`
                : `С возвращением, ${authedUser.name}!`
            );
          }}
        />
      )}

      {/* ============ OPTIONAL AUTH MODAL ============ */}
      {showAuthModal && user && (
        <AuthModal
          initialMode={authModalMode}
          onClose={() => setShowAuthModal(false)}
          onSuccess={(authedUser, data, isRegister) => {
            setUser(authedUser);
            if (!isRegister) {
              if (data?.likes?.length) setLikedTracks(data.likes);
              if (data?.recent?.length) setRecentTracks(data.recent);
            }
            showToast(
              isRegister
                ? `Добро пожаловать, ${authedUser.name}!`
                : `С возвращением, ${authedUser.name}!`
            );
          }}
        />
      )}

      {/* ============ FLOATING COMMAND SEARCH BAR (Ctrl+K) ============ */}
      {showCmdSearch && (
        <div className="cmd-search-backdrop" onClick={() => setShowCmdSearch(false)}>
          <div className="cmd-search-bar" onClick={(e) => e.stopPropagation()}>
            <Icon name="search" size={20} />
            <input
              type="text"
              placeholder="Что включить?"
              value={searchQuery}
              autoFocus
              onChange={(e) => {
                setSearchQuery(e.target.value);
                if (activeTab !== 'search') setActiveTab('search');
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  setActiveTab('search');
                  setShowCmdSearch(false);
                }
              }}
            />
            <div className="cmd-provider-pills">
              <button
                className={`cmd-provider-dot-btn ${searchPlatform === 'all' || searchPlatform === 'soundcloud' ? 'active' : ''}`}
                style={{ background: 'rgba(255, 85, 0, 0.14)', padding: 5 }}
                title="SoundCloud"
                onClick={() => setSearchPlatform((p) => (p === 'soundcloud' ? 'all' : 'soundcloud'))}
              >
                <img src="/soundcloud-icon.png" alt="SoundCloud" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
              </button>
              <button
                className={`cmd-provider-dot-btn ${searchPlatform === 'all' || searchPlatform === 'spotify' ? 'active' : ''}`}
                style={{ background: 'rgba(29, 185, 84, 0.14)', padding: 4 }}
                title="Spotify"
                onClick={() => setSearchPlatform((p) => (p === 'spotify' ? 'all' : 'spotify'))}
              >
                <img src="/spotify-icon.png" alt="Spotify" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
              </button>
            </div>
            <button
              className="m3-icon-btn small"
              onClick={() => setShowCmdSearch(false)}
              aria-label="Закрыть"
            >
              <Icon name="close" size={18} />
            </button>
          </div>
        </div>
      )}

      {toast && <div className="m3-toast">{toast}</div>}
    </div>
  );
}
