import React, { useRef, useState } from 'react';

interface WavyProgressBarProps {
  currentTime: number;
  duration: number;
  isPlaying: boolean;
  onSeek: (time: number) => void;
  compact?: boolean;
}

/**
 * Iconic Material You (Android 13–15) wavy/squiggly progress bar.
 * Gently animates when music is playing and flattens smoothly when paused.
 */
export const WavyProgressBar: React.FC<WavyProgressBarProps> = ({
  currentTime,
  duration,
  isPlaying,
  onSeek,
  compact = false,
}) => {
  const trackRef = useRef<HTMLDivElement>(null);
  const [hoverRatio, setHoverRatio] = useState<number | null>(null);
  const [dragging, setDragging] = useState(false);
  const [dragRatio, setDragRatio] = useState<number | null>(null);

  const safeDuration = duration > 0 ? duration : 1;
  const ratio =
    dragRatio !== null
      ? dragRatio
      : Math.max(0, Math.min(1, currentTime / safeDuration));

  const getRatioFromClientX = (clientX: number) => {
    const rect = trackRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return 0;
    return Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const next = getRatioFromClientX(e.clientX);
    setDragging(true);
    setDragRatio(next);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const next = getRatioFromClientX(e.clientX);
    setHoverRatio(next);
    if (dragging) {
      setDragRatio(next);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragging) {
      const next = getRatioFromClientX(e.clientX);
      setDragging(false);
      setDragRatio(null);
      onSeek(next * safeDuration);
    }
  };

  const percent = ratio * 100;
  const waveHeight = compact ? 10 : 14;

  return (
    <div
      ref={trackRef}
      className={`m3-wave-bar ${compact ? 'compact' : ''} ${isPlaying ? 'playing' : 'paused'}`}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerLeave={() => {
        if (!dragging) setHoverRatio(null);
      }}
      role="slider"
      aria-label="Позиция воспроизведения"
      aria-valuemin={0}
      aria-valuemax={Math.round(safeDuration)}
      aria-valuenow={Math.round(currentTime)}
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight') onSeek(Math.min(safeDuration, currentTime + 5));
        if (e.key === 'ArrowLeft') onSeek(Math.max(0, currentTime - 5));
      }}
    >
      {/* Inactive track */}
      <div className="m3-wave-inactive" />

      {/* Active wavy track */}
      <div className="m3-wave-active-clip" style={{ width: `${percent}%` }}>
        {isPlaying ? (
          <svg
            className="m3-wave-svg"
            viewBox="0 0 240 14"
            preserveAspectRatio="none"
            style={{ height: `${waveHeight}px` }}
          >
            <path
              className="m3-wave-path"
              d="M0 7 Q 7.5 1.5, 15 7 T 30 7 T 45 7 T 60 7 T 75 7 T 90 7 T 105 7 T 120 7 T 135 7 T 150 7 T 165 7 T 180 7 T 195 7 T 210 7 T 225 7 T 240 7 T 255 7 T 270 7 T 285 7 T 300 7"
            />
          </svg>
        ) : (
          <div className="m3-wave-flat" />
        )}
      </div>

      {/* Hover indicator */}
      {hoverRatio !== null && !dragging && (
        <div className="m3-wave-hover" style={{ left: `${hoverRatio * 100}%` }} />
      )}

      {/* Expressive vertical pill thumb */}
      <div
        className={`m3-wave-thumb ${dragging ? 'dragging' : ''}`}
        style={{ left: `${percent}%` }}
      />
    </div>
  );
};
