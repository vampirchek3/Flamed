import React from 'react';
import { PROVIDER_META, type Track } from '../types/music';
import { formatDurationMs } from '../utils/format';
import { Icon } from './Icon';

interface TrackRowProps {
  track: Track;
  index?: number;
  isActive: boolean;
  isPlaying: boolean;
  isLiked: boolean;
  onPlay: () => void;
  onToggleLike: () => void;
  onAddToQueue?: () => void;
  onRemove?: () => void;
}

export const TrackRow: React.FC<TrackRowProps> = ({
  track,
  index,
  isActive,
  isPlaying,
  isLiked,
  onPlay,
  onToggleLike,
  onAddToQueue,
  onRemove,
}) => {
  const provider = PROVIDER_META[track.provider];

  return (
    <div
      className={`m3-track-row ${isActive ? 'active' : ''}`}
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
      <div className="m3-track-row-index">
        {isActive && isPlaying ? (
          <div className="m3-eq-bars" aria-label="Играет">
            <span />
            <span />
            <span />
          </div>
        ) : (
          <span className="m3-index-num">{index !== undefined ? index + 1 : ''}</span>
        )}
        <span className="m3-index-play">
          <Icon name={isActive && isPlaying ? 'pause' : 'play_arrow'} filled size={20} />
        </span>
      </div>

      <div className="m3-track-row-art">
        {track.artwork ? (
          <img src={track.artwork} alt={track.title} loading="lazy" />
        ) : (
          <div className="m3-art-placeholder small">
            <Icon name="music_note" size={20} />
          </div>
        )}
      </div>

      <div className="m3-track-row-info">
        <span className="m3-track-row-title">{track.title}</span>
        <span className="m3-track-row-artist">
          {track.provider === 'soundcloud' || track.provider === 'spotify' ? (
            <img
              src={track.provider === 'soundcloud' ? '/soundcloud-icon.png' : '/spotify-icon.png'}
              alt={provider.name}
              className="m3-provider-mini-icon"
              title={provider.name}
            />
          ) : (
            <span
              className="m3-provider-dot"
              style={{ backgroundColor: provider.color }}
              title={provider.name}
            />
          )}
          {track.artist}
        </span>
      </div>

      <span className="m3-track-row-duration">{formatDurationMs(track.durationMs)}</span>

      <div className="m3-track-row-actions" onClick={(e) => e.stopPropagation()}>
        <button
          className={`m3-icon-btn small ${isLiked ? 'liked' : ''}`}
          onClick={onToggleLike}
          title={isLiked ? 'Убрать из любимых' : 'В любимые'}
        >
          <Icon name="favorite" filled={isLiked} size={19} />
        </button>
        {onAddToQueue && (
          <button
            className="m3-icon-btn small"
            onClick={onAddToQueue}
            title="В очередь"
          >
            <Icon name="queue_music" size={19} />
          </button>
        )}
        {onRemove && (
          <button
            className="m3-icon-btn small"
            onClick={onRemove}
            title="Удалить"
          >
            <Icon name="close" size={19} />
          </button>
        )}
      </div>
    </div>
  );
};
