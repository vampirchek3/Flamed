import React, { useMemo } from 'react';

interface SnowfallProps {
  enabled: boolean;
}

export const Snowfall: React.FC<SnowfallProps> = ({ enabled }) => {
  const flakes = useMemo(
    () =>
      Array.from({ length: 28 }).map((_, i) => ({
        id: i,
        left: `${((i * 37) % 100) + (i % 3) * 0.4}%`,
        size: 2 + (i % 4) * 1.4,
        duration: 8 + (i % 7) * 2.1,
        delay: -((i * 1.7) % 12),
        opacity: 0.22 + (i % 5) * 0.12,
        drift: i % 2 === 0 ? 18 : -18,
      })),
    []
  );

  if (!enabled) return null;

  return (
    <div className="snowfall-layer" aria-hidden="true">
      {flakes.map((f) => (
        <span
          key={f.id}
          className="snowflake"
          style={{
            left: f.left,
            width: `${f.size}px`,
            height: `${f.size}px`,
            opacity: f.opacity,
            animationDuration: `${f.duration}s`,
            animationDelay: `${f.delay}s`,
            ['--snow-drift' as string]: `${f.drift}px`,
          }}
        />
      ))}
    </div>
  );
};
