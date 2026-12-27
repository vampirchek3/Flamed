import React from 'react';
import { PROVIDER_META, type Track } from '../types/music';
import { formatCount, formatDurationMs } from '../utils/format';
import { Icon } from './Icon';

interface TrackCardProps {
  track: Track;
  isActive: boolean;
  isPlaying: boolean;
  isLiked: boolean;
  onPlay: () => void;
  onToggleLike: () => void;
  onAddToQueue: () => void;
}

export const TrackCard: React.FC<TrackCardProps> = ({
  track,
  isActive,
  isPlaying,
  isLiked,
  onPlay,
  onToggleLike,
  onAddToQueue,
}) => {
  const provider = PROVIDER_META[track.provider];

  return (
    <article
      className={`m3-track-card ${isActive ? 'active' : ''}`}
      onClick={onPlay}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onPlay();
        }
      }}
    >
      <div className="m3-track-card-art">
        {track.artwork ? (
          <img src={track.artwork} alt={track.title} loading="lazy" />
        ) : (
          <div className="m3-art-placeholder">
            <Icon name="music_note" size={38} />
          </div>
        )}

        <span
          className="m3-provider-badge"
          style={{ ['--badge-color' as string]: provider.color }}
          title={provider.name}
        >
          {track.provider === 'soundcloud' || track.provider === 'spotify' ? (
            <img
              src={track.provider === 'soundcloud' ? '/soundcloud-icon.png' : '/spotify-icon.png'}
              alt={provider.name}
              className="m3-provider-mini-icon"
            />
          ) : (
            provider.short
          )}
        </span>

        <button
          className={`m3-card-play-fab ${isActive && isPlaying ? 'playing' : ''}`}
          aria-label={isActive && isPlaying ? 'Пауза' : 'Воспроизвести'}
          onClick={(e) => {
            e.stopPropagation();
            onPlay();
          }}
        >
          <Icon name={isActive && isPlaying ? 'pause' : 'play_arrow'} filled size={24} />
        </button>
      </div>

      <div className="m3-track-card-body">
        <h3 className="m3-track-card-title" title={track.title}>
          {track.title}
        </h3>
        <p className="m3-track-card-artist" title={track.artist}>
          {track.artist}
        </p>

        <div className="m3-track-card-footer">
          <span className="m3-track-meta">
            {formatDurationMs(track.durationMs)}
            {track.playbackCount ? ` · ${formatCount(track.playbackCount)}` : ''}
          </span>
          <div className="m3-track-card-actions" onClick={(e) => e.stopPropagation()}>
            <button
              className="m3-icon-btn small"
              onClick={onAddToQueue}
              title="Добавить в очередь"
              aria-label="Добавить в очередь"
            >
              <Icon name="queue_music" size={18} />
            </button>
            <button
              className={`m3-icon-btn small ${isLiked ? 'liked' : ''}`}
              onClick={onToggleLike}
              title={isLiked ? 'Убрать из любимых' : 'В любимые'}
              aria-label={isLiked ? 'Убрать из любимых' : 'В любимые'}
            >
              <Icon name="favorite" filled={isLiked} size={18} />
            </button>
          </div>
        </div>
      </div>
    </article>
  );
};
