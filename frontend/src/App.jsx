import { useCallback, useEffect, useRef, useState } from 'react';
import { api, setMemoryToken, setUnauthorizedHandler } from './api';
import { AiModelsPage } from './components/AiModelsPage';
import { AssistantView } from './components/AssistantView';
import { LoginView } from './components/LoginView';
import { CaseModal, CommandPalette } from './components/Modals';
import { NetworkGraphView } from './components/NetworkGraphView';
import { Sidebar } from './components/Sidebar';
import { TraceBot } from './components/TraceBot';
import { Icon } from './components/UiPrimitives';
import {
  AlertsView,
  DashboardView,
  ImportsView,
  NotificationsView,
  ReportsView,
  SettingsView,
  TemporalView,
  TransactionsView,
  UsersView
} from './components/WorkspaceViews';
import { NAV_META, PIN_KEY, ROLE_NAMES, THEME_KEY, allowedRoutes } from './constants';

export default function App() {
  const [theme, setTheme] = useState(() => localStorage.getItem(THEME_KEY) || 'light');
  const [sidebarPinned, setSidebarPinned] = useState(() => localStorage.getItem(PIN_KEY) === '1');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [booting, setBooting] = useState(true);
  const [user, setUser] = useState(null);
  const [stats, setStats] = useState(null);
  const [hashRoute, setHashRoute] = useState(() => window.location.hash.slice(1) || 'dashboard');

  // Shared navigation / filter state
  const [txQuery, setTxQuery] = useState('');
  const [txRisk, setTxRisk] = useState('');
  const [txType, setTxType] = useState('');
  const [txPage, setTxPage] = useState(1);
  const [selectedAccount, setSelectedAccount] = useState('');
  const [pendingAssistantPrompt, setPendingAssistantPrompt] = useState('');

  // Modals, drawers & toast
  const [activeCaseId, setActiveCaseId] = useState(null);
  const [caseRefreshKey, setCaseRefreshKey] = useState(0);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [roboOpen, setRoboOpen] = useState(false);
  const [externalLoginEmail, setExternalLoginEmail] = useState('');
  const [toast, setToast] = useState('');
  const toastTimerRef = useRef(null);

  const showMessage = useCallback(val => {
    setToast(val);
    clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(''), 6500);
  }, []);

  const signOutLocal = useCallback(() => {
    setMemoryToken(null);
    setUser(null);
    setStats(null);
    setTxQuery('');
    setTxRisk('');
    setTxType('');
    setTxPage(1);
    setSelectedAccount('');
    setActiveCaseId(null);
    setCmdOpen(false);
    setRoboOpen(false);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(signOutLocal);
    return () => clearTimeout(toastTimerRef.current);
  }, [signOutLocal]);

  // Theme sync
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem(THEME_KEY, theme);
  }, [theme]);

  // Pin sync
  useEffect(() => {
    localStorage.setItem(PIN_KEY, sidebarPinned ? '1' : '0');
    document.body.classList.toggle('sidebar-pinned', sidebarPinned);
  }, [sidebarPinned]);

  // Global card spotlight (--mx, --my) + Ctrl+K shortcut + hash listener
  useEffect(() => {
    const onPointerMove = e => {
      const card = e.target.closest?.('.kpi-card, .panel');
      if (card) {
        const r = card.getBoundingClientRect();
        card.style.setProperty('--mx', `${(e.clientX - r.left).toFixed(0)}px`);
        card.style.setProperty('--my', `${(e.clientY - r.top).toFixed(0)}px`);
      }
    };
    const onKeyDown = e => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen(true);
      }
    };
    const onHashChange = () => {
      setHashRoute(window.location.hash.slice(1) || 'dashboard');
      setMobileMenuOpen(false);
      setActiveCaseId(null);
      setCmdOpen(false);
      window.scrollTo(0, 0);
    };

    document.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('keydown', onKeyDown);
    window.addEventListener('hashchange', onHashChange);
    return () => {
      document.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('hashchange', onHashChange);
    };
  }, []);

  // Restore HttpOnly cookie session on page load
  useEffect(() => {
    api('auth/me', { anonymous: true })
      .then(me => setUser(me))
      .catch(() => {})
      .finally(() => setBooting(false));
  }, []);

  const refreshStats = useCallback(async () => {
    if (!user) return null;
    try {
      const data = await api('dashboard');
      setStats(data);
      return data;
    } catch (err) {
      showMessage(err.message);
      return null;
    }
  }, [user, showMessage]);

  useEffect(() => {
    if (user) {
      refreshStats();
    }
  }, [user, hashRoute, refreshStats]);

  const navigate = useCallback(target => {
    if (window.location.hash === `#${target}`) {
      setHashRoute(target);
    } else {
      window.location.hash = target;
    }
  }, []);

  const jumpGraph = useCallback(account => {
    setSelectedAccount(account);
    setActiveCaseId(null);
    navigate('graph');
  }, [navigate]);

  const jumpChannel = useCallback(ch => {
    setTxType(ch);
    setTxPage(1);
    navigate('transactions');
  }, [navigate]);

  const jumpRisk = useCallback(risk => {
    setTxRisk(risk);
    setTxPage(1);
    navigate('transactions');
  }, [navigate]);

  const jumpAccountTx = useCallback(acc => {
    setTxQuery(acc);
    setTxType('');
    setTxRisk('');
    setTxPage(1);
    navigate('transactions');
  }, [navigate]);

  const openTxFromChat = useCallback(async txRef => {
    try {
      const alerts = await api('alerts?page=1');
      const found = (alerts || []).find(a => String(a.transaction_id).toLowerCase() === String(txRef).toLowerCase());
      if (found) {
        setActiveCaseId(found.id);
        return;
      }
    } catch {}
    setTxQuery(txRef);
    setTxType('');
    setTxRisk('');
    setTxPage(1);
    navigate('transactions');
  }, [navigate]);

  const chatHandlers = {
    onJumpGraph: jumpGraph,
    onJumpAccountTx: jumpAccountTx,
    onOpenTx: openTxFromChat,
    onJumpChannel: jumpChannel,
    onJumpNav: navigate
  };

  const handleLogout = async () => {
    try {
      await api('auth/logout', { method: 'POST', anonymous: true });
    } catch {}
    signOutLocal();
  };

  const toggleTheme = () => setTheme(t => (t === 'dark' ? 'light' : 'dark'));

  const routes = user ? allowedRoutes(user.role) : [];
  const activeRoute = user && routes.includes(hashRoute) ? hashRoute : 'dashboard';

  return (
    <>
      <div id="app" aria-busy={booting ? 'true' : undefined}>
        {booting ? (
          <main className="login">
            <p className="subtitle">Connexion à ScamTrace…</p>
          </main>
        ) : !user ? (
          <LoginView
            theme={theme}
            onToggleTheme={toggleTheme}
            onLoginSuccess={me => setUser(me)}
            externalEmail={externalLoginEmail}
          />
        ) : (
          <>
            <Sidebar
              user={user}
              route={activeRoute}
              stats={stats}
              txType={txType}
              theme={theme}
              onToggleTheme={toggleTheme}
              pinned={sidebarPinned}
              onTogglePin={() => setSidebarPinned(p => !p)}
              mobileOpen={mobileMenuOpen}
              onOpenCommandPalette={() => setCmdOpen(true)}
              onJumpChannel={jumpChannel}
            />

            <div className="workspace">
              <header className="topbar">
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <button
                    type="button"
                    className="icon-btn mobile-menu"
                    aria-label="Menu"
                    onClick={() => setMobileMenuOpen(o => !o)}
                  >
                    <Icon name="menu" />
                  </button>
                  <div className="breadcrumb">
                    <Icon name={NAV_META[activeRoute][1]} />
                    <span>Supervision</span>
                    <span>/</span>
                    <strong>{NAV_META[activeRoute][0]}</strong>
                  </div>
                </div>

                <div className="top-actions">
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={toggleTheme}
                    aria-label="Thème"
                    title="Basculer jour / nuit"
                  >
                    <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
                  </button>
                  <div className="user-meta">
                    <span>{user.name}</span>
                    <span className="mono">{ROLE_NAMES[user.role]}</span>
                  </div>
                  <button type="button" className="button sm" onClick={handleLogout}>
                    <Icon name="logout" />Déconnexion
                  </button>
                </div>
              </header>

              <main id="content" aria-live="polite">
                {activeRoute === 'dashboard' && (
                  <DashboardView
                    user={user}
                    stats={stats}
                    onRefreshStats={refreshStats}
                    onOpenCase={setActiveCaseId}
                    onJumpChannel={jumpChannel}
                    onJumpRisk={jumpRisk}
                    onMessage={showMessage}
                  />
                )}
                {activeRoute === 'models' && (
                  <AiModelsPage onMessage={showMessage} />
                )}
                {activeRoute === 'alerts' && (
                  <AlertsView
                    user={user}
                    stats={stats}
                    onRefreshStats={refreshStats}
                    onOpenCase={setActiveCaseId}
                    onMessage={showMessage}
                    refreshKey={caseRefreshKey}
                  />
                )}
                {activeRoute === 'transactions' && (
                  <TransactionsView
                    txQuery={txQuery}
                    setTxQuery={setTxQuery}
                    txRisk={txRisk}
                    setTxRisk={setTxRisk}
                    txType={txType}
                    setTxType={setTxType}
                    page={txPage}
                    setPage={setTxPage}
                    onOpenGraph={jumpGraph}
                    onMessage={showMessage}
                  />
                )}
                {activeRoute === 'graph' && (
                  <NetworkGraphView
                    user={user}
                    selectedAccount={selectedAccount}
                    onSelectAccount={setSelectedAccount}
                    onAskAccount={acc => {
                      setPendingAssistantPrompt(`Analyse le profil de risque du compte ${acc}`);
                      navigate('assistant');
                    }}
                  />
                )}
                {activeRoute === 'temporal' && (
                  <TemporalView stats={stats} onOpenGraph={jumpGraph} />
                )}
                {activeRoute === 'assistant' && (
                  <AssistantView
                    user={user}
                    stats={stats}
                    pendingPrompt={pendingAssistantPrompt}
                    onConsumePendingPrompt={() => setPendingAssistantPrompt('')}
                    chatHandlers={chatHandlers}
                  />
                )}
                {activeRoute === 'notifications' && (
                  <NotificationsView onMessage={showMessage} />
                )}
                {activeRoute === 'reports' && (
                  <ReportsView
                    onJumpChannel={jumpChannel}
                    onJumpRisk={jumpRisk}
                    onMessage={showMessage}
                  />
                )}
                {activeRoute === 'imports' && (
                  <ImportsView
                    stats={stats}
                    onRefreshStats={refreshStats}
                    onMessage={showMessage}
                  />
                )}
                {activeRoute === 'users' && (
                  <UsersView user={user} onMessage={showMessage} />
                )}
                {activeRoute === 'settings' && (
                  <SettingsView onMessage={showMessage} />
                )}
              </main>

              <footer>
                <span>ScamTrace · Agence {user.agency}</span>
                <span className="mono">React + FastAPI · PaySim Hybrid AI</span>
              </footer>
            </div>
          </>
        )}
      </div>

      <CaseModal
        caseId={activeCaseId}
        user={user}
        onClose={() => setActiveCaseId(null)}
        onJumpGraph={jumpGraph}
        onDecisionSaved={() => {
          setCaseRefreshKey(k => k + 1);
          refreshStats();
        }}
        onMessage={showMessage}
      />

      <CommandPalette
        open={cmdOpen}
        user={user}
        onClose={() => setCmdOpen(false)}
        onNavigate={navigate}
        onSearchTx={q => {
          setTxQuery(q);
          setTxPage(1);
          navigate('transactions');
        }}
      />

      <div id="feedback" role="status" aria-live="polite">{toast}</div>

      <TraceBot
        user={user}
        stats={stats}
        chatHandlers={chatHandlers}
        onFillLoginEmail={addr => {
          setRoboOpen(false);
          setExternalLoginEmail(addr);
        }}
        open={roboOpen}
        setOpen={setRoboOpen}
      />
    </>
  );
}
