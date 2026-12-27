import React from 'react';
import { Icon } from './Icon';

interface VolumeControlProps {
  volume: number;
  isMuted: boolean;
  onChange: (volume: number) => void;
  onToggleMute: () => void;
  showPercent?: boolean;
  wide?: boolean;
}

export const VolumeControl: React.FC<VolumeControlProps> = ({
  volume,
  isMuted,
  onChange,
  onToggleMute,
  showPercent = false,
  wide = false,
}) => {
  const effective = isMuted ? 0 : volume;
  const percent = Math.round(effective * 100);

  const iconName =
    effective === 0 ? 'volume_off' : effective < 0.35 ? 'volume_mute' : effective < 0.7 ? 'volume_down' : 'volume_up';

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.05 : -0.05;
    const next = Math.max(0, Math.min(1, Number((effective + delta).toFixed(2))));
    onChange(next);
  };

  return (
    <div
      className={`m3-volume-control ${wide ? 'wide' : ''}`}
      onWheel={handleWheel}
      title={`Громкость: ${percent}% (можно крутить колесом)`}
    >
      <button
        className="m3-icon-btn small"
        onClick={onToggleMute}
        title={isMuted || volume === 0 ? 'Включить звук' : 'Выключить звук'}
        aria-label={isMuted || volume === 0 ? 'Включить звук' : 'Выключить звук'}
      >
        <Icon name={iconName} size={21} />
      </button>

      <div className="m3-slider-wrap">
        <input
          type="range"
          className="m3-m3-slider"
          min={0}
          max={1}
          step={0.01}
          value={effective}
          onChange={(e) => onChange(Number(e.target.value))}
          style={{ ['--slider-pct' as string]: `${percent}%` }}
          aria-label="Громкость"
        />
      </div>

      {showPercent && <span className="m3-volume-pct">{percent}%</span>}
    </div>
  );
};
