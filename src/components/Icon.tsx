import React from 'react';

interface IconProps {
  name: string;
  filled?: boolean;
  size?: number;
  className?: string;
}

export const Icon: React.FC<IconProps> = ({ name, filled = false, size = 24, className = '' }) => {
  return (
    <span
      className={`material-symbols-rounded ${className}`}
      style={{
        fontSize: `${size}px`,
        fontVariationSettings: `'FILL' ${filled ? 1 : 0}, 'wght' 500, 'GRAD' 0, 'opsz' ${Math.min(
          48,
          Math.max(20, size)
        )}`,
      }}
      aria-hidden="true"
    >
      {name}
    </span>
  );
};
