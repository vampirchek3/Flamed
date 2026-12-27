import React from 'react';
import { Icon } from './Icon';

interface TitleBarProps {
  currentTrackTitle?: string | null;
  currentTrackArtist?: string | null;
  isPlaying?: boolean;
  onOpenSearch?: () => void;
}

function isTauriApp(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.location.protocol === 'tauri:' ||
    window.location.hostname === 'tauri.localhost' ||
    '__TAURI_INTERNALS__' in window ||
    '__TAURI__' in window
  );
}

async function getTauriWindow() {
  const internals = (window as unknown as {
    __TAURI_INTERNALS__?: {
      invoke: (cmd: string, args?: Record<string, unknown>) => Promise<unknown>;
    };
  }).__TAURI_INTERNALS__;
  if (!internals?.invoke) return null;
  return internals.invoke;
}

export const TitleBar: React.FC<TitleBarProps> = ({
  currentTrackTitle,
  currentTrackArtist,
  isPlaying,
  onOpenSearch,
}) => {
  if (!isTauriApp()) return null;

  const handleMinimize = async () => {
    const invoke = await getTauriWindow();
    invoke?.('plugin:window|minimize', { label: 'main' }).catch(() => {});
  };

  const handleMaximize = async () => {
    const invoke = await getTauriWindow();
    invoke?.('plugin:window|toggle_maximize', { label: 'main' }).catch(() => {});
  };

  const handleClose = async () => {
    const invoke = await getTauriWindow();
    invoke?.('plugin:window|close', { label: 'main' }).catch(() => {});
  };

  const handleStartDrag = async (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest('button')) return;
    if (e.buttons !== 1) return;
    const invoke = await getTauriWindow();
    invoke?.('plugin:window|start_dragging', { label: 'main' }).catch(() => {});
  };

  return (
    <header
      className="flamed-titlebar"
      onMouseDown={handleStartDrag}
      onDoubleClick={handleMaximize}
      data-tauri-drag-region
    >
      <div className="tb-left" data-tauri-drag-region>
        <img src="/flamed-logo.png" alt="Flamed" className="tb-logo" />
        <span className="tb-brand">Flamed</span>
        <span className="tb-pill-winter">
          <Icon name="ac_unit" size={12} />
          Winter
        </span>
      </div>

      <div className="tb-center" data-tauri-drag-region>
        {currentTrackTitle ? (
          <div className="tb-now-playing" data-tauri-drag-region>
            <span className={`tb-np-dot ${isPlaying ? 'playing' : ''}`} />
            <span className="tb-np-text">
              {currentTrackTitle}
              {currentTrackArtist ? ` · ${currentTrackArtist}` : ''}
            </span>
          </div>
        ) : (
          onOpenSearch && (
            <button type="button" className="tb-search-pill" onClick={onOpenSearch}>
              <Icon name="search" size={14} />
              <span>Найти трек</span>
              <kbd>Ctrl+K</kbd>
            </button>
          )
        )}
      </div>

      <div className="tb-controls">
        <button
          type="button"
          className="tb-btn"
          onClick={handleMinimize}
          title="Свернуть"
          aria-label="Свернуть"
        >
          <Icon name="remove" size={16} />
        </button>
        <button
          type="button"
          className="tb-btn"
          onClick={handleMaximize}
          title="Развернуть"
          aria-label="Развернуть"
        >
          <Icon name="crop_square" size={14} />
        </button>
        <button
          type="button"
          className="tb-btn tb-close"
          onClick={handleClose}
          title="Закрыть"
          aria-label="Закрыть"
        >
          <Icon name="close" size={16} />
        </button>
      </div>
    </header>
  );
};
