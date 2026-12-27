import React, { useMemo } from 'react';
import type { AuthUser } from '../services/auth';
import type { Track } from '../types/music';
import { getNickFontFamily } from '../utils/profileStyles';
import { Icon } from './Icon';
import { TrackRow } from './TrackRow';

interface ProfileViewProps {
  user: AuthUser;
  isOwnProfile?: boolean;
  likedTracks: Track[];
  recentTracks: Track[];
  currentTrack: Track | null;
  isPlaying: boolean;
  likedIds: Set<string>;
  onPlayTrack: (track: Track, list: Track[]) => void;
  onToggleLike: (track: Track) => void;
  onAddToQueue: (track: Track) => void;
  onOpenSettings: () => void;
  onBack?: () => void;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  user,
  isOwnProfile = true,
  likedTracks,
  recentTracks,
  currentTrack,
  isPlaying,
  likedIds,
  onPlayTrack,
  onToggleLike,
  onAddToQueue,
  onOpenSettings,
  onBack,
}) => {
  const combined = useMemo(() => {
    const map = new Map<string, Track>();
    for (const t of [...likedTracks, ...recentTracks]) {
      if (!map.has(t.id)) map.set(t.id, t);
    }
    return Array.from(map.values());
  }, [likedTracks, recentTracks]);

  const topArtists = useMemo(() => {
    const counts = new Map<string, { name: string; artwork: string | null; count: number }>();
    for (const t of combined) {
      const key = t.artist || 'Неизвестный';
      const prev = counts.get(key);
      if (prev) {
        prev.count += 1;
        if (!prev.artwork && t.artwork) prev.artwork = t.artwork;
      } else {
        counts.set(key, { name: key, artwork: t.artwork, count: 1 });
      }
    }
    return Array.from(counts.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);
  }, [combined]);

  const level = Math.max(1, Math.floor((likedTracks.length * 3 + recentTracks.length) / 5) + 1);
  const shortId = user.id.slice(0, 5).toUpperCase();
  const initial = (user.name || 'U').trim().charAt(0).toUpperCase();
  const layout = user.profileLayout || 'avatar';
  const nickFontFamily = getNickFontFamily(user.nickFont);
  const nickEffect = user.nickEffect || 'none';
  const showcaseTracks = likedTracks.slice(0, 3);

  return (
    <div className="m3-page profile-page-layout">
      {/* LEFT COLUMN: User card + ID + Links */}
      <aside className="profile-side-col">
        <div className={`profile-hero-card layout-${layout}`}>
          <div
            className="profile-hero-banner"
            style={
              user.bannerUrl
                ? { backgroundImage: `url(${user.bannerUrl})` }
                : {
                    background: `linear-gradient(135deg, ${user.avatarColor}66 0%, var(--md-sys-color-surface-container-highest) 100%)`,
                  }
            }
          />
          <div className="profile-hero-body">
            {layout !== 'big-nick' && (
              <div className="profile-hero-avatar">
                {user.avatarUrl ? (
                  <img src={user.avatarUrl} alt={user.name} />
                ) : (
                  <span style={{ backgroundColor: user.avatarColor }}>{initial}</span>
                )}
              </div>
            )}

            <div className="profile-hero-name-row" style={layout === 'big-nick' ? { marginTop: 18 } : undefined}>
              <span className="profile-level-badge" title="Уровень слушателя">
                {level}
              </span>
              <h2
                className={`profile-hero-name nick-styled nick-effect-${nickEffect}`}
                style={{
                  fontFamily: nickFontFamily,
                  color: user.avatarColor,
                  fontSize: layout === 'big-nick' ? 30 : 22,
                  ['--nick-color' as string]: user.avatarColor,
                }}
              >
                {user.name}
              </h2>
              {user.isAdmin && (
                <Icon name="verified" filled size={20} className="profile-verified-icon" />
              )}
            </div>

            <div className="profile-hero-handle">
              @{user.username || user.email.split('@')[0]}
              {user.status ? ` · ${user.status}` : ''}
            </div>

            <div style={{ display: 'flex', gap: 10, justifyContent: 'center', marginTop: 14, flexWrap: 'wrap' }}>
              {!isOwnProfile && onBack && (
                <button className="m3-btn-tonal" style={{ height: 38, padding: '0 16px' }} onClick={onBack}>
                  <Icon name="arrow_back" size={17} />
                  Назад
                </button>
              )}
              {isOwnProfile && (
                <button className="m3-btn-filled" style={{ height: 38, padding: '0 18px' }} onClick={onOpenSettings}>
                  <Icon name="edit" size={17} />
                  Настроить
                </button>
              )}
            </div>

            {user.bio && <p className="profile-hero-bio">{user.bio}</p>}
          </div>
        </div>

        <div className="profile-info-card">
          <span style={{ opacity: 0.6 }}>#</span>
          <strong>#{shortId}</strong>
          <span style={{ marginLeft: 'auto', fontSize: 12, color: 'var(--md-sys-color-on-surface-variant)' }}>
            {user.isAdmin ? 'Admin' : 'Слушатель'}
          </span>
        </div>

        {(user.telegram || user.discord) && (
          <div className="m3-card" style={{ padding: 18, gap: 12 }}>
            <h3 style={{ margin: 0, fontSize: 16 }}>Ссылки</h3>
            {user.telegram && (
              <div className="profile-link-row">
                <Icon name="send" size={18} />
                <span>@{user.telegram}</span>
              </div>
            )}
            {user.discord && (
              <div className="profile-link-row">
                <Icon name="headset_mic" size={18} />
                <span>{user.discord}</span>
              </div>
            )}
          </div>
        )}
      </aside>

      {/* RIGHT COLUMN: Stats + Top Artists + Tracks */}
      <section className="profile-main-col">
        <div className="profile-top-grid">
          {/* Stats Card */}
          <div className="profile-stats-card">
            <h3 className="profile-section-heading">Статистика</h3>
            <div className="profile-big-stat">
              <div className="profile-big-num">{combined.length}</div>
              <div>
                <div style={{ fontWeight: 700, fontSize: 15 }}>треков в коллекции</div>
                <div style={{ fontSize: 12.5, color: 'var(--md-sys-color-on-surface-variant)' }}>
                  {likedTracks.length} любимых · {recentTracks.length} в истории
                </div>
              </div>
            </div>
            <div className="profile-stats-mini">
              <div>
                <span className="profile-mini-label">Уровень</span>
                <strong>{level}</strong>
              </div>
              <div>
                <span className="profile-mini-label">Артисты</span>
                <strong>{topArtists.length}</strong>
              </div>
              <div>
                <span className="profile-mini-label">Роль</span>
                <strong>{user.isAdmin ? 'Admin' : 'User'}</strong>
              </div>
            </div>
          </div>

          {/* Top Artists Bento Grid */}
          <div className="profile-artists-card">
            <h3 className="profile-section-heading">Артисты</h3>
            {topArtists.length > 0 ? (
              <div className="profile-artists-grid">
                {topArtists.map((artist, idx) => (
                  <div
                    key={artist.name}
                    className={`profile-artist-tile ${idx === 0 ? 'featured' : ''}`}
                    title={artist.name}
                  >
                    {artist.artwork ? (
                      <img src={artist.artwork} alt={artist.name} loading="lazy" />
                    ) : (
                      <div className="profile-artist-fallback">
                        <Icon name="person" size={34} />
                      </div>
                    )}
                    <span className="profile-artist-name">{artist.name}</span>
                  </div>
                ))}
              </div>
            ) : (
              <div style={{ color: 'var(--md-sys-color-on-surface-variant)', fontSize: 13.5 }}>
                Послушай несколько треков — здесь появятся твои любимые артисты
              </div>
            )}
          </div>
        </div>

        {/* Showcase Section */}
        {showcaseTracks.length > 0 && (
          <div className="m3-section">
            <h3 className="profile-section-heading" style={{ fontSize: 22 }}>
              Витрина
            </h3>
            <div className="profile-showcase-grid">
              {showcaseTracks.map((track) => (
                <div
                  key={`sc_${track.id}`}
                  className="profile-showcase-card"
                  onClick={() => onPlayTrack(track, likedTracks)}
                >
                  <div className="profile-showcase-art">
                    {track.artwork ? (
                      <img src={track.artwork} alt={track.title} loading="lazy" />
                    ) : (
                      <div className="profile-artist-fallback">
                        <Icon name="music_note" size={30} />
                      </div>
                    )}
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div className="recent-compact-title">{track.title}</div>
                    <div className="recent-compact-artist">{track.artist}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Tracks Section */}
        <div className="m3-section">
          <h3 className="profile-section-heading" style={{ fontSize: 22 }}>
            Треки
          </h3>
          {combined.length > 0 ? (
            <div className="m3-card" style={{ padding: 10 }}>
              {combined.slice(0, 12).map((track, idx) => (
                <TrackRow
                  key={track.id}
                  track={track}
                  index={idx}
                  isActive={currentTrack?.id === track.id}
                  isPlaying={isPlaying}
                  isLiked={likedIds.has(track.id)}
                  onPlay={() => onPlayTrack(track, combined)}
                  onToggleLike={() => onToggleLike(track)}
                  onAddToQueue={() => onAddToQueue(track)}
                />
              ))}
            </div>
          ) : (
            <div className="m3-empty">
              <Icon name="music_note" size={40} />
              <p>Пока нет треков в профиле</p>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
