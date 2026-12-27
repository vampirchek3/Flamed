import React, { useState } from 'react';
import { logoutAccount, redeemPlusKey, type AuthUser } from '../services/auth';
import { SEED_PRESETS, type ThemeMode } from '../theme/materialYou';
import { Icon } from './Icon';
import { ProfileSettingsCard } from './ProfileSettingsCard';
import { VolumeControl } from './VolumeControl';

type SettingsSection =
  | 'profile'
  | 'plus'
  | 'stats'
  | 'appearance'
  | 'audio'
  | 'shortcuts'
  | 'data';

const PLUS_PERKS = [
  { label: 'Бейдж Plus в профиле и чате', free: null },
  { label: 'Расширенные цвета и стиль профиля', free: 'Обычный' },
  { label: 'Анимированные аватар и баннер', free: 'Статичные' },
  { label: 'Наивысшее качество аудиопотока', free: 'Стандартное' },
  { label: '«Моя волна»: все настроения и языки', free: '3 настроения' },
  { label: 'Безлимитные лайки и история', free: 'До 500' },
  { label: 'Приоритетная синхронизация', free: 'Обычная' },
  { label: 'Комнаты совместного прослушивания', free: 'До 2' },
  { label: 'Ранний доступ к новым функциям', free: null },
];

interface SettingsViewProps {
  user: AuthUser;
  syncing: boolean;
  likedCount: number;
  recentCount: number;
  themeMode: ThemeMode;
  seedHex: string;
  dynamicColorEnabled: boolean;
  snowEnabled: boolean;
  wavyBarEnabled: boolean;
  autoplayEnabled: boolean;
  spotifyBridgeEnabled: boolean;
  volume: number;
  isMuted: boolean;
  onUserUpdated: (u: AuthUser) => void;
  onLogout: () => void;
  onThemeMode: (m: ThemeMode) => void;
  onSeedHex: (hex: string) => void;
  onDynamicColor: (v: boolean) => void;
  onSnow: (v: boolean) => void;
  onWavyBar: (v: boolean) => void;
  onAutoplay: (v: boolean) => void;
  onSpotifyBridge: (v: boolean) => void;
  onVolumeChange: (v: number) => void;
  onToggleMute: () => void;
  onExportLibrary: () => void;
  onClearHistory: () => void;
  onToast: (msg: string) => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  user,
  syncing,
  likedCount,
  recentCount,
  themeMode,
  seedHex,
  dynamicColorEnabled,
  snowEnabled,
  wavyBarEnabled,
  autoplayEnabled,
  spotifyBridgeEnabled,
  volume,
  isMuted,
  onUserUpdated,
  onLogout,
  onThemeMode,
  onSeedHex,
  onDynamicColor,
  onSnow,
  onWavyBar,
  onAutoplay,
  onSpotifyBridge,
  onVolumeChange,
  onToggleMute,
  onExportLibrary,
  onClearHistory,
  onToast,
}) => {
  const [section, setSection] = useState<SettingsSection>('plus');
  const [search, setSearch] = useState('');
  const [plusBusy, setPlusBusy] = useState(false);
  const [promoCode, setPromoCode] = useState('');
  const [promoError, setPromoError] = useState<string | null>(null);
  const [selectedPlan, setSelectedPlan] = useState<'1m' | '3m' | '1y'>('1m');

  const accountItems: Array<{ id: SettingsSection; label: string; icon: string }> = [
    { id: 'profile', label: 'Профиль', icon: 'person' },
    { id: 'plus', label: 'Подписка Plus', icon: 'diamond' },
    { id: 'stats', label: 'Статистика', icon: 'bar_chart' },
  ];

  const appItems: Array<{ id: SettingsSection; label: string; icon: string }> = [
    { id: 'appearance', label: 'Оформление', icon: 'palette' },
    { id: 'audio', label: 'Аудио', icon: 'headphones' },
    { id: 'shortcuts', label: 'Клавиши', icon: 'keyboard' },
    { id: 'data', label: 'Данные', icon: 'storage' },
  ];

  const filterItem = (item: { label: string }) =>
    !search.trim() || item.label.toLowerCase().includes(search.trim().toLowerCase());

  const initial = (user.name || 'U').trim().charAt(0).toUpperCase();

  const handleRedeemKey = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = promoCode.trim().toUpperCase();
    if (!clean) return;
    setPromoError(null);
    setPlusBusy(true);
    try {
      const res = await redeemPlusKey(clean);
      onUserUpdated(res.user);
      setPromoCode('');
      onToast(`Flamed Plus активирован на ${res.daysAdded} дн.!`);
    } catch (err) {
      setPromoError(err instanceof Error ? err.message : 'Ошибка активации ключа');
    } finally {
      setPlusBusy(false);
    }
  };

  const expiresLabel = user.plusExpiresAt
    ? new Date(user.plusExpiresAt).toLocaleDateString('ru-RU')
    : user.isPlus
    ? 'Навсегда'
    : null;

  return (
    <div className="m3-page settings-split-layout">
      {/* LEFT CATEGORIZED SIDEBAR */}
      <aside className="settings-sidebar">
        <div className="settings-user-card">
          <div className="settings-user-avatar">
            {user.avatarUrl ? (
              <img src={user.avatarUrl} alt={user.name} />
            ) : (
              <span style={{ backgroundColor: user.avatarColor }}>{initial}</span>
            )}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: 700, fontSize: 14, display: 'flex', alignItems: 'center', gap: 5 }}>
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {user.name}
              </span>
              {user.isPlus && (
                <Icon name="diamond" filled size={14} className="plus-diamond-icon" />
              )}
            </div>
            <div style={{ fontSize: 12, color: 'var(--md-sys-color-on-surface-variant)', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              @{user.username || user.email.split('@')[0]}
            </div>
          </div>
          <button
            className="m3-icon-btn small"
            title="Выйти"
            onClick={async () => {
              await logoutAccount();
              onLogout();
            }}
          >
            <Icon name="logout" size={18} />
          </button>
        </div>

        <div className="settings-nav-group">
          <div className="settings-group-title">Аккаунт</div>
          <div className="settings-nav-card">
            {accountItems.filter(filterItem).map((item) => (
              <button
                key={item.id}
                className={`settings-nav-btn ${section === item.id ? 'active' : ''}`}
                onClick={() => setSection(item.id)}
              >
                <Icon name={item.icon} filled={section === item.id} size={19} />
                <span>{item.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="settings-nav-group">
          <div className="settings-group-title">Приложение</div>
          <div className="settings-nav-card">
            {appItems.filter(filterItem).map((item) => (
              <button
                key={item.id}
                className={`settings-nav-btn ${section === item.id ? 'active' : ''}`}
                onClick={() => setSection(item.id)}
              >
                <Icon name={item.icon} filled={section === item.id} size={19} />
                <span>{item.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="settings-search-box">
          <Icon name="search" size={17} />
          <input
            type="text"
            placeholder="Поиск по настройкам"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </aside>

      {/* RIGHT CONTENT AREA */}
      <section className="settings-content">
        {/* PLUS SUBSCRIPTION */}
        {section === 'plus' && (
          <div className="m3-section">
            <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
              <div>
                <h1 className="settings-title">Подписка Flamed Plus</h1>
                <p className="settings-sub">
                  {user.isPlus
                    ? 'У вас активна подписка Flamed Plus'
                    : 'У вас нет активной подписки'}
                </p>
              </div>
              {user.isPlus && (
                <span className="plus-active-badge">
                  <Icon name="diamond" filled size={15} />
                  Plus активен
                </span>
              )}
            </header>

            <div className="plus-hero-card">
              <p className="plus-hero-desc">
                {user.isPlus
                  ? `Flamed Plus активен${expiresLabel ? ` · действует: ${expiresLabel}` : ''}`
                  : 'Выбери тариф или активируй промокод / подарочный ключ от администратора'}
              </p>

              <div className="plus-plans-row">
                {[
                  { id: '1m' as const, title: '1 месяц', price: '149 ₽', note: 'Гибкий' },
                  { id: '3m' as const, title: '3 месяца', price: '399 ₽', note: 'Выгодно' },
                  { id: '1y' as const, title: '1 год', price: '1 290 ₽', note: '-28%' },
                ].map((plan) => (
                  <button
                    key={plan.id}
                    type="button"
                    className={`plus-plan-tile ${selectedPlan === plan.id ? 'active' : ''}`}
                    onClick={() => setSelectedPlan(plan.id)}
                  >
                    <span className="plus-plan-note">{plan.note}</span>
                    <strong>{plan.title}</strong>
                    <span className="plus-plan-price">{plan.price}</span>
                  </button>
                ))}
              </div>

              <form onSubmit={handleRedeemKey} style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <input
                  type="text"
                  className="m3-input"
                  style={{ flex: 1, minWidth: 200, textTransform: 'uppercase', letterSpacing: '0.04em' }}
                  placeholder="FLAMED-XXXX-XXXX-XXXX"
                  value={promoCode}
                  onChange={(e) => {
                    setPromoCode(e.target.value);
                    setPromoError(null);
                  }}
                />
                <button
                  type="submit"
                  className="plus-cta-btn"
                  style={{ padding: '0 22px', height: 46 }}
                  disabled={plusBusy || !promoCode.trim()}
                >
                  <Icon
                    name={plusBusy ? 'progress_activity' : 'vpn_key'}
                    className={plusBusy ? 'm3-spin' : ''}
                    size={19}
                  />
                  Активировать ключ
                </button>
              </form>

              {promoError && <div className="m3-error-banner">{promoError}</div>}

              <div style={{ fontSize: 12.5, color: 'var(--md-sys-color-on-surface-variant)' }}>
                Ключи активации создаются в <strong>Админ-панели</strong> (в будущем здесь подключается ЮKassa / Stripe / CryptoBot).
              </div>
            </div>

            <div className="plus-perks-card">
              <h3 style={{ margin: '0 0 12px', fontSize: 16 }}>Преимущества Plus</h3>
              <div className="plus-perks-list">
                {PLUS_PERKS.map((perk) => (
                  <div key={perk.label} className="plus-perk-row">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                      <Icon name="check" size={18} className="plus-perk-check" />
                      <span>{perk.label}</span>
                    </div>
                    {perk.free && (
                      <span className="plus-free-pill">Бесплатно: {perk.free}</span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* PROFILE EDITOR */}
        {section === 'profile' && (
          <div className="m3-section">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <h1 className="settings-title">Профиль</h1>
              <span className="m3-status-pill">
                <Icon name={syncing ? 'sync' : 'cloud_done'} className={syncing ? 'm3-spin' : ''} size={16} />
                {syncing ? 'Синхронизация...' : 'Сохранено'}
              </span>
            </div>
            <ProfileSettingsCard
              user={user}
              onUpdated={onUserUpdated}
              onLogout={onLogout}
              onToast={onToast}
            />
          </div>
        )}

        {/* STATS */}
        {section === 'stats' && (
          <div className="m3-section">
            <h1 className="settings-title">Статистика</h1>
            <div className="admin-stats-grid">
              <div className="admin-stat-card">
                <span className="admin-stat-value">{likedCount}</span>
                <span className="admin-stat-label">Любимых треков</span>
              </div>
              <div className="admin-stat-card">
                <span className="admin-stat-value">{recentCount}</span>
                <span className="admin-stat-label">В истории</span>
              </div>
              <div className="admin-stat-card">
                <span className="admin-stat-value">{user.isPlus ? 'Plus' : 'Free'}</span>
                <span className="admin-stat-label">Тариф</span>
              </div>
            </div>
          </div>
        )}

        {/* APPEARANCE */}
        {section === 'appearance' && (
          <div className="m3-section">
            <h1 className="settings-title">Оформление</h1>
            <div className="m3-card">
              <div className="m3-switch-row">
                <div>
                  <div style={{ fontWeight: 600, fontSize: 14 }}>Зимний снегопад</div>
                  <div style={{ fontSize: 12, color: 'var(--md-sys-color-on-surface-variant)' }}>
                    Плавный падающий снег на фоне приложения
                  </div>
                </div>
                <button className={`m3-switch ${snowEnabled ? 'on' : ''}`} onClick={() => onSnow(!snowEnabled)}>
                  <span className="m3-switch-thumb" />
                </button>
              </div>

              <div className="m3-switch-row">
                <div>
                  <div style={{ fontWeight: 600, fontSize: 14 }}>Цвет из обложки трека</div>
                  <div style={{ fontSize: 12, color: 'var(--md-sys-color-on-surface-variant)' }}>
                    Автоматически подстраивает палитру
                  </div>
                </div>
                <button className={`m3-switch ${dynamicColorEnabled ? 'on' : ''}`} onClick={() => onDynamicColor(!dynamicColorEnabled)}>
                  <span className="m3-switch-thumb" />
                </button>
              </div>

              <div className="m3-switch-row">
                <div>
                  <div style={{ fontWeight: 600, fontSize: 14 }}>Тёмный режим</div>
                  <div style={{ fontSize: 12, color: 'var(--md-sys-color-on-surface-variant)' }}>
                    {themeMode === 'dark' ? 'Включена тёмная тема' : 'Включена светлая тема'}
                  </div>
                </div>
                <button className={`m3-switch ${themeMode === 'dark' ? 'on' : ''}`} onClick={() => onThemeMode(themeMode === 'dark' ? 'light' : 'dark')}>
                  <span className="m3-switch-thumb" />
                </button>
              </div>

              <div className="m3-switch-row">
                <div>
                  <div style={{ fontWeight: 600, fontSize: 14 }}>Волнистый прогресс-бар</div>
                  <div style={{ fontSize: 12, color: 'var(--md-sys-color-on-surface-variant)' }}>
                    Анимация во время воспроизведения
                  </div>
                </div>
                <button className={`m3-switch ${wavyBarEnabled ? 'on' : ''}`} onClick={() => onWavyBar(!wavyBarEnabled)}>
                  <span className="m3-switch-thumb" />
                </button>
              </div>

              <div>
                <span className="m3-field-label">Базовый акцент</span>
                <div className="m3-swatches">
                  {SEED_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      className={`m3-swatch ${seedHex === preset.hex ? 'selected' : ''}`}
                      style={{ backgroundColor: preset.hex }}
                      onClick={() => onSeedHex(preset.hex)}
                      title={preset.name}
                    >
                      {seedHex === preset.hex && <Icon name="check" size={20} />}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* AUDIO */}
        {section === 'audio' && (
          <div className="m3-section">
            <h1 className="settings-title">Аудио</h1>
            <div className="m3-card">
              <div>
                <span className="m3-field-label">Громкость плеера</span>
                <VolumeControl
                  volume={volume}
                  isMuted={isMuted}
                  onChange={onVolumeChange}
                  onToggleMute={onToggleMute}
                  showPercent
                  wide
                />
              </div>

              <div className="m3-switch-row">
                <div>
                  <div style={{ fontWeight: 600, fontSize: 14 }}>Автопереход к следующему треку</div>
                  <div style={{ fontSize: 12, color: 'var(--md-sys-color-on-surface-variant)' }}>
                    Непрерывное воспроизведение очереди
                  </div>
                </div>
                <button className={`m3-switch ${autoplayEnabled ? 'on' : ''}`} onClick={() => onAutoplay(!autoplayEnabled)}>
                  <span className="m3-switch-thumb" />
                </button>
              </div>

              <div className="m3-switch-row">
                <div>
                  <div style={{ fontWeight: 600, fontSize: 14 }}>Мост Spotify → SoundCloud</div>
                  <div style={{ fontSize: 12, color: 'var(--md-sys-color-on-surface-variant)' }}>
                    Играет полные версии треков Spotify через SoundCloud
                  </div>
                </div>
                <button className={`m3-switch ${spotifyBridgeEnabled ? 'on' : ''}`} onClick={() => onSpotifyBridge(!spotifyBridgeEnabled)}>
                  <span className="m3-switch-thumb" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* SHORTCUTS */}
        {section === 'shortcuts' && (
          <div className="m3-section">
            <h1 className="settings-title">Клавиши</h1>
            <div className="m3-card">
              <div className="m3-shortcut-row"><span>Пауза / Воспроизведение</span><kbd className="m3-kbd">Space</kbd></div>
              <div className="m3-shortcut-row"><span>Поиск</span><kbd className="m3-kbd">Ctrl + K</kbd></div>
              <div className="m3-shortcut-row"><span>Громкость ±5%</span><kbd className="m3-kbd">↑ / ↓</kbd></div>
              <div className="m3-shortcut-row"><span>Перемотка ±5 сек</span><kbd className="m3-kbd">← / →</kbd></div>
              <div className="m3-shortcut-row"><span>Выключить звук</span><kbd className="m3-kbd">M</kbd></div>
            </div>
          </div>
        )}

        {/* DATA */}
        {section === 'data' && (
          <div className="m3-section">
            <h1 className="settings-title">Данные</h1>
            <div className="m3-card">
              <p style={{ margin: 0, fontSize: 13.5, color: 'var(--md-sys-color-on-surface-variant)' }}>
                Вы можете выгрузить все любимые треки и историю в файл JSON или очистить историю прослушиваний.
              </p>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <button className="m3-btn-tonal" onClick={onExportLibrary}>
                  <Icon name="download" size={18} />
                  Экспорт JSON
                </button>
                <button className="m3-btn-outlined" onClick={onClearHistory}>
                  Очистить историю
                </button>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
