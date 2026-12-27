export interface ProfileStyleOption {
  id: string;
  label: string;
}

export interface FontOption extends ProfileStyleOption {
  family: string;
}

export const PROFILE_COLORS = [
  '#EF4444',
  '#C2410C',
  '#CA8A04',
  '#16A34A',
  '#0891B2',
  '#0284C7',
  '#2563EB',
  '#4F46E5',
  '#7C3AED',
  '#BE185D',
];

export const PROFILE_LAYOUTS: ProfileStyleOption[] = [
  { id: 'avatar', label: 'С аватаром' },
  { id: 'big-nick', label: 'Большой ник' },
  { id: 'banner', label: 'Баннер обложки' },
  { id: 'center', label: 'По центру' },
];

export const NICK_FONTS: FontOption[] = [
  { id: 'default', label: 'По умолчанию', family: "'Onest', sans-serif" },
  { id: 'caveat', label: 'Caveat', family: "'Caveat', cursive" },
  { id: 'pixel', label: 'Pixel', family: "'Press Start 2P', monospace" },
  { id: 'russo', label: 'Russo', family: "'Russo One', sans-serif" },
  { id: 'monoton', label: 'Monoton', family: "'Monoton', cursive" },
  { id: 'pacifico', label: 'Pacifico', family: "'Pacifico', cursive" },
  { id: 'orbitron', label: 'Orbitron', family: "'Orbitron', sans-serif" },
  { id: 'amatic', label: 'Amatic', family: "'Amatic SC', cursive" },
  { id: 'lobster', label: 'Lobster', family: "'Lobster', cursive" },
];

export const NICK_EFFECTS: ProfileStyleOption[] = [
  { id: 'none', label: 'Без эффекта' },
  { id: 'shimmer', label: 'Переливающийся' },
  { id: 'neon', label: 'Неон' },
  { id: 'cartoon', label: 'Мультфильм' },
  { id: 'highlight', label: 'Выделение' },
  { id: '3d', label: '3D' },
  { id: 'retro', label: 'Ретро' },
];

export function getNickFontFamily(fontId?: string): string {
  return NICK_FONTS.find((f) => f.id === fontId)?.family || "'Onest', sans-serif";
}
