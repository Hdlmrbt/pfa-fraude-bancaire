import { useEffect, useRef, useState } from 'react';
import { NAV_META, allowedRoutes, intFmt } from '../constants';
import { BrandRail, Icon } from './UiPrimitives';

export function Sidebar({
  user,
  route,
  stats,
  txType,
  theme,
  onToggleTheme,
  pinned,
  onTogglePin,
  mobileOpen,
  onOpenCommandPalette,
  onJumpChannel
}) {
  const [hovered, setHovered] = useState(false);
  const leaveTimerRef = useRef(null);

  useEffect(() => () => clearTimeout(leaveTimerRef.current), []);

  const handlePointerEnter = () => {
    clearTimeout(leaveTimerRef.current);
    setHovered(true);
  };

  const handlePointerLeave = () => {
    clearTimeout(leaveTimerRef.current);
    if (pinned) return;
    leaveTimerRef.current = setTimeout(() => {
      setHovered(false);
    }, 520);
  };

  const routes = allowedRoutes(user.role);
  const mainNav = routes.filter(r => !['imports', 'users', 'settings', 'reports'].includes(r));
  const extraNav = routes.filter(r => ['reports', 'imports', 'users', 'settings'].includes(r));
  const pendingCount = (stats?.by_status || []).find(s => s.status === 'NOUVELLE')?.count || 0;
  const channels = stats?.by_type || [];

  const cls = [
    'sidebar',
    hovered || pinned ? 'is-expanded' : '',
    pinned ? 'is-pinned' : '',
    mobileOpen ? 'open' : ''
  ].filter(Boolean).join(' ');

  return (
    <aside
      className={cls}
      id="sidebar"
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
    >
      <div className="sidebar-head">
        <BrandRail />
        <div className="sidebar-head-actions rail-text">
          <button
            type="button"
            className={`icon-btn ${pinned ? 'pinned-active' : ''}`}
            id="pin-sidebar"
            onClick={onTogglePin}
            title={pinned ? 'Détacher le menu (mode rail intelligent)' : 'Épingler le menu ouvert'}
          >
            <Icon name="pin" />
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={onToggleTheme}
            aria-label="Basculer le thème"
            title="Basculer jour / nuit"
          >
            <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
          </button>
        </div>
      </div>

      <button
        type="button"
        className="sidebar-search"
        onClick={onOpenCommandPalette}
        title="Recherche rapide (Ctrl K)"
      >
        <Icon name="search" />
        <span className="rail-text">Recherche rapide</span>
        <kbd className="keycap rail-text">Ctrl K</kbd>
      </button>

      <div className="nav-label">Navigation</div>
      <nav>
        {mainNav.map(id => (
          <a
            key={id}
            className={`nav-item ${id === route ? 'active' : ''}`}
            href={`#${id}`}
            title={NAV_META[id][0]}
            aria-current={id === route ? 'page' : undefined}
          >
            <Icon name={NAV_META[id][1]} />
            {id === 'alerts' && pendingCount ? <span className="rail-alert-pip" /> : null}
            <span className="rail-text">{NAV_META[id][0]}</span>
            {id === 'alerts' && pendingCount ? (
              <span className="nav-count rail-text">{intFmt.format(pendingCount)}</span>
            ) : null}
          </a>
        ))}
      </nav>

      {extraNav.length ? (
        <>
          <div className="nav-label">{user.role === 'admin' ? 'Administration' : 'Pilotage'}</div>
          <nav>
            {extraNav.map(id => (
              <a
                key={id}
                className={`nav-item ${id === route ? 'active' : ''}`}
                href={`#${id}`}
                title={NAV_META[id][0]}
                aria-current={id === route ? 'page' : undefined}
              >
                <Icon name={NAV_META[id][1]} />
                <span className="rail-text">{NAV_META[id][0]}</span>
              </a>
            ))}
          </nav>
        </>
      ) : null}

      {channels.length && user.role !== 'admin' ? (
        <>
          <div className="nav-label">Canaux PaySim</div>
          <div className="channel-list">
            {channels.map(c => (
              <button
                key={c.type}
                type="button"
                className={`channel-row ${route === 'transactions' && txType === c.type ? 'active' : ''}`}
                onClick={() => onJumpChannel(c.type)}
                title={`${c.type} (${intFmt.format(c.count)})`}
              >
                <span className={`dot ${c.type}`} />
                <span className="rail-text">{c.type}</span>
                <span className="nav-count rail-text">{intFmt.format(c.count)}</span>
              </button>
            ))}
          </div>
        </>
      ) : null}

      <div className="sidebar-foot">
        <div className="agency-meta" title={`Agence ${user.agency} · SQLite actif`}>
          <span className="dot live" />
          <span className="rail-text">Agence {user.agency} · SQLite</span>
        </div>
      </div>
    </aside>
  );
}
