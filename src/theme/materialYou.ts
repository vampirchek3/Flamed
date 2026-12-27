export type ThemeMode = 'dark' | 'light';

export interface SeedPreset {
  id: string;
  name: string;
  hex: string;
}

export const SEED_PRESETS: SeedPreset[] = [
  { id: 'winter', name: 'Зима', hex: '#5FB8FF' },
  { id: 'frost', name: 'Лёд', hex: '#88E0EF' },
  { id: 'flame', name: 'Flame', hex: '#FF6A3D' },
  { id: 'violet', name: 'Лаванда', hex: '#8B5CF6' },
  { id: 'emerald', name: 'Изумруд', hex: '#1DB954' },
  { id: 'rose', name: 'Роза', hex: '#F43F5E' },
];

interface HSL {
  h: number; // 0..360
  s: number; // 0..100
  l: number; // 0..100
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return [255, 106, 61];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function rgbToHsl(r: number, g: number, b: number): HSL {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  let h = 0;
  const l = (max + min) / 2;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));

  if (d !== 0) {
    switch (max) {
      case rn:
        h = ((gn - bn) / d + (gn < bn ? 6 : 0)) * 60;
        break;
      case gn:
        h = ((bn - rn) / d + 2) * 60;
        break;
      default:
        h = ((rn - gn) / d + 4) * 60;
        break;
    }
  }
  return { h: (h + 360) % 360, s: s * 100, l: l * 100 };
}

function hslToHex(h: number, s: number, l: number): string {
  const hn = ((h % 360) + 360) % 360;
  const sn = clamp(s, 0, 100) / 100;
  const ln = clamp(l, 0, 100) / 100;
  const c = (1 - Math.abs(2 * ln - 1)) * sn;
  const x = c * (1 - Math.abs(((hn / 60) % 2) - 1));
  const m = ln - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;

  if (hn < 60) [r, g, b] = [c, x, 0];
  else if (hn < 120) [r, g, b] = [x, c, 0];
  else if (hn < 180) [r, g, b] = [0, c, x];
  else if (hn < 240) [r, g, b] = [0, x, c];
  else if (hn < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];

  const toHex = (n: number) =>
    Math.round((n + m) * 255)
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function tone(h: number, s: number, l: number): string {
  return hslToHex(h, s, l);
}

/**
 * Generates authentic Material Design 3 (Material You) CSS custom properties
 * from any seed hex color and light/dark mode.
 */
export function buildMaterialYouTokens(seedHex: string, mode: ThemeMode): Record<string, string> {
  const [r, g, b] = hexToRgb(seedHex);
  const base = rgbToHsl(r, g, b);
  const pH = base.h;
  const pS = clamp(base.s, 42, 85);
  const secH = (pH + 14) % 360;
  const secS = clamp(pS * 0.34, 14, 28);
  const tertH = (pH + 58) % 360;
  const tertS = clamp(pS * 0.56, 26, 48);
  const neuS = clamp(pS * 0.14, 6, 16);
  const nvS = clamp(pS * 0.2, 8, 22);

  if (mode === 'dark') {
    return {
      '--md-sys-color-primary': tone(pH, clamp(pS + 8, 60, 92), 78),
      '--md-sys-color-on-primary': tone(pH, clamp(pS, 50, 82), 18),
      '--md-sys-color-primary-container': tone(pH, clamp(pS * 0.85, 42, 72), 28),
      '--md-sys-color-on-primary-container': tone(pH, clamp(pS + 10, 62, 94), 91),

      '--md-sys-color-secondary': tone(secH, secS + 10, 77),
      '--md-sys-color-on-secondary': tone(secH, secS + 8, 19),
      '--md-sys-color-secondary-container': tone(secH, secS + 4, 27),
      '--md-sys-color-on-secondary-container': tone(secH, secS + 14, 90),

      '--md-sys-color-tertiary': tone(tertH, tertS + 8, 78),
      '--md-sys-color-on-tertiary': tone(tertH, tertS + 6, 19),
      '--md-sys-color-tertiary-container': tone(tertH, tertS, 28),
      '--md-sys-color-on-tertiary-container': tone(tertH, tertS + 12, 91),

      '--md-sys-color-background': tone(pH, neuS, 7),
      '--md-sys-color-surface': tone(pH, neuS, 8),
      '--md-sys-color-surface-dim': tone(pH, neuS, 6),
      '--md-sys-color-surface-bright': tone(pH, neuS + 2, 22),
      '--md-sys-color-surface-container-lowest': tone(pH, neuS, 5),
      '--md-sys-color-surface-container-low': tone(pH, neuS + 1, 10),
      '--md-sys-color-surface-container': tone(pH, neuS + 2, 13),
      '--md-sys-color-surface-container-high': tone(pH, neuS + 3, 17),
      '--md-sys-color-surface-container-highest': tone(pH, neuS + 4, 21),

      '--md-sys-color-on-surface': tone(pH, 14, 92),
      '--md-sys-color-on-surface-variant': tone(pH, nvS, 74),
      '--md-sys-color-outline': tone(pH, nvS, 52),
      '--md-sys-color-outline-variant': tone(pH, nvS, 26),

      '--md-sys-color-error': '#FFB4AB',
      '--md-sys-color-on-error': '#690005',
      '--md-sys-color-error-container': '#93000A',
      '--md-sys-color-on-error-container': '#FFDAD6',

      '--md-sys-color-scrim': 'rgba(0, 0, 0, 0.62)',
      '--md-seed-rgb': `${r}, ${g}, ${b}`,
    };
  }

  return {
    '--md-sys-color-primary': tone(pH, clamp(pS, 52, 86), 40),
    '--md-sys-color-on-primary': '#FFFFFF',
    '--md-sys-color-primary-container': tone(pH, clamp(pS + 8, 60, 92), 89),
    '--md-sys-color-on-primary-container': tone(pH, clamp(pS, 48, 82), 14),

    '--md-sys-color-secondary': tone(secH, secS + 6, 38),
    '--md-sys-color-on-secondary': '#FFFFFF',
    '--md-sys-color-secondary-container': tone(secH, secS + 16, 89),
    '--md-sys-color-on-secondary-container': tone(secH, secS + 8, 16),

    '--md-sys-color-tertiary': tone(tertH, tertS + 4, 38),
    '--md-sys-color-on-tertiary': '#FFFFFF',
    '--md-sys-color-tertiary-container': tone(tertH, tertS + 14, 89),
    '--md-sys-color-on-tertiary-container': tone(tertH, tertS + 6, 16),

    '--md-sys-color-background': tone(pH, neuS + 6, 97),
    '--md-sys-color-surface': tone(pH, neuS + 6, 97),
    '--md-sys-color-surface-dim': tone(pH, neuS + 4, 88),
    '--md-sys-color-surface-bright': tone(pH, neuS + 6, 99),
    '--md-sys-color-surface-container-lowest': '#FFFFFF',
    '--md-sys-color-surface-container-low': tone(pH, neuS + 6, 95),
    '--md-sys-color-surface-container': tone(pH, neuS + 6, 92),
    '--md-sys-color-surface-container-high': tone(pH, neuS + 6, 89),
    '--md-sys-color-surface-container-highest': tone(pH, neuS + 6, 86),

    '--md-sys-color-on-surface': tone(pH, 18, 12),
    '--md-sys-color-on-surface-variant': tone(pH, nvS, 32),
    '--md-sys-color-outline': tone(pH, nvS, 48),
    '--md-sys-color-outline-variant': tone(pH, nvS, 80),

    '--md-sys-color-error': '#BA1A1A',
    '--md-sys-color-on-error': '#FFFFFF',
    '--md-sys-color-error-container': '#FFDAD6',
    '--md-sys-color-on-error-container': '#410002',

    '--md-sys-color-scrim': 'rgba(0, 0, 0, 0.36)',
    '--md-seed-rgb': `${r}, ${g}, ${b}`,
  };
}

export function applyMaterialYouTheme(seedHex: string, mode: ThemeMode): void {
  const tokens = buildMaterialYouTokens(seedHex, mode);
  const root = document.documentElement;
  root.setAttribute('data-theme', mode);
  for (const [key, value] of Object.entries(tokens)) {
    root.style.setProperty(key, value);
  }
}

/**
 * Extracts a vibrant Material You seed color from an image URL using Canvas.
 * Gracefully falls back if CORS blocks pixel reads.
 */
export function extractDominantColor(imageUrl: string): Promise<string | null> {
  return new Promise((resolve) => {
    if (!imageUrl) {
      resolve(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.referrerPolicy = 'no-referrer';

    const timeout = window.setTimeout(() => resolve(null), 3500);

    img.onload = () => {
      window.clearTimeout(timeout);
      try {
        const size = 28;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.drawImage(img, 0, 0, size, size);
        const { data } = ctx.getImageData(0, 0, size, size);

        // Score hue buckets by saturation & mid-range brightness (Material You style)
        const buckets = new Array(24).fill(0).map(() => ({
          score: 0,
          r: 0,
          g: 0,
          b: 0,
          count: 0,
        }));

        for (let i = 0; i < data.length; i += 4) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const a = data[i + 3];
          if (a < 180) continue;
          const hsl = rgbToHsl(r, g, b);
          if (hsl.l < 14 || hsl.l > 90 || hsl.s < 18) continue;

          const idx = Math.floor(hsl.h / 15) % 24;
          const weight = (hsl.s / 100) * (1 - Math.abs(hsl.l - 50) / 52);
          buckets[idx].score += Math.max(0.05, weight);
          buckets[idx].r += r * weight;
          buckets[idx].g += g * weight;
          buckets[idx].b += b * weight;
          buckets[idx].count += weight;
        }

        let best = buckets[0];
        for (const bucket of buckets) {
          if (bucket.score > best.score) best = bucket;
        }

        if (best.count === 0) {
          resolve(null);
          return;
        }

        const avgR = Math.round(best.r / best.count);
        const avgG = Math.round(best.g / best.count);
        const avgB = Math.round(best.b / best.count);
        const toHex = (n: number) => clamp(n, 0, 255).toString(16).padStart(2, '0');
        resolve(`#${toHex(avgR)}${toHex(avgG)}${toHex(avgB)}`);
      } catch {
        resolve(null);
      }
    };

    img.onerror = () => {
      window.clearTimeout(timeout);
      resolve(null);
    };

    img.src = imageUrl;
  });
}
