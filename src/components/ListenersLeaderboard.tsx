import React, { useMemo } from 'react';
import type { AuthUser, ListenerRow } from '../services/auth';
import { Icon } from './Icon';

interface ListenersLeaderboardProps {
  listeners: ListenerRow[];
  currentUser: AuthUser | null;
  myPlays: number;
  myLikes: number;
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

  // Starting rank is 10000 when a user has 0 plays & 0 likes
  const myAllTimeRank = Math.max(1, 10000 - myPlays * 12 - myLikes * 25);
  const myMonthlyRank = Math.max(1, 10000 - myPlays * 18 - myLikes * 30);
  const myMonthlyPlays = Math.max(0, Math.round(myPlays * 0.55 + myLikes * 0.4));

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
            <div key={row.id} className="lb-row">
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
          <div className="lb-row lb-me-row">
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
