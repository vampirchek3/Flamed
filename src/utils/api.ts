/**
 * Resolves the API base URL automatically:
 * - In Vite dev server (localhost:5173) uses relative "" so Vite proxies /api to :3001
 * - In Tauri desktop EXE (tauri://localhost or http://tauri.localhost) hits the embedded Rust server on http://127.0.0.1:3001
 */
export function getApiBase(): string {
  if (typeof window === 'undefined') return '';
  const configured = (import.meta as { env?: Record<string, string | undefined> }).env?.VITE_API_BASE;
  if (configured && configured.trim()) {
    return configured.trim().replace(/\/+$/, '');
  }
  const proto = window.location.protocol;
  const host = window.location.hostname;
  const isTauri =
    proto === 'tauri:' ||
    host === 'tauri.localhost' ||
    '__TAURI_INTERNALS__' in window ||
    '__TAURI__' in window;
  return isTauri ? 'http://127.0.0.1:3001' : '';
}

export function apiUrl(path: string): string {
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  return `${getApiBase()}${path}`;
}
