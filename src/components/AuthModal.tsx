import React, { useState } from 'react';
import { loginAccount, registerAccount, type AuthUser, type SyncedUserData } from '../services/auth';
import { Icon } from './Icon';

interface AuthModalProps {
  initialMode?: 'login' | 'register';
  mandatory?: boolean;
  onClose?: () => void;
  onSuccess: (user: AuthUser, data: SyncedUserData, isRegister: boolean) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  initialMode = 'login',
  mandatory = false,
  onClose,
  onSuccess,
}) => {
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (mode === 'register' && password !== confirmPassword) {
      setError('Пароли не совпадают');
      return;
    }

    setLoading(true);
    try {
      if (mode === 'register') {
        const res = await registerAccount(email, password, confirmPassword, rememberMe);
        onSuccess(res.user, res.data, true);
      } else {
        const res = await loginAccount(email, password, rememberMe);
        onSuccess(res.user, res.data, false);
      }
      onClose?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка авторизации');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className={`m3-modal-backdrop ${mandatory ? 'fullscreen-gate' : ''}`}
      onClick={() => !mandatory && onClose?.()}
    >
      {mandatory && (
        <div className="gate-bg-orbs" aria-hidden="true">
          <span className="gate-orb orb-1" />
          <span className="gate-orb orb-2" />
          <span className="gate-orb orb-3" />
        </div>
      )}

      <div
        className={`m3-modal ${mandatory ? 'gate-card' : ''}`}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="Аккаунт Flamed"
      >
        <div className="m3-modal-head">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div className="m3-brand-logo flamed-img-logo auth-logo-pulse" style={{ width: 46, height: 46, borderRadius: 15 }}>
              <img src="/flamed-logo.png" alt="Flamed" />
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: 22, letterSpacing: '-0.02em' }}>
                {mode === 'login' ? 'Вход в Flamed' : 'Регистрация'}
              </h2>
              {mandatory && (
                <p style={{ margin: '2px 0 0', fontSize: 12.5, color: 'var(--md-sys-color-on-surface-variant)' }}>
                  Войди или создай аккаунт, чтобы слушать музыку
                </p>
              )}
            </div>
          </div>
          {!mandatory && onClose && (
            <button className="m3-icon-btn small" onClick={onClose} aria-label="Закрыть">
              <Icon name="close" size={22} />
            </button>
          )}
        </div>

        <div className="m3-segmented">
          <button
            type="button"
            className={mode === 'login' ? 'active' : ''}
            onClick={() => {
              setMode('login');
              setError(null);
            }}
          >
            Вход
          </button>
          <button
            type="button"
            className={mode === 'register' ? 'active' : ''}
            onClick={() => {
              setMode('register');
              setError(null);
            }}
          >
            Регистрация
          </button>
        </div>

        <form onSubmit={handleSubmit} className="m3-auth-form">
          <div>
            <label className="m3-field-label" htmlFor="auth-email">
              Почта
            </label>
            <input
              id="auth-email"
              type="email"
              className="m3-input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              autoFocus
              required
            />
          </div>

          <div>
            <label className="m3-field-label" htmlFor="auth-password">
              Пароль
            </label>
            <input
              id="auth-password"
              type="password"
              className="m3-input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === 'register' ? 'Минимум 6 символов' : 'Твой пароль'}
              required
              minLength={6}
            />
          </div>

          {mode === 'register' && (
            <div className="m3-field-anim">
              <label className="m3-field-label" htmlFor="auth-password-confirm">
                Повтори пароль
              </label>
              <input
                id="auth-password-confirm"
                type="password"
                className="m3-input"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Введи пароль ещё раз"
                required
                minLength={6}
              />
            </div>
          )}

          <label className="m3-remember-row">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
            />
            <span className="m3-remember-box">
              {rememberMe && <Icon name="check" size={14} />}
            </span>
            <span>Запомнить меня</span>
          </label>

          {error && <div className="m3-error-banner">{error}</div>}

          <button type="submit" className="m3-btn-filled" style={{ width: '100%', height: 48 }} disabled={loading}>
            {loading ? (
              <Icon name="progress_activity" className="m3-spin" size={20} />
            ) : (
              <Icon name={mode === 'login' ? 'login' : 'person_add'} size={20} />
            )}
            {mode === 'login' ? 'Войти' : 'Создать аккаунт'}
          </button>
        </form>
      </div>
    </div>
  );
};
