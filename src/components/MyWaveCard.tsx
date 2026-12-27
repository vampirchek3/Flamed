import React from 'react';
import { Icon } from './Icon';

export interface WaveMood {
  id: string;
  label: string;
  query: string;
  icon: string;
}

export const WAVE_MOODS: WaveMood[] = [
  { id: 'vibe', label: 'Для тебя', query: 'пошлая молли', icon: 'auto_awesome' },
  { id: 'molly', label: 'Пошлая Молли', query: 'пошлая молли', icon: 'local_fire_department' },
  { id: 'peremotka', label: 'Перемотка', query: 'перемотка', icon: 'nightlife' },
  { id: 'onda', label: 'ONDA ANDAR', query: 'onda andar', icon: 'graphic_eq' },
  { id: 'indie', label: 'Инди-рок', query: 'ssshhhiiittt', icon: 'music_note' },
  { id: 'chill', label: 'Ночной вайб', query: 'молчат дома', icon: 'spa' },
];

interface MyWaveCardProps {
  activeMood: string;
  isWavePlaying: boolean;
  loading: boolean;
  onSelectMood: (mood: WaveMood) => void;
  onToggleWave: () => void;
}

export const MyWaveCard: React.FC<MyWaveCardProps> = ({
  activeMood,
  isWavePlaying,
  loading,
  onSelectMood,
  onToggleWave,
}) => {
  return (
    <section className={`my-wave-hero ${isWavePlaying ? 'is-playing' : ''}`}>
      <div className="my-wave-glow" aria-hidden="true" />
      <div className="my-wave-bg-rings" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>

      <div className="my-wave-content">
        <button
          type="button"
          className={`my-wave-orb-btn ${isWavePlaying ? 'playing' : ''}`}
          onClick={onToggleWave}
          aria-label={isWavePlaying ? 'Остановить Мою волну' : 'Запустить Мою волну'}
        >
          <span className="my-wave-orb-gradient" />
          <span className="my-wave-orb-core">
            {loading ? (
              <Icon name="progress_activity" className="m3-spin" size={38} />
            ) : (
              <Icon name={isWavePlaying ? 'pause' : 'play_arrow'} filled size={44} />
            )}
          </span>
        </button>

        <div className="my-wave-info">
          <div className="my-wave-label">
            <Icon name="graphic_eq" size={16} />
            {isWavePlaying ? 'Играет сейчас' : 'Бесконечный поток'}
          </div>
          <h2 className="my-wave-title">Моя волна</h2>
          <p className="my-wave-sub">
            Музыка под твоё настроение — подбирается автоматически без остановки
          </p>

          <div className="my-wave-moods">
            {WAVE_MOODS.map((mood) => (
              <button
                key={mood.id}
                type="button"
                className={`my-wave-mood-chip ${activeMood === mood.id ? 'active' : ''}`}
                onClick={() => onSelectMood(mood)}
              >
                <Icon name={mood.icon} size={15} />
                {mood.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
