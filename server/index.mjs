import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const DATA_DIR = path.join(__dirname, 'data');
const USERS_FILE = path.join(DATA_DIR, 'users.json');
const SESSIONS_FILE = path.join(DATA_DIR, 'sessions.json');
const CHAT_FILE = path.join(DATA_DIR, 'chat.json');
const PLUS_KEYS_FILE = path.join(DATA_DIR, 'plus_keys.json');

// Lightweight .env loader (no extra dependency needed)
function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  const content = fs.readFileSync(filePath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIndex = line.indexOf('=');
    if (eqIndex === -1) continue;
    const key = line.slice(0, eqIndex).trim();
    const val = line.slice(eqIndex + 1).trim().replace(/^["']|["']$/g, '');
    if (!(key in process.env)) {
      process.env[key] = val;
    }
  }
}

loadEnvFile(path.join(ROOT_DIR, '.env'));

const PORT = Number(process.env.PORT || 3001);
const DEFAULT_SC_CLIENT_ID = process.env.SOUNDCLOUD_CLIENT_ID || 'QhVEWrrJKvW4uSU5u5EoI0FTXYUGzy5k';
const DEFAULT_SPOTIFY_CLIENT_ID = process.env.SPOTIFY_CLIENT_ID || '7e60c247e7c14558b64ca859f6b38569';
const DEFAULT_SPOTIFY_CLIENT_SECRET = process.env.SPOTIFY_CLIENT_SECRET || '';
const SC_API_V2 = 'https://api-v2.soundcloud.com';

// ============ SPOTIFY CLIENT CREDENTIALS (NO LOGIN NEEDED) ============
let spotifyAppToken = null;
let spotifyAppTokenExpiresAt = 0;

async function getSpotifyAppToken() {
  if (spotifyAppToken && Date.now() < spotifyAppTokenExpiresAt) {
    return spotifyAppToken;
  }
  if (!DEFAULT_SPOTIFY_CLIENT_ID || !DEFAULT_SPOTIFY_CLIENT_SECRET) {
    throw new Error('Spotify Client ID или Client Secret не настроены на сервере');
  }
  const basic = Buffer.from(`${DEFAULT_SPOTIFY_CLIENT_ID}:${DEFAULT_SPOTIFY_CLIENT_SECRET}`).toString('base64');
  const res = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${basic}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({ grant_type: 'client_credentials' }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.access_token) {
    const err = new Error(data.error_description || data.error || `Spotify auth ${res.status}`);
    err.status = res.status;
    throw err;
  }
  spotifyAppToken = data.access_token;
  spotifyAppTokenExpiresAt = Date.now() + Number(data.expires_in || 3600) * 1000 - 30_000;
  return spotifyAppToken;
}

function normalizeSpotifyTrackServer(raw) {
  if (!raw || !raw.id) return null;
  return {
    id: `sp_${raw.id}`,
    nativeId: raw.id,
    provider: 'spotify',
    title: raw.name || 'Без названия',
    artist: Array.isArray(raw.artists)
      ? raw.artists.map((a) => a.name).filter(Boolean).join(', ') || 'Spotify Artist'
      : 'Spotify Artist',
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

// ============ LOCAL USER & SESSION STORE ============
function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
}

function readJsonFile(filePath, fallback) {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return fallback;
  }
}

function writeJsonFile(filePath, data) {
  ensureDataDir();
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
}

function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, original] = storedHash.split(':');
  const candidate = crypto.scryptSync(String(password), salt, 64).toString('hex');
  const a = Buffer.from(original, 'hex');
  const b = Buffer.from(candidate, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

const ADMIN_EMAILS = new Set(['vampir3chi4@gmail.com']);

function isUserAdmin(user) {
  if (!user) return false;
  if (user.isAdmin === true) return true;
  const emailLower = String(user.email || '').trim().toLowerCase();
  if (ADMIN_EMAILS.has(emailLower)) return true;
  const emailLocal = emailLower.split('@')[0];
  const nameLower = String(user.name || '').trim().toLowerCase();
  return emailLocal === 'vampir' || nameLower === 'vampir';
}

function isUserPlus(user) {
  if (!user) return false;
  if (ADMIN_EMAILS.has(String(user.email || '').toLowerCase())) return true;
  if (user.isPlus !== true) return false;
  if (user.plusExpiresAt) {
    const exp = Date.parse(user.plusExpiresAt);
    if (!Number.isNaN(exp) && exp < Date.now()) return false;
  }
  return true;
}

function sanitizeUser(user) {
  const emailLocal = String(user.email || '').split('@')[0] || 'user';
  return {
    id: user.id,
    name: user.name,
    username: user.username || emailLocal,
    email: user.email,
    avatarColor: user.avatarColor || '#FF6A3D',
    avatarUrl: user.avatarUrl || '',
    bannerUrl: user.bannerUrl || '',
    status: user.status || '',
    bio: user.bio || '',
    telegram: user.telegram || '',
    discord: user.discord || '',
    profileLayout: user.profileLayout || 'avatar',
    nickFont: user.nickFont || 'default',
    nickEffect: user.nickEffect || 'none',
    isAdmin: isUserAdmin(user),
    isPlus: isUserPlus(user),
    plusExpiresAt: ADMIN_EMAILS.has(String(user.email || '').toLowerCase())
      ? null
      : user.plusExpiresAt || null,
    createdAt: user.createdAt,
  };
}

function getAuthSession(req) {
  const auth = req.headers.authorization || '';
  if (!auth.startsWith('Bearer ')) return null;
  const token = auth.slice(7).trim();
  if (!token) return null;
  const sessions = readJsonFile(SESSIONS_FILE, {});
  const session = sessions[token];
  if (!session) return null;
  const users = readJsonFile(USERS_FILE, []);
  const user = users.find((u) => u.id === session.userId);
  if (!user) return null;
  return { token, user, users, sessions };
}

function readRequestBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk.toString('utf8');
      if (body.length > 5 * 1024 * 1024) {
        reject(new Error('Слишком большой запрос'));
        req.destroy();
      }
    });
    req.on('end', () => {
      if (!body.trim()) return resolve({});
      try {
        resolve(JSON.parse(body));
      } catch {
        reject(new Error('Некорректный JSON'));
      }
    });
    req.on('error', reject);
  });
}

const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

function sendJson(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-SoundCloud-Client-Id',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  });
  res.end(JSON.stringify(data));
}

function getClientId(req, url) {
  const fromHeader = req.headers['x-soundcloud-client-id'];
  if (typeof fromHeader === 'string' && fromHeader.trim().length > 8) {
    return fromHeader.trim();
  }
  const fromQuery = url.searchParams.get('clientId');
  if (fromQuery && fromQuery.trim().length > 8) {
    return fromQuery.trim();
  }
  return DEFAULT_SC_CLIENT_ID;
}

function upgradeArtworkUrl(url) {
  if (!url) return null;
  return url
    .replace('-large.jpg', '-t500x500.jpg')
    .replace('-large.png', '-t500x500.png')
    .replace('-t120x120.jpg', '-t500x500.jpg')
    .replace('-t300x300.jpg', '-t500x500.jpg');
}

function normalizeTrack(track) {
  if (!track || typeof track !== 'object') return null;
  const transcodings = Array.isArray(track.media?.transcodings)
    ? track.media.transcodings
    : [];

  // Prefer progressive mp3, then hls mp3/aac
  const progressive = transcodings.find(
    (t) => t.format?.protocol === 'progressive' && !t.snipped
  );
  const hls = transcodings.find(
    (t) => t.format?.protocol === 'hls' && !t.snipped
  );
  const fallbackProgressive = transcodings.find(
    (t) => t.format?.protocol === 'progressive'
  );
  const fallbackHls = transcodings.find((t) => t.format?.protocol === 'hls');

  const chosen = progressive || hls || fallbackProgressive || fallbackHls || null;

  return {
    id: `sc_${track.id}`,
    nativeId: String(track.id),
    provider: 'soundcloud',
    title: track.title || 'Без названия',
    artist: track.user?.username || 'Неизвестный исполнитель',
    artistAvatar: track.user?.avatar_url || null,
    artwork:
      upgradeArtworkUrl(track.artwork_url) ||
      upgradeArtworkUrl(track.user?.avatar_url) ||
      null,
    durationMs: Number(track.duration || 0),
    genre: track.genre || null,
    playbackCount: Number(track.playback_count || 0),
    likesCount: Number(track.likes_count || 0),
    permalinkUrl: track.permalink_url || null,
    streamInfo: chosen
      ? {
          transcodingUrl: chosen.url,
          protocol: chosen.format?.protocol || 'progressive',
          mimeType: chosen.format?.mime_type || 'audio/mpeg',
          snipped: Boolean(chosen.snipped),
          trackAuthorization: track.track_authorization || null,
        }
      : null,
    availableTranscodings: transcodings.map((t) => ({
      url: t.url,
      protocol: t.format?.protocol,
      mimeType: t.format?.mime_type,
      snipped: Boolean(t.snipped),
    })),
    trackAuthorization: track.track_authorization || null,
    createdAt: track.created_at || null,
  };
}

async function scFetch(apiPath, clientId, params = {}) {
  const target = new URL(apiPath.startsWith('http') ? apiPath : `${SC_API_V2}${apiPath}`);
  target.searchParams.set('client_id', clientId);
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') {
      target.searchParams.set(k, String(v));
    }
  }
  const resp = await fetch(target.toString(), {
    headers: {
      'User-Agent': USER_AGENT,
      Accept: 'application/json',
      Origin: 'https://soundcloud.com',
      Referer: 'https://soundcloud.com/',
    },
  });
  if (!resp.ok) {
    const text = await resp.text().catch(() => '');
    const err = new Error(`SoundCloud API ${resp.status}: ${text.slice(0, 200)}`);
    err.status = resp.status;
    throw err;
  }
  return resp.json();
}

function isAllowedSoundCloudStreamHost(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    return (
      parsed.hostname.endsWith('sndcdn.com') ||
      parsed.hostname.endsWith('soundcloud.com') ||
      parsed.hostname.endsWith('soundcloud.cloud')
    );
  } catch {
    return false;
  }
}

async function handleApi(req, res, url) {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-SoundCloud-Client-Id',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    });
    res.end();
    return;
  }

  const clientId = getClientId(req, url);

  try {
    if (url.pathname === '/api/health') {
      return sendJson(res, 200, {
        ok: true,
        service: 'Flamed API',
        soundcloudConfigured: Boolean(DEFAULT_SC_CLIENT_ID),
        soundcloudClientIdPreview: DEFAULT_SC_CLIENT_ID
          ? `${DEFAULT_SC_CLIENT_ID.slice(0, 6)}…${DEFAULT_SC_CLIENT_ID.slice(-4)}`
          : null,
        spotifyConfigured: Boolean(DEFAULT_SPOTIFY_CLIENT_ID),
        spotifySearchReady: Boolean(DEFAULT_SPOTIFY_CLIENT_ID && DEFAULT_SPOTIFY_CLIENT_SECRET),
        spotifyClientIdPreview: DEFAULT_SPOTIFY_CLIENT_ID
          ? `${DEFAULT_SPOTIFY_CLIENT_ID.slice(0, 6)}…${DEFAULT_SPOTIFY_CLIENT_ID.slice(-4)}`
          : null,
      });
    }

    // ============ SPOTIFY SERVER SEARCH ENDPOINT ============
    if (url.pathname === '/api/spotify/search' && req.method === 'GET') {
      const q = (url.searchParams.get('q') || '').trim();
      const limit = Math.min(Math.max(Number(url.searchParams.get('limit') || 20), 1), 50);
      if (!q) return sendJson(res, 200, { tracks: [] });

      const token = await getSpotifyAppToken();
      const target = new URL('https://api.spotify.com/v1/search');
      target.searchParams.set('type', 'track');
      target.searchParams.set('q', q);
      target.searchParams.set('limit', String(limit));

      const spRes = await fetch(target.toString(), {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!spRes.ok) {
        const rawText = await spRes.text().catch(() => '');
        let message = `Spotify API ${spRes.status}`;
        try {
          const parsed = JSON.parse(rawText);
          if (parsed?.error?.message) message = parsed.error.message;
        } catch {
          if (rawText.toLowerCase().includes('premium')) {
            message = 'Для работы Spotify Web API у владельца приложения должна быть активная подписка Spotify Premium.';
          } else if (rawText.trim()) {
            message = rawText.trim().slice(0, 180);
          }
        }
        const err = new Error(message);
        err.status = spRes.status;
        throw err;
      }
      const data = await spRes.json().catch(() => ({}));
      const items = Array.isArray(data?.tracks?.items) ? data.tracks.items : [];
      return sendJson(res, 200, {
        tracks: items.map(normalizeSpotifyTrackServer).filter(Boolean),
      });
    }

    if (url.pathname === '/api/spotify/playlists' && req.method === 'GET') {
      const q = (url.searchParams.get('q') || '').trim();
      const limit = Math.min(Math.max(Number(url.searchParams.get('limit') || 16), 1), 30);
      if (!q) return sendJson(res, 200, { playlists: [] });

      const token = await getSpotifyAppToken();
      const target = new URL('https://api.spotify.com/v1/search');
      target.searchParams.set('type', 'playlist');
      target.searchParams.set('q', q);
      target.searchParams.set('limit', String(limit));

      const spRes = await fetch(target.toString(), {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await spRes.json().catch(() => ({}));
      if (!spRes.ok) return sendJson(res, 200, { playlists: [] });
      const items = Array.isArray(data?.playlists?.items) ? data.playlists.items : [];
      const playlists = items
        .filter((p) => p && p.id)
        .map((p) => ({
          id: `sp_pl_${p.id}`,
          nativeId: p.id,
          provider: 'spotify',
          title: p.name || 'Плейлист Spotify',
          author: p.owner?.display_name || 'Spotify',
          artwork: p.images?.[0]?.url || null,
          trackCount: Number(p.tracks?.total || 0),
          permalinkUrl: p.external_urls?.spotify || null,
        }));
      return sendJson(res, 200, { playlists });
    }

    if (url.pathname.startsWith('/api/spotify/playlist/') && url.pathname.endsWith('/tracks') && req.method === 'GET') {
      const plId = decodeURIComponent(
        url.pathname.replace('/api/spotify/playlist/', '').replace('/tracks', '').trim()
      ).replace(/^sp_pl_/, '');
      const token = await getSpotifyAppToken();
      const spRes = await fetch(
        `https://api.spotify.com/v1/playlists/${encodeURIComponent(plId)}/tracks?limit=40`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const data = await spRes.json().catch(() => ({}));
      if (!spRes.ok) return sendJson(res, 200, { tracks: [] });
      const items = Array.isArray(data?.items) ? data.items : [];
      const tracks = items
        .map((i) => i?.track)
        .filter(Boolean)
        .map(normalizeSpotifyTrackServer)
        .filter(Boolean);
      return sendJson(res, 200, { tracks });
    }

    if (url.pathname === '/api/soundcloud/playlists' && req.method === 'GET') {
      const q = (url.searchParams.get('q') || '').trim();
      const limit = Math.min(Math.max(Number(url.searchParams.get('limit') || 16), 1), 30);
      if (!q) return sendJson(res, 200, { playlists: [] });
      const data = await scFetch('/search/playlists', clientId, { q, limit, linked_partitioning: 1 });
      const items = Array.isArray(data.collection) ? data.collection : [];
      const playlists = items
        .filter((p) => p && p.id)
        .map((p) => ({
          id: `sc_pl_${p.id}`,
          nativeId: String(p.id),
          provider: 'soundcloud',
          title: p.title || 'Плейлист SoundCloud',
          author: p.user?.username || 'SoundCloud',
          artwork:
            upgradeArtworkUrl(p.artwork_url) ||
            upgradeArtworkUrl(p.tracks?.[0]?.artwork_url) ||
            upgradeArtworkUrl(p.user?.avatar_url) ||
            null,
          trackCount: Number(p.track_count || (Array.isArray(p.tracks) ? p.tracks.length : 0)),
          permalinkUrl: p.permalink_url || null,
          tracks: Array.isArray(p.tracks)
            ? p.tracks.filter((t) => t && t.kind === 'track' && t.streamable !== false).map(normalizeTrack).filter(Boolean)
            : [],
        }));
      return sendJson(res, 200, { playlists });
    }

    // ============ AUTHENTICATION ENDPOINTS ============
    if (url.pathname === '/api/auth/register' && req.method === 'POST') {
      const body = await readRequestBody(req);
      const email = String(body.email || '').trim().toLowerCase();
      const password = String(body.password || '');
      const confirmPassword = String(body.confirmPassword ?? body.password ?? '');

      if (!email.includes('@') || !email.includes('.')) {
        return sendJson(res, 400, { error: 'Укажите корректную почту' });
      }
      if (password.length < 6) {
        return sendJson(res, 400, { error: 'Пароль должен быть не короче 6 символов' });
      }
      if (password !== confirmPassword) {
        return sendJson(res, 400, { error: 'Пароли не совпадают' });
      }

      const emailLocal = email.split('@')[0].trim() || 'user';
      const name = String(body.name || emailLocal).trim() || emailLocal;

      const users = readJsonFile(USERS_FILE, []);
      if (users.some((u) => u.email === email)) {
        return sendJson(res, 409, { error: 'Аккаунт с такой почтой уже существует' });
      }

      const palette = ['#FF6A3D', '#8B5CF6', '#00A8E8', '#1DB954', '#F43F5E', '#F59E0B'];
      const user = {
        id: crypto.randomUUID(),
        name,
        email,
        passwordHash: hashPassword(password),
        avatarColor: palette[users.length % palette.length],
        isAdmin: emailLocal.toLowerCase() === 'vampir' || name.toLowerCase() === 'vampir',
        createdAt: new Date().toISOString(),
        data: { likes: [], recent: [], playlists: [], settings: {} },
      };
      users.push(user);
      writeJsonFile(USERS_FILE, users);

      const sessions = readJsonFile(SESSIONS_FILE, {});
      const token = crypto.randomBytes(32).toString('hex');
      sessions[token] = { userId: user.id, createdAt: new Date().toISOString() };
      writeJsonFile(SESSIONS_FILE, sessions);

      return sendJson(res, 201, {
        token,
        user: sanitizeUser(user),
        data: user.data,
      });
    }

    // ============ PUBLIC USER PROFILE ============
    if (url.pathname.startsWith('/api/users/') && url.pathname.endsWith('/public') && req.method === 'GET') {
      const session = getAuthSession(req);
      if (!session) return sendJson(res, 401, { error: 'Не авторизован' });
      const targetId = decodeURIComponent(
        url.pathname.replace('/api/users/', '').replace('/public', '').trim()
      );
      const target = session.users.find((u) => u.id === targetId);
      if (!target) return sendJson(res, 404, { error: 'Пользователь не найден' });
      const pub = sanitizeUser(target);
      delete pub.email;
      return sendJson(res, 200, {
        user: { ...pub, email: '' },
        likes: Array.isArray(target.data?.likes) ? target.data.likes.slice(0, 60) : [],
        recent: Array.isArray(target.data?.recent) ? target.data.recent.slice(0, 40) : [],
      });
    }

    // ============ SOCIAL: LEADERBOARD & GENERAL CHAT ============
    if (url.pathname === '/api/social/overview' && req.method === 'GET') {
      const session = getAuthSession(req);
      if (!session) return sendJson(res, 401, { error: 'Не авторизован' });

      const listeners = session.users
        .map((u) => {
          const plays = Array.isArray(u.data?.recent) ? u.data.recent.length : 0;
          const likes = Array.isArray(u.data?.likes) ? u.data.likes.length : 0;
          return {
            id: u.id,
            name: u.name,
            email: u.email,
            avatarColor: u.avatarColor || '#FF6A3D',
            avatarUrl: u.avatarUrl || '',
            isAdmin: isUserAdmin(u),
            isPlus: u.isPlus === true || ADMIN_EMAILS.has(String(u.email || '').toLowerCase()),
            plays,
            likes,
          };
        })
        .sort((a, b) => b.plays - a.plays || b.likes - a.likes);

      const messages = readJsonFile(CHAT_FILE, [
        {
          id: 'welcome',
          author: 'Flamed',
          avatarColor: '#ffffff',
          text: 'Добро пожаловать в общий чат Flamed! Делитесь любимыми треками.',
          createdAt: new Date().toISOString(),
        },
      ]);

      return sendJson(res, 200, {
        listeners,
        messages: messages.slice(-50),
      });
    }

    if (url.pathname === '/api/social/chat' && req.method === 'POST') {
      const session = getAuthSession(req);
      if (!session) return sendJson(res, 401, { error: 'Не авторизован' });
      const body = await readRequestBody(req);
      const text = String(body.text || '').trim().slice(0, 300);
      if (!text) return sendJson(res, 400, { error: 'Введите сообщение' });

      const messages = readJsonFile(CHAT_FILE, []);
      const msg = {
        id: crypto.randomUUID(),
        userId: session.user.id,
        author: session.user.name,
        avatarColor: session.user.avatarColor || '#FF6A3D',
        text,
        createdAt: new Date().toISOString(),
      };
      messages.push(msg);
      writeJsonFile(CHAT_FILE, messages.slice(-200));
      return sendJson(res, 201, { message: msg });
    }

    // ============ ADMIN PANEL ENDPOINTS (vampir only) ============
    if (url.pathname === '/api/admin/overview' && req.method === 'GET') {
      const session = getAuthSession(req);
      if (!session) return sendJson(res, 401, { error: 'Не авторизован' });
      if (!isUserAdmin(session.user)) {
        return sendJson(res, 403, { error: 'Доступ только для администратора' });
      }
      const totalLikes = session.users.reduce(
        (sum, u) => sum + (Array.isArray(u.data?.likes) ? u.data.likes.length : 0),
        0
      );
      const totalRecent = session.users.reduce(
        (sum, u) => sum + (Array.isArray(u.data?.recent) ? u.data.recent.length : 0),
        0
      );
      return sendJson(res, 200, {
        stats: {
          usersCount: session.users.length,
          activeSessions: Object.keys(session.sessions).length,
          totalLikes,
          totalRecent,
        },
        users: session.users.map((u) => ({
          ...sanitizeUser(u),
          likesCount: Array.isArray(u.data?.likes) ? u.data.likes.length : 0,
          recentCount: Array.isArray(u.data?.recent) ? u.data.recent.length : 0,
        })),
      });
    }

    // ============ REAL FLAMED PLUS KEY REDEMPTION ============
    if (url.pathname === '/api/user/plus/redeem' && req.method === 'POST') {
      const session = getAuthSession(req);
      if (!session) return sendJson(res, 401, { error: 'Не авторизован' });
      const body = await readRequestBody(req);
      const rawCode = String(body.code || '').trim().toUpperCase();
      if (!rawCode) {
        return sendJson(res, 400, { error: 'Введите промокод или ключ активации' });
      }

      const keys = readJsonFile(PLUS_KEYS_FILE, []);
      const entry = keys.find((k) => String(k.code || '').toUpperCase() === rawCode);
      if (!entry) {
        return sendJson(res, 404, { error: 'Ключ не найден' });
      }
      if (entry.usedBy) {
        return sendJson(res, 409, { error: 'Этот ключ уже использован' });
      }

      const days = Math.max(1, Number(entry.days || 30));
      const baseMs =
        session.user.plusExpiresAt && Date.parse(session.user.plusExpiresAt) > Date.now()
          ? Date.parse(session.user.plusExpiresAt)
          : Date.now();
      const nextExp = new Date(baseMs + days * 24 * 60 * 60 * 1000).toISOString();

      session.user.isPlus = true;
      session.user.plusExpiresAt = nextExp;
      entry.usedBy = session.user.email;
      entry.usedAt = new Date().toISOString();

      writeJsonFile(PLUS_KEYS_FILE, keys);
      writeJsonFile(USERS_FILE, session.users);

      return sendJson(res, 200, {
        ok: true,
        daysAdded: days,
        user: sanitizeUser(session.user),
      });
    }

    if (url.pathname === '/api/user/plus' && req.method === 'POST') {
      const session = getAuthSession(req);
      if (!session) return sendJson(res, 401, { error: 'Не авторизован' });
      if (!isUserAdmin(session.user)) {
        return sendJson(res, 403, { error: 'Активация Plus доступна по ключу или через администратора' });
      }
      const body = await readRequestBody(req);
      const next = typeof body.active === 'boolean' ? body.active : !Boolean(session.user.isPlus);
      session.user.isPlus = next;
      session.user.plusExpiresAt = next
        ? new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
        : null;
      writeJsonFile(USERS_FILE, session.users);
      return sendJson(res, 200, { ok: true, user: sanitizeUser(session.user) });
    }

    if (url.pathname === '/api/admin/plus-keys' && req.method === 'GET') {
      const session = getAuthSession(req);
      if (!session) return sendJson(res, 401, { error: 'Не авторизован' });
      if (!isUserAdmin(session.user)) {
        return sendJson(res, 403, { error: 'Доступ только для администратора' });
      }
      const keys = readJsonFile(PLUS_KEYS_FILE, []);
      return sendJson(res, 200, { keys: [...keys].reverse() });
    }

    if (url.pathname === '/api/admin/plus-keys' && req.method === 'POST') {
      const session = getAuthSession(req);
      if (!session) return sendJson(res, 401, { error: 'Не авторизован' });
      if (!isUserAdmin(session.user)) {
        return sendJson(res, 403, { error: 'Доступ только для администратора' });
      }
      const body = await readRequestBody(req);
      const days = Math.min(Math.max(Number(body.days || 30), 1), 3650);
      const rawPart = () => crypto.randomBytes(2).toString('hex').toUpperCase();
      const code = `FLAMED-${rawPart()}-${rawPart()}-${rawPart()}`;
      const keys = readJsonFile(PLUS_KEYS_FILE, []);
      const entry = {
        id: crypto.randomUUID(),
        code,
        days,
        createdBy: session.user.email,
        createdAt: new Date().toISOString(),
        usedBy: null,
        usedAt: null,
      };
      keys.push(entry);
      writeJsonFile(PLUS_KEYS_FILE, keys);
      return sendJson(res, 201, { ok: true, key: entry });
    }

    if (url.pathname.startsWith('/api/admin/plus-keys/') && req.method === 'DELETE') {
      const session = getAuthSession(req);
      if (!session) return sendJson(res, 401, { error: 'Не авторизован' });
      if (!isUserAdmin(session.user)) {
        return sendJson(res, 403, { error: 'Доступ только для администратора' });
      }
      const keyId = decodeURIComponent(url.pathname.replace('/api/admin/plus-keys/', '').trim());
      const keys = readJsonFile(PLUS_KEYS_FILE, []);
      const next = keys.filter((k) => k.id !== keyId);
      writeJsonFile(PLUS_KEYS_FILE, next);
      return sendJson(res, 200, { ok: true });
    }

    if (url.pathname === '/api/admin/chat' && req.method === 'DELETE') {
      const session = getAuthSession(req);
      if (!session) return sendJson(res, 401, { error: 'Не авторизован' });
      if (!isUserAdmin(session.user)) {
        return sendJson(res, 403, { error: 'Доступ только для администратора' });
      }
      writeJsonFile(CHAT_FILE, [
        {
          id: crypto.randomUUID(),
          author: 'Flamed',
          avatarColor: '#5FB8FF',
          text: 'Чат очищен администратором.',
          createdAt: new Date().toISOString(),
        },
      ]);
      return sendJson(res, 200, { ok: true });
    }

    if (url.pathname.startsWith('/api/admin/users/') && url.pathname.endsWith('/toggle-plus') && req.method === 'POST') {
      const session = getAuthSession(req);
      if (!session) return sendJson(res, 401, { error: 'Не авторизован' });
      if (!isUserAdmin(session.user)) {
        return sendJson(res, 403, { error: 'Доступ только для администратора' });
      }
      const targetId = decodeURIComponent(
        url.pathname.replace('/api/admin/users/', '').replace('/toggle-plus', '').trim()
      );
      const target = session.users.find((u) => u.id === targetId);
      if (!target) return sendJson(res, 404, { error: 'Пользователь не найден' });
      const next = !isUserPlus(target);
      target.isPlus = next;
      target.plusExpiresAt = next
        ? new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
        : null;
      writeJsonFile(USERS_FILE, session.users);
      return sendJson(res, 200, { ok: true, user: sanitizeUser(target) });
    }

    if (url.pathname === '/api/user/profile' && req.method === 'PUT') {
      const session = getAuthSession(req);
      if (!session) return sendJson(res, 401, { error: 'Не авторизован' });
      const body = await readRequestBody(req);
      const u = session.user;
      if (typeof body.name === 'string' && body.name.trim().length >= 2) {
        u.name = body.name.trim().slice(0, 40);
      }
      if (typeof body.username === 'string') {
        const cleanHandle = body.username.trim().replace(/^@/, '').replace(/[^a-zA-Z0-9._-]/g, '').slice(0, 28);
        if (cleanHandle) u.username = cleanHandle;
      }
      if (typeof body.status === 'string') u.status = body.status.trim().slice(0, 80);
      if (typeof body.bio === 'string') u.bio = body.bio.trim().slice(0, 180);
      if (typeof body.profileLayout === 'string') u.profileLayout = body.profileLayout.trim().slice(0, 24);
      if (typeof body.nickFont === 'string') u.nickFont = body.nickFont.trim().slice(0, 24);
      if (typeof body.nickEffect === 'string') u.nickEffect = body.nickEffect.trim().slice(0, 24);
      if (typeof body.telegram === 'string') u.telegram = body.telegram.trim().replace(/^@/, '').slice(0, 40);
      if (typeof body.discord === 'string') u.discord = body.discord.trim().slice(0, 40);
      if (typeof body.avatarColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(body.avatarColor.trim())) {
        u.avatarColor = body.avatarColor.trim();
      }
      if (typeof body.avatarUrl === 'string' && body.avatarUrl.length < 1_500_000) {
        u.avatarUrl = body.avatarUrl.trim();
      }
      if (typeof body.bannerUrl === 'string' && body.bannerUrl.length < 1_500_000) {
        u.bannerUrl = body.bannerUrl.trim();
      }
      writeJsonFile(USERS_FILE, session.users);
      return sendJson(res, 200, { ok: true, user: sanitizeUser(u) });
    }

    if (url.pathname.startsWith('/api/admin/users/') && url.pathname.endsWith('/toggle-admin') && req.method === 'POST') {
      const session = getAuthSession(req);
      if (!session) return sendJson(res, 401, { error: 'Не авторизован' });
      if (!isUserAdmin(session.user)) {
        return sendJson(res, 403, { error: 'Доступ только для администратора' });
      }
      const targetId = decodeURIComponent(
        url.pathname.replace('/api/admin/users/', '').replace('/toggle-admin', '').trim()
      );
      const target = session.users.find((u) => u.id === targetId);
      if (!target) return sendJson(res, 404, { error: 'Пользователь не найден' });
      if (ADMIN_EMAILS.has(String(target.email || '').toLowerCase())) {
        return sendJson(res, 400, { error: 'Нельзя снять права с главного администратора' });
      }
      target.isAdmin = !isUserAdmin(target);
      writeJsonFile(USERS_FILE, session.users);
      return sendJson(res, 200, { ok: true, user: sanitizeUser(target) });
    }

    if (url.pathname.startsWith('/api/admin/users/') && req.method === 'DELETE') {
      const session = getAuthSession(req);
      if (!session) return sendJson(res, 401, { error: 'Не авторизован' });
      if (!isUserAdmin(session.user)) {
        return sendJson(res, 403, { error: 'Доступ только для администратора' });
      }
      const targetId = decodeURIComponent(url.pathname.replace('/api/admin/users/', '').trim());
      if (targetId === session.user.id) {
        return sendJson(res, 400, { error: 'Нельзя удалить собственный аккаунт' });
      }
      const nextUsers = session.users.filter((u) => u.id !== targetId);
      if (nextUsers.length === session.users.length) {
        return sendJson(res, 404, { error: 'Пользователь не найден' });
      }
      writeJsonFile(USERS_FILE, nextUsers);
      const nextSessions = { ...session.sessions };
      for (const [tok, sess] of Object.entries(nextSessions)) {
        if (sess.userId === targetId) delete nextSessions[tok];
      }
      writeJsonFile(SESSIONS_FILE, nextSessions);
      return sendJson(res, 200, { ok: true });
    }

    if (url.pathname === '/api/auth/login' && req.method === 'POST') {
      const body = await readRequestBody(req);
      const email = String(body.email || '').trim().toLowerCase();
      const password = String(body.password || '');

      const users = readJsonFile(USERS_FILE, []);
      const user = users.find((u) => u.email === email);
      if (!user || !verifyPassword(password, user.passwordHash)) {
        return sendJson(res, 401, { error: 'Неверный email или пароль' });
      }

      const sessions = readJsonFile(SESSIONS_FILE, {});
      const token = crypto.randomBytes(32).toString('hex');
      sessions[token] = { userId: user.id, createdAt: new Date().toISOString() };
      writeJsonFile(SESSIONS_FILE, sessions);

      return sendJson(res, 200, {
        token,
        user: sanitizeUser(user),
        data: user.data || { likes: [], recent: [], playlists: [], settings: {} },
      });
    }

    if (url.pathname === '/api/auth/logout' && req.method === 'POST') {
      const session = getAuthSession(req);
      if (session) {
        delete session.sessions[session.token];
        writeJsonFile(SESSIONS_FILE, session.sessions);
      }
      return sendJson(res, 200, { ok: true });
    }

    if (url.pathname === '/api/auth/me' && req.method === 'GET') {
      const session = getAuthSession(req);
      if (!session) return sendJson(res, 401, { error: 'Не авторизован' });
      return sendJson(res, 200, {
        user: sanitizeUser(session.user),
        data: session.user.data || { likes: [], recent: [], playlists: [], settings: {} },
      });
    }

    if (url.pathname === '/api/user/data' && (req.method === 'PUT' || req.method === 'POST')) {
      const session = getAuthSession(req);
      if (!session) return sendJson(res, 401, { error: 'Не авторизован' });
      const body = await readRequestBody(req);
      session.user.data = {
        likes: Array.isArray(body.likes) ? body.likes.slice(0, 500) : session.user.data?.likes || [],
        recent: Array.isArray(body.recent) ? body.recent.slice(0, 50) : session.user.data?.recent || [],
        playlists: Array.isArray(body.playlists) ? body.playlists.slice(0, 100) : session.user.data?.playlists || [],
        settings: body.settings && typeof body.settings === 'object' ? body.settings : session.user.data?.settings || {},
      };
      if (typeof body.name === 'string' && body.name.trim().length >= 2) {
        session.user.name = body.name.trim();
      }
      writeJsonFile(USERS_FILE, session.users);
      return sendJson(res, 200, {
        ok: true,
        user: sanitizeUser(session.user),
        data: session.user.data,
      });
    }

    if (url.pathname === '/api/soundcloud/verify') {
      const data = await scFetch('/search/tracks', clientId, { q: 'ambient', limit: 1 });
      return sendJson(res, 200, {
        ok: true,
        valid: true,
        sampleCount: Array.isArray(data.collection) ? data.collection.length : 0,
      });
    }

    if (url.pathname === '/api/soundcloud/search') {
      const q = (url.searchParams.get('q') || '').trim();
      const limit = Math.min(Number(url.searchParams.get('limit') || 24), 50);
      const offset = Math.max(Number(url.searchParams.get('offset') || 0), 0);
      if (!q) {
        return sendJson(res, 200, { tracks: [], nextOffset: null, total: 0 });
      }
      const data = await scFetch('/search/tracks', clientId, {
        q,
        limit,
        offset,
        linked_partitioning: 1,
      });
      const rawList = Array.isArray(data.collection) ? data.collection : [];
      const tracks = rawList
        .filter((item) => item && item.kind === 'track' && item.streamable !== false)
        .map(normalizeTrack)
        .filter(Boolean);

      return sendJson(res, 200, {
        tracks,
        nextOffset: data.next_href ? offset + limit : null,
        total: Number(data.total_results || tracks.length),
      });
    }

    if (url.pathname === '/api/soundcloud/trending') {
      const genre = (url.searchParams.get('genre') || 'all-music').trim();
      const limit = Math.min(Number(url.searchParams.get('limit') || 24), 40);

      // Curated trending queries for ONDA ANDAR, Пошлая Молли, Перемотка & similar artists
      const vibeGenreQueries = {
        'all-music': 'пошлая молли перемотка onda andar',
        'poshlaya-molly': 'пошлая молли',
        peremotka: 'перемотка',
        'onda-andar': 'onda andar',
        'post-punk': 'молчат дома буерак дурной вкус пост панк',
        'indie-alt': 'ssshhhiiittt папин олимпос инди рок',
        'pop-punk': 'френдзона дора поп панк',
        similar: 'свидетельство о смерти переулок пост панк',
      };

      let tracks = [];
      try {
        if (genre === 'all-music') {
          const seeds = ['ONDA ANDAR', 'Пошлая Молли', 'Перемотка', 'Молчат Дома'];
          const perSeed = Math.max(4, Math.ceil(limit / seeds.length));
          const responses = await Promise.allSettled(
            seeds.map((q) => scFetch('/search/tracks', clientId, { q, limit: perSeed }))
          );
          const seen = new Set();
          for (const resp of responses) {
            if (resp.status !== 'fulfilled') continue;
            const list = Array.isArray(resp.value?.collection) ? resp.value.collection : [];
            for (const item of list) {
              if (!item || item.kind !== 'track' || item.streamable === false) continue;
              const norm = normalizeTrack(item);
              if (norm && !seen.has(norm.id)) {
                seen.add(norm.id);
                tracks.push(norm);
              }
            }
          }
          tracks = tracks.slice(0, limit);
        } else {
          const query = vibeGenreQueries[genre] || genre.replace(/-/g, ' ');
          const data = await scFetch('/search/tracks', clientId, { q: query, limit });
          const rawList = Array.isArray(data.collection) ? data.collection : [];
          tracks = rawList
            .filter((item) => item && item.kind === 'track' && item.streamable !== false)
            .map(normalizeTrack)
            .filter(Boolean);
        }
      } catch {
        const fallback = await scFetch('/search/tracks', clientId, { q: 'пошлая молли', limit });
        const rawList = Array.isArray(fallback.collection) ? fallback.collection : [];
        tracks = rawList
          .filter((item) => item && item.kind === 'track' && item.streamable !== false)
          .map(normalizeTrack)
          .filter(Boolean);
      }

      return sendJson(res, 200, { tracks, genre });
    }

    if (url.pathname === '/api/soundcloud/resolve') {
      const targetUrl = (url.searchParams.get('url') || '').trim();
      if (!targetUrl || !targetUrl.includes('soundcloud.com')) {
        return sendJson(res, 400, { error: 'Укажите корректную ссылку SoundCloud' });
      }
      const data = await scFetch('/resolve', clientId, { url: targetUrl });
      if (data.kind === 'track') {
        return sendJson(res, 200, {
          kind: 'track',
          tracks: [normalizeTrack(data)].filter(Boolean),
        });
      }
      if (data.kind === 'playlist' && Array.isArray(data.tracks)) {
        return sendJson(res, 200, {
          kind: 'playlist',
          title: data.title,
          tracks: data.tracks.map(normalizeTrack).filter(Boolean),
        });
      }
      return sendJson(res, 200, { kind: data.kind || 'unknown', tracks: [] });
    }

    if (url.pathname === '/api/soundcloud/stream') {
      const trackId = (url.searchParams.get('trackId') || '').trim();
      let transcodingUrl = (url.searchParams.get('transcodingUrl') || '').trim();
      let protocol = (url.searchParams.get('protocol') || 'progressive').trim();
      let trackAuth = (url.searchParams.get('trackAuthorization') || '').trim();

      if (trackId && !transcodingUrl) {
        const numericId = trackId.replace(/^sc_/, '');
        const track = await scFetch(`/tracks/${encodeURIComponent(numericId)}`, clientId);
        const normalized = normalizeTrack(track);
        if (!normalized?.streamInfo?.transcodingUrl) {
          return sendJson(res, 404, { error: 'Аудиопоток недоступен для этого трека' });
        }
        transcodingUrl = normalized.streamInfo.transcodingUrl;
        protocol = normalized.streamInfo.protocol;
        trackAuth = normalized.streamInfo.trackAuthorization || '';
      }

      if (!transcodingUrl || !isAllowedSoundCloudStreamHost(transcodingUrl)) {
        return sendJson(res, 400, { error: 'Некорректный адрес транскодирования' });
      }

      const params = {};
      if (trackAuth) params.track_authorization = trackAuth;
      const streamData = await scFetch(transcodingUrl, clientId, params);

      if (!streamData?.url) {
        return sendJson(res, 502, { error: 'Не удалось получить ссылку на поток' });
      }

      return sendJson(res, 200, {
        url: streamData.url,
        proxiedUrl:
          protocol === 'progressive'
            ? `/api/soundcloud/proxy-audio?url=${encodeURIComponent(streamData.url)}`
            : streamData.url,
        protocol,
      });
    }

    if (url.pathname === '/api/soundcloud/proxy-audio') {
      const mediaUrl = (url.searchParams.get('url') || '').trim();
      if (!mediaUrl || !isAllowedSoundCloudStreamHost(mediaUrl)) {
        return sendJson(res, 400, { error: 'Недопустимый URL медиа' });
      }
      const headers = {
        'User-Agent': USER_AGENT,
        Origin: 'https://soundcloud.com',
        Referer: 'https://soundcloud.com/',
      };
      if (req.headers.range) {
        headers.Range = req.headers.range;
      }

      const upstream = await fetch(mediaUrl, { headers });
      const responseHeaders = {
        'Access-Control-Allow-Origin': '*',
        'Content-Type': upstream.headers.get('content-type') || 'audio/mpeg',
        'Accept-Ranges': upstream.headers.get('accept-ranges') || 'bytes',
      };
      const contentLength = upstream.headers.get('content-length');
      const contentRange = upstream.headers.get('content-range');
      if (contentLength) responseHeaders['Content-Length'] = contentLength;
      if (contentRange) responseHeaders['Content-Range'] = contentRange;

      res.writeHead(upstream.status, responseHeaders);
      if (upstream.body) {
        const reader = upstream.body.getReader();
        const pump = async () => {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            if (!res.writableEnded) {
              res.write(Buffer.from(value));
            }
          }
          if (!res.writableEnded) res.end();
        };
        pump().catch(() => {
          if (!res.writableEnded) res.end();
        });
      } else {
        res.end();
      }
      return;
    }

    return sendJson(res, 404, { error: 'API endpoint не найден' });
  } catch (err) {
    const status = Number(err.status) || 500;
    return sendJson(res, status, {
      error: err.message || 'Ошибка сервера',
    });
  }
}

function serveStatic(req, res, url) {
  if (!fs.existsSync(DIST_DIR)) {
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Flamed API работает. Запустите `npm run build` для сборки интерфейса или `npm run dev` для разработки.');
    return;
  }

  let filePath = path.join(DIST_DIR, url.pathname === '/' ? 'index.html' : url.pathname);
  if (!filePath.startsWith(DIST_DIR)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(DIST_DIR, 'index.html');
  }

  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
  fs.createReadStream(filePath).pipe(res);
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url || '/', `http://localhost:${PORT}`);
  if (url.pathname.startsWith('/api/')) {
    handleApi(req, res, url);
  } else {
    serveStatic(req, res, url);
  }
});

server.listen(PORT, () => {
  console.log(`[Flamed Server] API proxy запущен на http://localhost:${PORT}`);
  console.log(
    `[Flamed Server] SoundCloud Client ID: ${
      DEFAULT_SC_CLIENT_ID
        ? `${DEFAULT_SC_CLIENT_ID.slice(0, 6)}...${DEFAULT_SC_CLIENT_ID.slice(-4)}`
        : 'НЕ ЗАДАН'
    }`
  );
});
