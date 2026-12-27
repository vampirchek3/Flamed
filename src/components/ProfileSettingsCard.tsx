import React, { useEffect, useRef, useState } from 'react';
import { logoutAccount, updateUserProfile, type AuthUser } from '../services/auth';
import {
  NICK_EFFECTS,
  NICK_FONTS,
  PROFILE_COLORS,
  PROFILE_LAYOUTS,
} from '../utils/profileStyles';
import { Icon } from './Icon';

interface ProfileSettingsCardProps {
  user: AuthUser;
  onUpdated: (user: AuthUser) => void;
  onLogout: () => void;
  onToast: (msg: string) => void;
}

function compressImageFile(file: File, maxSize: number, quality = 0.82): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Не удалось прочитать файл'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Неподдерживаемый формат изображения'));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxSize || height > maxSize) {
          const scale = Math.min(maxSize / width, maxSize / height);
          width = Math.max(1, Math.round(width * scale));
          height = Math.max(1, Math.round(height * scale));
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export const ProfileSettingsCard: React.FC<ProfileSettingsCardProps> = ({
  user,
  onUpdated,
  onLogout,
  onToast,
}) => {
  const [name, setName] = useState(user.name || '');
  const [username, setUsername] = useState(user.username || user.email.split('@')[0]);
  const [status, setStatus] = useState(user.status || '');
  const [bio, setBio] = useState(user.bio || '');
  const [telegram, setTelegram] = useState(user.telegram || '');
  const [discord, setDiscord] = useState(user.discord || '');
  const [avatarColor, setAvatarColor] = useState(user.avatarColor || '#5FB8FF');
  const [avatarUrl, setAvatarUrl] = useState(user.avatarUrl || '');
  const [bannerUrl, setBannerUrl] = useState(user.bannerUrl || '');
  const [profileLayout, setProfileLayout] = useState(user.profileLayout || 'avatar');
  const [nickFont, setNickFont] = useState(user.nickFont || 'default');
  const [nickEffect, setNickEffect] = useState(user.nickEffect || 'none');
  const [saving, setSaving] = useState(false);

  const avatarInputRef = useRef<HTMLInputElement | null>(null);
  const bannerInputRef = useRef<HTMLInputElement | null>(null);
  const colorPickerRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setName(user.name || '');
    setUsername(user.username || user.email.split('@')[0]);
    setStatus(user.status || '');
    setBio(user.bio || '');
    setTelegram(user.telegram || '');
    setDiscord(user.discord || '');
    setAvatarColor(user.avatarColor || '#5FB8FF');
    setAvatarUrl(user.avatarUrl || '');
    setBannerUrl(user.bannerUrl || '');
    setProfileLayout(user.profileLayout || 'avatar');
    setNickFont(user.nickFont || 'default');
    setNickEffect(user.nickEffect || 'none');
  }, [user]);

  const handleImageFile = async (
    file: File | undefined,
    maxSize: number,
    kind: 'avatar' | 'banner'
  ) => {
    if (!file || !file.type.startsWith('image/')) return;
    try {
      const dataUrl = await compressImageFile(file, maxSize, 0.84);
      if (kind === 'avatar') setAvatarUrl(dataUrl);
      else setBannerUrl(dataUrl);

      setSaving(true);
      const res = await updateUserProfile(
        kind === 'avatar' ? { avatarUrl: dataUrl } : { bannerUrl: dataUrl }
      );
      onUpdated(res.user);
      onToast(kind === 'avatar' ? 'Аватар сохранён!' : 'Баннер сохранён!');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Ошибка загрузки изображения');
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await updateUserProfile({
        name,
        username,
        status,
        bio,
        telegram,
        discord,
        avatarColor,
        avatarUrl,
        bannerUrl,
        profileLayout,
        nickFont,
        nickEffect,
      });
      onUpdated(res.user);
      onToast('Профиль сохранён!');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Ошибка сохранения профиля');
    } finally {
      setSaving(false);
    }
  };

  const displayNick = name.trim() || user.name || 'vampir';
  const initial = displayNick.charAt(0).toUpperCase();
  const activeFontFamily =
    NICK_FONTS.find((f) => f.id === nickFont)?.family || "'Onest', sans-serif";

  return (
    <form className="m3-card profile-editor-card" onSubmit={handleSave} style={{ gridColumn: '1 / -1' }}>
      <input
        ref={avatarInputRef}
        type="file"
        accept="image/*"
        style={{ display: 'none' }}
        onChange={(e) => {
          handleImageFile(e.target.files?.[0], 320, 'avatar');
          e.target.value = '';
        }}
      />
      <input
        ref={bannerInputRef}
        type="file"
        accept="image/*"
        style={{ display: 'none' }}
        onChange={(e) => {
          handleImageFile(e.target.files?.[0], 960, 'banner');
          e.target.value = '';
        }}
      />
      <input
        ref={colorPickerRef}
        type="color"
        value={avatarColor}
        style={{ display: 'none' }}
        onChange={(e) => setAvatarColor(e.target.value)}
      />

      {/* Live Preview Banner + Avatar */}
      <div
        className="profile-banner-preview"
        style={
          bannerUrl
            ? { backgroundImage: `url(${bannerUrl})` }
            : {
                background: `linear-gradient(130deg, ${avatarColor}55 0%, var(--md-sys-color-surface-container-highest) 100%)`,
              }
        }
      >
        <div className="profile-banner-actions">
          <button
            type="button"
            className="m3-btn-tonal"
            style={{ height: 34, padding: '0 12px', fontSize: 12.5 }}
            onClick={() => bannerInputRef.current?.click()}
          >
            <Icon name="image" size={16} />
            Баннер
          </button>
          {bannerUrl && (
            <button
              type="button"
              className="m3-icon-btn small"
              style={{ background: 'rgba(0,0,0,0.55)', color: '#fff' }}
              onClick={async () => {
                setBannerUrl('');
                const res = await updateUserProfile({ bannerUrl: '' });
                onUpdated(res.user);
                onToast('Баннер удалён');
              }}
              title="Удалить баннер"
            >
              <Icon name="close" size={16} />
            </button>
          )}
        </div>
      </div>

      <div className="profile-preview-row">
        <div
          className="profile-avatar-wrap"
          onClick={() => avatarInputRef.current?.click()}
          title="Сменить аватар"
        >
          {avatarUrl ? (
            <img src={avatarUrl} alt={displayNick} className="profile-avatar-img" />
          ) : (
            <span
              className="m3-avatar large"
              style={{ backgroundColor: avatarColor, width: 80, height: 80, fontSize: 30 }}
            >
              {initial}
            </span>
          )}
          <span className="profile-avatar-edit">
            <Icon name="photo_camera" size={16} />
          </span>
        </div>

        <div style={{ flex: 1, minWidth: 180 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <h3
              className={`nick-styled nick-effect-${nickEffect}`}
              style={{
                margin: 0,
                fontSize: 26,
                fontFamily: activeFontFamily,
                color: avatarColor,
                ['--nick-color' as string]: avatarColor,
              }}
            >
              {displayNick}
            </h3>
            {user.isAdmin && <span className="m3-badge ok">Admin</span>}
          </div>
          <div style={{ fontSize: 13.5, color: 'var(--md-sys-color-on-surface-variant)' }}>
            @{username || user.email.split('@')[0]}
            {status ? ` · ${status}` : ''}
          </div>
        </div>

        <button
          type="button"
          className="m3-btn-outlined"
          onClick={async () => {
            await logoutAccount();
            onLogout();
          }}
        >
          <Icon name="logout" size={18} />
          Выйти
        </button>
      </div>

      {/* PROFILE COLOR */}
      <div>
        <span className="m3-field-label">Цвет профиля</span>
        <div className="m3-swatches">
          {PROFILE_COLORS.map((hex) => (
            <button
              key={hex}
              type="button"
              className={`m3-swatch ${avatarColor.toLowerCase() === hex.toLowerCase() ? 'selected' : ''}`}
              style={{ width: 34, height: 34, backgroundColor: hex }}
              onClick={() => setAvatarColor(hex)}
              title={hex}
            >
              {avatarColor.toLowerCase() === hex.toLowerCase() && <Icon name="check" size={16} />}
            </button>
          ))}
          <button
            type="button"
            className="m3-swatch"
            style={{
              width: 34,
              height: 34,
              background: 'var(--md-sys-color-surface-container-highest)',
              color: 'var(--md-sys-color-on-surface)',
              border: '1px solid var(--md-sys-color-outline-variant)',
            }}
            onClick={() => colorPickerRef.current?.click()}
            title="Свой цвет"
          >
            <Icon name="palette" size={16} />
          </button>
        </div>
      </div>

      {/* NAME, USERNAME, STATUS, BIO */}
      <div className="profile-form-grid">
        <div>
          <label className="m3-field-label" htmlFor="prof-name">
            Никнейм
          </label>
          <input
            id="prof-name"
            type="text"
            className="m3-input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            minLength={2}
            required
          />
        </div>
        <div>
          <label className="m3-field-label" htmlFor="prof-handle">
            Имя пользователя (@)
          </label>
          <input
            id="prof-handle"
            type="text"
            className="m3-input"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="vampir"
          />
        </div>
        <div style={{ gridColumn: '1 / -1' }}>
          <label className="m3-field-label" htmlFor="prof-status">
            Статус
          </label>
          <input
            id="prof-status"
            type="text"
            className="m3-input"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            placeholder="Что у вас нового?"
          />
        </div>
        <div style={{ gridColumn: '1 / -1' }}>
          <label className="m3-field-label" htmlFor="prof-bio">
            О себе
          </label>
          <textarea
            id="prof-bio"
            className="m3-input"
            style={{ height: 78, paddingTop: 12, paddingBottom: 12, resize: 'vertical' }}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="Расскажите о себе"
          />
        </div>
        <div>
          <label className="m3-field-label" htmlFor="prof-tg">
            Telegram
          </label>
          <input
            id="prof-tg"
            type="text"
            className="m3-input"
            value={telegram}
            onChange={(e) => setTelegram(e.target.value)}
            placeholder="username"
          />
        </div>
        <div>
          <label className="m3-field-label" htmlFor="prof-dc">
            Discord
          </label>
          <input
            id="prof-dc"
            type="text"
            className="m3-input"
            value={discord}
            onChange={(e) => setDiscord(e.target.value)}
            placeholder="username"
          />
        </div>
      </div>

      {/* PROFILE LAYOUT */}
      <div>
        <span className="m3-field-label">Вид профиля</span>
        <div className="style-options-grid four">
          {PROFILE_LAYOUTS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              className={`style-option-card ${profileLayout === opt.id ? 'active' : ''}`}
              onClick={() => setProfileLayout(opt.id)}
            >
              <span
                className={`layout-mini layout-mini-${opt.id}`}
                style={{ ['--nick-color' as string]: avatarColor }}
              >
                <span className="lm-dot" />
                <span className="lm-text" style={{ color: avatarColor }}>
                  {displayNick.slice(0, 6)}
                </span>
              </span>
              <span className="style-option-label">{opt.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* NICKNAME FONT */}
      <div>
        <span className="m3-field-label">Шрифт ника</span>
        <div className="style-options-grid">
          {NICK_FONTS.map((f) => (
            <button
              key={f.id}
              type="button"
              className={`style-option-card ${nickFont === f.id ? 'active' : ''}`}
              onClick={() => setNickFont(f.id)}
            >
              <span
                className="style-option-preview"
                style={{
                  fontFamily: f.family,
                  color: avatarColor,
                  fontSize: f.id === 'pixel' ? 13 : f.id === 'amatic' ? 24 : 18,
                }}
              >
                {displayNick.slice(0, 10)}
              </span>
              <span className="style-option-label">{f.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* NICKNAME EFFECT */}
      <div>
        <span className="m3-field-label">Эффект ника</span>
        <div className="style-options-grid">
          {NICK_EFFECTS.map((eff) => (
            <button
              key={eff.id}
              type="button"
              className={`style-option-card ${nickEffect === eff.id ? 'active' : ''}`}
              onClick={() => setNickEffect(eff.id)}
            >
              <span
                className={`style-option-preview nick-styled nick-effect-${eff.id}`}
                style={{
                  fontFamily: activeFontFamily,
                  color: avatarColor,
                  ['--nick-color' as string]: avatarColor,
                  fontSize: nickFont === 'pixel' ? 12 : 18,
                }}
              >
                {displayNick.slice(0, 10)}
              </span>
              <span className="style-option-label">{eff.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* SUBMIT */}
      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <button type="submit" className="m3-btn-filled" disabled={saving}>
          <Icon
            name={saving ? 'progress_activity' : 'save'}
            className={saving ? 'm3-spin' : ''}
            size={18}
          />
          Сохранить профиль
        </button>
      </div>
    </form>
  );
};
