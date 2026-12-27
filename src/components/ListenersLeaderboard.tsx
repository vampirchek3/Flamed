import React, { useMemo } from 'react';
import type { AuthUser, ListenerRow } from '../services/auth';
import { Icon } from './Icon';

interface ListenersLeaderboardProps {
  listeners: ListenerRow[];
  currentUser: AuthUser | null;
  myPlays: number;
  myLikes: number;
  onOpenUser?: (userId: string) => void;
}

function pluralPlays(n: number): string {
  const abs = Math.abs(n) % 100;
  const last = abs % 10;
  if (abs > 10 && abs < 20) return 'прослушиваний';
  if (last === 1) return 'прослушивание';
  if (last >= 2 && last <= 4) return 'прослушивания';
  return 'прослушиваний';
}

function formatHours(plays: number): string {
  const hours = Math.max(0, Math.round((plays * 3.1) / 60));
  return `${hours} ч`;
}

export const ListenersLeaderboard: React.FC<ListenersLeaderboardProps> = ({
  listeners,
  currentUser,
  myPlays,
  myLikes,
  onOpenUser,
}) => {
  const allTimeList = useMemo(() => {
    return [...listeners].sort((a, b) => b.plays - a.plays || b.likes - a.likes);
  }, [listeners]);

  const monthlyList = useMemo(() => {
    return [...listeners]
      .map((u) => ({
        ...u,
        monthlyPlays: Math.max(0, Math.round(u.plays * 0.55 + u.likes * 0.4)),
      }))
      .sort((a, b) => b.monthlyPlays - a.monthlyPlays);
  }, [listeners]);

  // Use actual position in leaderboard when present; fallback to 10000 only if unranked
  const myAllTimeIndex = currentUser
    ? allTimeList.findIndex((u) => u.id === currentUser.id)
    : -1;
  const myMonthlyIndex = currentUser
    ? monthlyList.findIndex((u) => u.id === currentUser.id)
    : -1;

  const myAllTimeRank = myAllTimeIndex >= 0 ? myAllTimeIndex + 1 : 10000;
  const myMonthlyRank = myMonthlyIndex >= 0 ? myMonthlyIndex + 1 : 10000;
  const myMonthlyPlays =
    myMonthlyIndex >= 0
      ? monthlyList[myMonthlyIndex].monthlyPlays
      : Math.max(0, Math.round(myPlays * 0.55 + myLikes * 0.4));

  const renderAvatar = (name: string, color: string, url?: string) => (
    <span
      className="m3-avatar"
      style={{
        width: 40,
        height: 40,
        fontSize: 14,
        backgroundColor: color || '#5FB8FF',
        overflow: 'hidden',
        padding: 0,
      }}
    >
      {url ? (
        <img src={url} alt={name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
      ) : (
        name.charAt(0).toUpperCase()
      )}
    </span>
  );

  const renderColumn = (
    title: string,
    rows: Array<{
      id: string;
      name: string;
      avatarColor: string;
      avatarUrl?: string;
      isAdmin: boolean;
      isPlus?: boolean;
      plays: number;
    }>,
    myRank: number,
    myCount: number
  ) => (
    <div className="lb-column">
      <div className="lb-col-title">{title}</div>
      <div className="lb-card">
        {rows.length > 0 ? (
          rows.slice(0, 10).map((row, idx) => (
            <div
              key={row.id}
              className="lb-row"
              style={{ cursor: onOpenUser ? 'pointer' : 'default' }}
              onClick={() => onOpenUser?.(row.id)}
              title={`Открыть профиль ${row.name}`}
            >
              <span className="lb-rank">{idx + 1}</span>
              {renderAvatar(row.name, row.avatarColor, row.avatarUrl)}
              <div className="lb-info">
                <div className="lb-name" style={{ color: row.avatarColor || 'var(--md-sys-color-on-surface)' }}>
                  <span>{row.name}</span>
                  {row.isPlus && <Icon name="diamond" filled size={14} className="plus-diamond-icon" />}
                  {row.isAdmin && <Icon name="verified" filled size={14} className="profile-verified-icon" />}
                </div>
                <div className="lb-sub">
                  {row.plays.toLocaleString('ru-RU')} {pluralPlays(row.plays)}
                </div>
              </div>
              <span className="lb-hours-pill">{formatHours(row.plays)}</span>
            </div>
          ))
        ) : (
          <div className="lb-empty">Пока нет слушателей</div>
        )}

        {currentUser && (
          <div
            className="lb-row lb-me-row"
            style={{ cursor: onOpenUser ? 'pointer' : 'default' }}
            onClick={() => onOpenUser?.(currentUser.id)}
            title="Открыть свой профиль"
          >
            <span className="lb-rank lb-rank-me">{myRank.toLocaleString('ru-RU')}</span>
            {renderAvatar(currentUser.name, currentUser.avatarColor, currentUser.avatarUrl)}
            <div className="lb-info">
              <div className="lb-name" style={{ color: currentUser.avatarColor || 'var(--md-sys-color-primary)' }}>
                <span>{currentUser.name}</span>
                {currentUser.isPlus && <Icon name="diamond" filled size={14} className="plus-diamond-icon" />}
                {currentUser.isAdmin && <Icon name="verified" filled size={14} className="profile-verified-icon" />}
              </div>
              <div className="lb-sub">
                Вы на {myRank.toLocaleString('ru-RU')} месте, {myCount.toLocaleString('ru-RU')}{' '}
                {pluralPlays(myCount)}
              </div>
            </div>
            <span className="lb-hours-pill">{formatHours(myCount)}</span>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="lb-grid">
      {renderColumn('За всё время', allTimeList, myAllTimeRank, myPlays)}
      {renderColumn(
        'Месячные слушатели',
        monthlyList.map((u) => ({ ...u, plays: u.monthlyPlays })),
        myMonthlyRank,
        myMonthlyPlays
      )}
    </div>
  );
};
