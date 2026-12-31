// ScamTrace Interactive Workspace — Smart Icon-Rail, Live Choreography, Reactive Charts & TRACE-BOT
const app = document.querySelector('#app');
const dialog = document.querySelector('#detail');
const feedback = document.querySelector('#feedback');
const sessionKey = 'scamtrace.session';
const themeKey = 'scamtrace.theme.navy';
const pinKey = 'scamtrace.pinned';
const roboPosKey = 'scamtrace.robopos';

const paths = {
  shield: 'M12 3 4 6v6c0 5 8 9 8 9s8-4 8-9V6z M8 12l3 3 5-6',
  dashboard: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  transactions: 'M4 7h16m-4-4 4 4-4 4 M20 17H4m4-4-4 4 4 4',
  graph: 'M8 6h8M6 8v8m12-8v8M8 18h8M8 8l8 8 M3 3h5v5H3z M16 3h5v5h-5z M3 16h5v5H3z M16 16h5v5h-5z',
  clock: 'M12 8v5l3 2 M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0',
  alert: 'm12 3 10 18H2z M12 9v5 M12 17h.01',
  chat: 'M21 11a8 8 0 0 1-8 8H7l-5 3 2-6a8 8 0 1 1 17-5 M8 11h.01M12 11h.01M16 11h.01',
  upload: 'M12 16V3m-5 5 5-5 5 5 M4 14v6h16v-6',
  users: 'M16 21v-3a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v3 M9 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8 M17 4a4 4 0 0 1 0 7 M22 21v-3a4 4 0 0 0-4-4',
  settings: 'M4 6h16M4 12h16M4 18h16 M8 3v6M16 9v6M10 15v6',
  bell: 'M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9 M10 21h4',
  search: 'M10 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14 M15 15l6 6',
  download: 'M12 3v12m-5-5 5 5 5-5 M4 16v5h16v-5',
  close: 'm6 6 12 12M6 18 18 6',
  report: 'M4 19h16M7 16V9m5 7V5m5 11v-6',
  logout: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4 M16 17l5-5-5-5 M21 12H9',
  menu: 'M4 7h16M4 12h16M4 17h16',
  moon: 'M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z',
  sun: 'M12 3v2m0 14v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M3 12h2m14 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0z',
  pin: 'M9 4v6l-2 4v2h10v-2l-2-4V4M12 16v5M8 4h8'
};
const icon = name => `<svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name] || paths.shield}"/></svg>`;

const SERIES_META = [
  { key: 'CASH_OUT', label: 'Cash out', color: 'var(--s-cashout)' },
  { key: 'PAYMENT', label: 'Payment', color: 'var(--s-payment)' },
  { key: 'CASH_IN', label: 'Cash in', color: 'var(--s-cashin)' },
  { key: 'TRANSFER', label: 'Transfer', color: 'var(--s-transfer)' },
  { key: 'DEBIT', label: 'Debit', color: 'var(--s-debit)' }
];

const roleNames = { admin: 'Administrateur', analyst: 'Analyste', manager: 'Responsable d’agence' };
const states = { NOUVELLE: 'Nouvelle', EN_COURS: 'En cours', CONFIRMEE: 'Confirmée', REJETEE: 'Rejetée', CLOTUREE: 'Clôturée' };
const riskLabels = { ELEVE: 'Fraude', MODERE: 'Suspect', FAIBLE: 'Sûr' };
const currency = new Intl.NumberFormat('fr-MA', { style: 'currency', currency: 'MAD', maximumFractionDigits: 0 });
const intFmt = new Intl.NumberFormat('fr-FR');
const sample = [
  'id,source,target,amount,type,date',
  'TX-1,A,H,100,TRANSFER,2026-01-01T09:01:00Z',
  'TX-2,B,H,200,TRANSFER,2026-01-01T09:02:00Z',
  'TX-3,H,X,60000,TRANSFER,2026-01-01T09:03:00Z'
].join('\n');

const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const shortId = value => {
  const s = String(value ?? '');
  return s.length > 16 ? s.slice(0, 9) + '…' + s.slice(-4) : s;
};
const fmtDate = value => String(value ?? '').slice(0, 16).replace('T', ' ');
const coinSvg = `<svg class="brand-coins" width="28" height="28" viewBox="-2 -8 68 80" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <g class="coin-layer coin-bottom">
    <path d="M7 35C7 32.3478 9.63392 29.8043 14.3223 27.9289C19.0107 26.0536 25.3696 25 32 25C38.6304 25 44.9893 26.0536 49.6777 27.9289C54.3661 29.8043 57 32.3478 57 35V42C57 44.6522 54.3661 47.1957 49.6777 49.0711C44.9893 50.9464 38.6304 52 32 52C25.3696 52 19.0107 50.9464 14.3223 49.0711C9.63392 47.1957 7 44.6522 7 42V35Z" fill="#244de2" stroke-width="2" stroke-linejoin="round" stroke="#182f91"/>
    <path d="M13 43V47M22 45V50M32 46V50M42 45V50M51 43V47" stroke-width="1.5" stroke-linecap="round" stroke="#193ab7"/>
  </g>
  <g class="coin-layer coin-middle">
    <path d="M7 28C7 25.3478 9.63392 22.8043 14.3223 20.9289C19.0107 19.0536 25.3696 18 32 18C38.6304 18 44.9893 19.0536 49.6777 20.9289C54.3661 22.8043 57 25.3478 57 28V35C57 37.6522 54.3661 40.1957 49.6777 42.0711C44.9893 43.9464 38.6304 45 32 45C25.3696 45 19.0107 43.9464 14.3223 42.0711C9.63392 40.1957 7 37.6522 7 35V28Z" fill="#7295ff" stroke-width="2" stroke-linejoin="round" stroke="#182f91"/>
    <path d="M13 36V40M22 38V43M32 39V43M42 38V43M51 36V40" stroke-width="1.5" stroke-linecap="round" stroke="#193ab7"/>
  </g>
  <g class="coin-layer coin-top">
    <path d="M7 20C7 17.3478 9.63392 14.8043 14.3223 12.9289C19.0107 11.0536 25.3696 10 32 10C38.6304 10 44.9893 11.0536 49.6777 12.9289C54.3661 14.8043 57 17.3478 57 20V28C57 30.6522 54.3661 33.1957 49.6777 35.0711C44.9893 36.9464 38.6304 38 32 38C25.3696 38 19.0107 36.9464 14.3223 35.0711C9.63392 33.1957 7 30.6522 7 28V20Z" fill="#7295ff" stroke-width="2" stroke-linejoin="round" stroke="#182f91"/>
    <path d="M13 28V33M22 31V36M32 32V36M42 31V36M51 28V33" stroke-width="1.5" stroke-linecap="round" stroke="#193ab7"/>
    <path d="M32 30C45.8071 30 57 25.5228 57 20C57 14.4772 45.8071 10 32 10C18.1929 10 7 14.4772 7 20C7 25.5228 18.1929 30 32 30Z" fill="#edf1ff" stroke-width="2" stroke="#182f91"/>
    <path d="M32 26.5C43.0457 26.5 52 23.5899 52 20C52 16.4101 43.0457 13.5 32 13.5C20.9543 13.5 12 16.4101 12 20C12 23.5899 20.9543 26.5 32 26.5Z" fill="#edf1ff" stroke-width="1.5" stroke="#244de2"/>
  </g>
</svg>`;
const brandFull = `<a class="brand" href="#dashboard">${coinSvg}<span>ScamTrace</span></a>`;
const brandRail = `<a class="brand" href="#dashboard" title="ScamTrace">${coinSvg}<span class="rail-text">ScamTrace</span></a>`;

let theme = localStorage.getItem(themeKey) || 'light';
document.documentElement.dataset.theme = theme;

let sidebarPinned = localStorage.getItem(pinKey) === '1';
document.body.classList.toggle('sidebar-pinned', sidebarPinned);
let sidebarExpanded = false;
let sidebarLeaveTimer = null;

let user;
let token = sessionStorage.getItem(sessionKey);
let revision = 0;
let timer;
let page = 1;
let txQuery = '';
let txRisk = '';
let txType = '';
let alertStatusFilter = '';
let selectedAccount = '';
let graphRiskOnly = false;
let chartMetric = 'count';
let selectedModelKey = 'xgboost_fused';
let cachedModelsInfo = null;
let hiddenSeries = new Set();
let cachedStats = null;
let lastExportRows = [];
let activeChartPoints = null;
let roboMessages = [];
let pendingAssistantPrompt = '';

function setTheme(next) {
  theme = next;
  document.documentElement.dataset.theme = theme;
  localStorage.setItem(themeKey, theme);
  document.querySelectorAll('[data-theme-toggle]').forEach(btn => {
    btn.innerHTML = icon(theme === 'dark' ? 'sun' : 'moon');
    btn.title = theme === 'dark' ? 'Passer au thème clair' : 'Passer au thème sombre';
  });
}

function toggleSidebarPin() {
  sidebarPinned = !sidebarPinned;
  localStorage.setItem(pinKey, sidebarPinned ? '1' : '0');
  document.body.classList.toggle('sidebar-pinned', sidebarPinned);
  const sb = document.querySelector('#sidebar');
  if (sb) {
    sb.classList.toggle('is-pinned', sidebarPinned);
    if (sidebarPinned) sb.classList.add('is-expanded');
  }
  const pinBtn = document.querySelector('#pin-sidebar');
  if (pinBtn) {
    pinBtn.classList.toggle('pinned-active', sidebarPinned);
    pinBtn.title = sidebarPinned ? 'Détacher le menu (mode rail intelligent)' : 'Épingler le menu ouvert';
  }
}

/* Bind Smart Hover-Expand with 520ms Linger Grace Period so it never snaps shut too fast */
function bindSmartSidebar() {
  const sb = document.querySelector('#sidebar');
  if (!sb) return;
  if (sidebarExpanded || sidebarPinned) sb.classList.add('is-expanded');

  sb.addEventListener('pointerenter', () => {
    clearTimeout(sidebarLeaveTimer);
    sidebarExpanded = true;
    sb.classList.add('is-expanded');
  });

  sb.addEventListener('pointerleave', () => {
    clearTimeout(sidebarLeaveTimer);
    if (sidebarPinned) return;
    sidebarLeaveTimer = setTimeout(() => {
      sidebarExpanded = false;
      sb.classList.remove('is-expanded');
    }, 520);
  });
}

function message(value) {
  feedback.textContent = value;
  clearTimeout(timer);
  timer = setTimeout(() => { feedback.textContent = ''; }, 6500);
}

function signOutLocal() {
  revision++;
  token = null;
  user = null;
  page = 1;
  txQuery = '';
  txRisk = '';
  txType = '';
  alertStatusFilter = '';
  selectedAccount = '';
  cachedStats = null;
  roboMessages = [];
  feedback.textContent = '';
  clearTimeout(timer);
  sessionStorage.removeItem(sessionKey);
  dialog.close();
  document.querySelector('#robo-drawer')?.classList.remove('open');
  document.querySelector('#robo-dock')?.classList.remove('drawer-open');
  loginScreen();
}

async function api(path, { method = 'GET', json, file, anonymous = false } = {}) {
  const sentToken = token;
  const headers = {};
  if (sentToken && !anonymous) headers.Authorization = 'Bearer ' + sentToken;
  if (json) headers['Content-Type'] = 'application/json';
  if (file) headers['Content-Type'] = 'text/csv; charset=utf-8';
  const response = await fetch('/api/' + path, {
    method, headers, cache: 'no-store', body: file ?? (json ? JSON.stringify(json) : undefined)
  });
  const body = await response.json().catch(() => ({}));
  if (response.status === 401 && !anonymous && token === sentToken) {
    signOutLocal();
    throw Error('Session expirée, reconnectez-vous');
  }
  if (!response.ok) {
    const detail = Array.isArray(body.detail) ? body.detail.map(e => e.msg).join(' · ') : body.detail;
    throw Object.assign(new Error(detail || 'API indisponible (' + response.status + ')'), { status: response.status });
  }
  return body;
}

function loginScreen(prefill = '') {
  app.removeAttribute('aria-busy');
  app.innerHTML = `<main class="login"><section class="login-card alive-item" style="--stagger:0">
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:24px">
      ${brandFull}
      <button type="button" class="icon-btn" data-theme-toggle aria-label="Changer de thème" title="Changer de thème">${icon(theme === 'dark' ? 'sun' : 'moon')}</button>
    </div>
    <h1>Connexion agence</h1>
    <p class="subtitle">Supervision des flux transactionnels PaySim</p>
    <div class="quick-roles" aria-label="Comptes de démonstration">
      <button type="button" class="button sm" data-fill-email="analyst@scamtrace.test">Analyste</button>
      <button type="button" class="button sm" data-fill-email="manager@scamtrace.test">Responsable</button>
      <button type="button" class="button sm" data-fill-email="admin@scamtrace.test">Admin</button>
    </div>
    <form id="login">
      <label class="field">Adresse e-mail<input name="email" type="email" autocomplete="username" value="${esc(prefill)}" placeholder="analyst@scamtrace.test" required></label>
      <label class="field">Mot de passe<input name="password" type="password" autocomplete="current-password" required></label>
      <div class="login-aux"><button type="button" class="link-button" id="forgot-password">Mot de passe oublié ?</button></div>
      <p class="form-error" role="alert"></p>
      <button class="button primary">Se connecter</button>
    </form>
  </section></main>`;
}

function forgotPasswordScreen(prefill = '') {
  app.removeAttribute('aria-busy');
  app.innerHTML = `<main class="login"><section class="login-card alive-item" style="--stagger:0">
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:24px">${brandFull}</div>
    <h1>Mot de passe oublié</h1>
    <p class="subtitle">Saisissez votre adresse professionnelle pour demander une réinitialisation</p>
    <form id="forgot">
      <label class="field">Adresse e-mail<input name="email" type="email" autocomplete="username" value="${esc(prefill)}" required></label>
      <p class="form-error" role="alert"></p>
      <p class="form-success" role="status"></p>
      <button class="button primary">Envoyer le lien</button>
    </form>
    <button type="button" class="link-button" id="back-login">← Retour à la connexion</button>
  </section></main>`;
}

const navMeta = {
  dashboard: ['Vue d’ensemble', 'dashboard'],
  alerts: ['Alertes', 'alert'],
  transactions: ['Transactions', 'transactions'],
  graph: ['Graphe réseau', 'graph'],
  temporal: ['Chronologie', 'clock'],
  assistant: ['Assistant', 'chat'],
  notifications: ['Notifications', 'bell'],
  reports: ['Rapport agence', 'report'],
  imports: ['Importation CSV', 'upload'],
  users: ['Utilisateurs', 'users'],
  settings: ['Paramètres & audit', 'settings']
};

function allowed() {
  if (user.role === 'admin') return ['dashboard', 'imports', 'users', 'settings'];
  const list = ['dashboard', 'alerts', 'transactions', 'graph', 'temporal', 'assistant', 'notifications'];
  if (user.role === 'manager') list.push('reports');
  return list;
}

function frame(route) {
  const routes = allowed();
  const mainNav = routes.filter(r => !['imports', 'users', 'settings', 'reports'].includes(r));
  const extraNav = routes.filter(r => ['reports', 'imports', 'users', 'settings'].includes(r));
  const pendingCount = (cachedStats?.by_status || []).find(s => s.status === 'NOUVELLE')?.count || 0;
  const channels = cachedStats?.by_type || [];
  const expandCls = `${sidebarExpanded ? 'is-expanded' : ''} ${sidebarPinned ? 'is-pinned is-expanded' : ''}`.trim();

  app.innerHTML = `
    <aside class="sidebar ${expandCls}" id="sidebar">
      <div class="sidebar-head">
        ${brandRail}
        <div class="sidebar-head-actions rail-text">
          <button type="button" class="icon-btn ${sidebarPinned ? 'pinned-active' : ''}" id="pin-sidebar" title="${sidebarPinned ? 'Détacher le menu' : 'Épingler le menu'}">${icon('pin')}</button>
          <button type="button" class="icon-btn" data-theme-toggle aria-label="Basculer le thème" title="Basculer jour / nuit">${icon(theme === 'dark' ? 'sun' : 'moon')}</button>
        </div>
      </div>
      <button type="button" class="sidebar-search" id="open-cmd" title="Recherche rapide (Ctrl K)">
        ${icon('search')}<span class="rail-text">Recherche rapide</span><kbd class="keycap rail-text">Ctrl K</kbd>
      </button>
      <div class="nav-label">Navigation</div>
      <nav>
        ${mainNav.map(id => `<a class="nav-item ${id === route ? 'active' : ''}" href="#${id}" title="${esc(navMeta[id][0])}" ${id === route ? 'aria-current="page"' : ''}>
          ${icon(navMeta[id][1])}
          ${id === 'alerts' && pendingCount ? '<span class="rail-alert-pip"></span>' : ''}
          <span class="rail-text">${navMeta[id][0]}</span>
          ${id === 'alerts' && pendingCount ? `<span class="nav-count rail-text">${intFmt.format(pendingCount)}</span>` : ''}
        </a>`).join('')}
      </nav>
      ${extraNav.length ? `<div class="nav-label">${user.role === 'admin' ? 'Administration' : 'Pilotage'}</div><nav>
        ${extraNav.map(id => `<a class="nav-item ${id === route ? 'active' : ''}" href="#${id}" title="${esc(navMeta[id][0])}" ${id === route ? 'aria-current="page"' : ''}>
          ${icon(navMeta[id][1])}<span class="rail-text">${navMeta[id][0]}</span>
        </a>`).join('')}
      </nav>` : ''}
      ${channels.length && user.role !== 'admin' ? `
        <div class="nav-label">Canaux PaySim</div>
        <div class="channel-list">
          ${channels.map(c => `<button type="button" class="channel-row ${route === 'transactions' && txType === c.type ? 'active' : ''}" data-channel-jump="${esc(c.type)}" title="${esc(c.type)} (${intFmt.format(c.count)})">
            <span class="dot ${esc(c.type)}"></span>
            <span class="rail-text">${esc(c.type)}</span>
            <span class="nav-count rail-text">${intFmt.format(c.count)}</span>
          </button>`).join('')}
        </div>` : ''}
      <div class="sidebar-foot">
        <div class="agency-meta" title="Agence ${esc(user.agency)} · SQLite actif"><span class="dot live"></span><span class="rail-text">Agence ${esc(user.agency)} · SQLite</span></div>
      </div>
    </aside>
    <div class="workspace">
      <header class="topbar">
        <div style="display:flex;align-items:center;gap:10px">
          <button type="button" class="icon-btn mobile-menu" id="menu" aria-label="Menu">${icon('menu')}</button>
          <div class="breadcrumb">${icon(navMeta[route][1])}<span>Supervision</span><span>/</span><strong>${navMeta[route][0]}</strong></div>
        </div>
        <div class="top-actions">
          <button type="button" class="icon-btn" data-theme-toggle aria-label="Thème" title="Basculer jour / nuit">${icon(theme === 'dark' ? 'sun' : 'moon')}</button>
          <div class="user-meta">
            <span>${esc(user.name)}</span>
            <span class="mono">${roleNames[user.role]}</span>
          </div>
          <button type="button" class="button sm" id="logout">${icon('logout')}Déconnexion</button>
        </div>
      </header>
      <main id="content" aria-live="polite"></main>
      <footer>
        <span>ScamTrace · Agence ${esc(user.agency)}</span>
        <span class="mono">PaySim baseline-v1</span>
      </footer>
    </div>`;
  app.removeAttribute('aria-busy');
  bindSmartSidebar();
}

function heading(title, contextMuted = '', actions = '', sub = '') {
  return `<div class="page-heading alive-item">
    <div class="page-title-wrap">
      <h1>${esc(title)}${contextMuted ? ` <span class="muted-context">${esc(contextMuted)}</span>` : ''}</h1>
      ${sub ? `<p class="subtitle">${esc(sub)}</p>` : ''}
    </div>
    <div class="actions">${actions}</div>
  </div>`;
}

function copyableId(full, display) {
  return `<button type="button" class="copy-id" data-copy="${esc(full)}" title="Copier ${esc(full)}">${esc(display || shortId(full))}</button>`;
}

/* Format chat text cleanly (paragraphs, bullet lists, bold, code) + inline clickable Account & Transaction chips */
function formatInlineEntities(escapedStr, interactive = true) {
  return escapedStr.replace(/\b((?:PS|TX)-[A-Za-z0-9_-]{1,64})\b|\b([CM]\d{4,})\b/g, (full, tx, acc) => {
    if (!interactive) return `<code class="chat-code">${full}</code>`;
    if (tx) {
      return `<button type="button" class="chat-entity-chip" data-open-tx="${tx}" title="Ouvrir ${tx}"><span class="dot CASH_OUT"></span>${shortId(tx)} ↗</button>`;
    }
    const up = acc.toUpperCase();
    return `<button type="button" class="chat-entity-chip" data-graph="${up}" title="Ouvrir le compte ${up}"><span class="dot TRANSFER"></span>${up} ↗</button>`;
  });
}

function formatInlineChat(rawLine, interactive = true) {
  const safe = esc(rawLine);
  return safe.replace(/`([^`\n]+)`|\*\*([^*\n]+)\*\*|\b((?:PS|TX)-[A-Za-z0-9_-]{1,64})\b|\b([CM]\d{4,})\b/g,
    (full, code, bold, tx, acc) => {
      if (code !== undefined) {
        const trimmed = code.trim();
        if (interactive && /^[CM]\d{4,}$/i.test(trimmed)) {
          const up = trimmed.toUpperCase();
          return `<button type="button" class="chat-entity-chip" data-graph="${up}" title="Ouvrir le compte ${up}"><span class="dot TRANSFER"></span>${up} ↗</button>`;
        }
        if (interactive && /^(?:PS|TX)-[A-Za-z0-9_-]{1,64}$/i.test(trimmed)) {
          return `<button type="button" class="chat-entity-chip" data-open-tx="${trimmed}" title="Ouvrir ${trimmed}"><span class="dot CASH_OUT"></span>${shortId(trimmed)} ↗</button>`;
        }
        return `<code class="chat-code">${code}</code>`;
      }
      if (bold !== undefined) {
        return `<strong>${formatInlineEntities(bold, interactive)}</strong>`;
      }
      if (tx !== undefined && interactive) {
        return `<button type="button" class="chat-entity-chip" data-open-tx="${tx}" title="Ouvrir ${tx}"><span class="dot CASH_OUT"></span>${shortId(tx)} ↗</button>`;
      }
      if (acc !== undefined && interactive) {
        const up = acc.toUpperCase();
        return `<button type="button" class="chat-entity-chip" data-graph="${up}" title="Ouvrir le compte ${up}"><span class="dot TRANSFER"></span>${up} ↗</button>`;
      }
      return full;
    });
}

function formatChatBody(rawText, { interactive = true } = {}) {
  const lines = String(rawText ?? '').replace(/\r\n/g, '\n').split('\n');
  const blocks = [];
  let para = [];
  let list = [];

  const flushPara = () => {
    if (para.length) {
      blocks.push(`<p class="chat-p">${para.join('<br>')}</p>`);
      para = [];
    }
  };
  const flushList = () => {
    if (list.length) {
      blocks.push(`<ul class="chat-list">${list.map(li => `<li>${li}</li>`).join('')}</ul>`);
      list = [];
    }
  };

  for (const raw of lines) {
    const trimmed = raw.trim();
    if (!trimmed) {
      flushPara();
      flushList();
      continue;
    }
    const headMatch = trimmed.match(/^#{1,3}\s+(.*)$/);
    if (headMatch) {
      flushPara();
      flushList();
      blocks.push(`<div class="chat-heading">${formatInlineChat(headMatch[1], interactive)}</div>`);
      continue;
    }
    const listMatch = trimmed.match(/^(?:[-*•]|\d+[.)])\s+(.*)$/);
    if (listMatch) {
      flushPara();
      list.push(formatInlineChat(listMatch[1], interactive));
      continue;
    }
    flushList();
    para.push(formatInlineChat(trimmed, interactive));
  }
  flushPara();
  flushList();
  return `<div class="chat-body">${blocks.join('') || '<p class="chat-p"></p>'}</div>`;
}

function buildAssistantActionButtons(rawText) {
  if (!user || user.role === 'admin') return '';
  const text = String(rawText ?? '');
  const accounts = [...new Set((text.match(/\b[CM]\d{4,}\b/gi) || []).map(a => a.toUpperCase()))].slice(0, 4);
  const txs = [...new Set(text.match(/\b(?:PS|TX)-[A-Za-z0-9_-]{1,64}\b/gi) || [])].slice(0, 3);
  const channels = [...new Set((text.match(/\b(?:TRANSFER|CASH_OUT|PAYMENT|CASH_IN|DEBIT)\b/g) || []))].slice(0, 2);

  const btns = [];
  for (const acc of accounts) {
    btns.push(`<button type="button" class="button sm msg-chip" data-graph="${esc(acc)}">${icon('graph')}Compte ${esc(acc)} →</button>`);
  }
  if (accounts.length === 1) {
    btns.push(`<button type="button" class="button sm msg-chip" data-account-tx="${esc(accounts[0])}">${icon('transactions')}Transactions ${esc(accounts[0])}</button>`);
  }
  for (const tx of txs) {
    btns.push(`<button type="button" class="button sm msg-chip" data-open-tx="${esc(tx)}">${icon('alert')}Ouvrir ${esc(shortId(tx))} →</button>`);
  }
  if (btns.length < 3) {
    for (const ch of channels) {
      btns.push(`<button type="button" class="button sm msg-chip" data-channel-jump="${esc(ch)}"><span class="dot ${esc(ch)}"></span>Flux ${esc(ch)} →</button>`);
    }
  }
  if (!txs.length && /\balertes?\b/i.test(text) && btns.length < 4) {
    btns.push(`<button type="button" class="button sm msg-chip" data-nav-jump="alerts">${icon('alert')}Centre d’alertes →</button>`);
  }
  return btns.length ? `<div class="msg-action-bar">${btns.join('')}</div>` : '';
}

function renderBotBubble(answer, timestampStr = '') {
  const txt = String(answer ?? '');
  const badges = [];
  if (/fraude|élevé|critique|alerte|vidage/i.test(txt)) badges.push('<span class="trust-pill fraud">Fraude</span>');
  if (/suspect|modéré|surveillance|écart/i.test(txt)) badges.push('<span class="trust-pill warn">Suspect</span>');
  if (/\bsûr\b|faible|normal|conforme|0 alerte/i.test(txt)) badges.push('<span class="trust-pill safe">Sûr</span>');
  const pillRow = badges.length ? `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px">${badges.join('')}</div>` : '';
  return `<div class="message">
    <div class="msg-sender"><span class="dot TRANSFER"></span>Trace-Bot · Gemini</div>
    ${formatChatBody(answer, { interactive: true })}
    ${pillRow}
    ${buildAssistantActionButtons(answer)}
    ${timestampStr ? `<small class="msg-time mono">${esc(timestampStr)} UTC</small>` : ''}
  </div>`;
}

function renderUserBubble(question) {
  return `<div class="message user">${formatChatBody(question, { interactive: false })}</div>`;
}

async function openTransactionFromChat(txRef) {
  document.querySelector('#robo-drawer')?.classList.remove('open');
  document.querySelector('#robo-dock')?.classList.remove('drawer-open');
  try {
    const alerts = await api('alerts?page=1');
    const found = alerts.find(a => String(a.transaction_id).toLowerCase() === String(txRef).toLowerCase());
    if (found) {
      await openCase(found.id);
      return;
    }
  } catch {}
  txQuery = txRef;
  txType = '';
  txRisk = '';
  page = 1;
  if (location.hash === '#transactions') await render();
  else location.hash = 'transactions';
}

async function sendAssistantPrompt(question) {
  const q = String(question || '').trim();
  if (!q) return;
  const msgBox = document.querySelector('#messages');
  const input = document.querySelector('#ask input[name="question"]');
  if (!msgBox) {
    await api('assistant/messages', { method: 'POST', json: { question: q } });
    location.hash = 'assistant';
    return;
  }
  if (input) input.value = '';
  msgBox.insertAdjacentHTML('beforeend', renderUserBubble(q));
  const loader = document.createElement('div');
  loader.className = 'message';
  loader.innerHTML = `<div class="msg-sender"><span class="dot live"></span>Trace-Bot · Gemini</div><div class="typing-dots" aria-label="Analyse en cours"><i></i><i></i><i></i></div>`;
  msgBox.appendChild(loader);
  msgBox.scrollTop = msgBox.scrollHeight;

  try {
    const res = await api('assistant/messages', { method: 'POST', json: { question: q } });
    const nowUtc = new Date().toISOString().slice(0, 19).replace('T', ' ');
    loader.outerHTML = renderBotBubble(res.answer, nowUtc);
  } catch (err) {
    loader.outerHTML = `<div class="message"><div class="info-block" style="color:var(--neg)">${esc(err.message)}</div></div>`;
  }
  msgBox.scrollTop = msgBox.scrollHeight;
  input?.focus();
}

function dotLabel(cls, text) {
  return `<span class="status-inline"><span class="dot ${esc(cls)}"></span><span>${esc(text)}</span></span>`;
}

function trustRiskPill(level) {
  if (level === 'ELEVE') return '<span class="trust-pill fraud">Fraude</span>';
  if (level === 'MODERE') return '<span class="trust-pill warn">Suspect</span>';
  if (level === 'FAIBLE') return '<span class="trust-pill safe">Sûr</span>';
  return '<span class="mono">En attente</span>';
}

function trustStatusPill(st) {
  if (st === 'NOUVELLE' || st === 'CONFIRMEE') return `<span class="trust-pill fraud">${esc(states[st] || st)}</span>`;
  if (st === 'EN_COURS') return `<span class="trust-pill warn">${esc(states[st] || st)}</span>`;
  return `<span class="trust-pill safe">${esc(states[st] || st)}</span>`;
}

function scoreCell(score, level) {
  if (score === null || score === undefined) return '<span class="mono">En attente</span>';
  const lvl = level || (score >= 75 ? 'ELEVE' : score >= 35 ? 'MODERE' : 'FAIBLE');
  return `<div class="score-inline"><span class="score-bar"><i class="${esc(lvl)}" style="width:${Math.min(100, Math.max(4, score))}%"></i></span><span>${esc(score)}</span></div>`;
}

function kpiSection(d) {
  const total = d.transactions || 0;
  const analyzed = d.analyzed || 0;
  const alerts = d.alerts || 0;
  const flagged = Math.round(d.flagged_amount || 0);
  const pct = total ? ((alerts / total) * 100).toFixed(1) : '0.0';
  const pending = (d.by_status || []).find(s => s.status === 'NOUVELLE')?.count || 0;

  return `<div class="kpi-row">
    <div class="kpi-card alive-item">
      <div class="kpi-body">
        <span class="kpi-label">Volume signalé</span>
        <strong class="kpi-value" data-count-target="${flagged}" data-count-suffix=" MAD">${currency.format(flagged)}</strong>
        <span class="kpi-delta"><span class="neg">${pct}%</span> des opérations PaySim</span>
      </div>
      <div class="ledger-card-obj" aria-hidden="true">
        <div class="ledger-card-top"><div class="ledger-chip"></div><span class="dot live"></span></div>
        <div class="ledger-card-num">AG-${esc(user.agency)} · ${String(alerts).padStart(4, '0')}</div>
      </div>
    </div>
    <div class="kpi-card alive-item">
      <div class="kpi-body">
        <span class="kpi-label">Transactions importées</span>
        <strong class="kpi-value" data-count-target="${total}">${intFmt.format(total)}</strong>
        <span class="kpi-delta"><span class="pos">${total ? Math.round((analyzed / total) * 100) : 0}%</span> analysées par règles</span>
      </div>
    </div>
    <div class="kpi-card alive-item">
      <div class="kpi-body">
        <span class="kpi-label">Alertes générées</span>
        <strong class="kpi-value" data-count-target="${alerts}">${intFmt.format(alerts)}</strong>
        <span class="kpi-delta">Seuil risque ≥ 75</span>
      </div>
    </div>
    <div class="kpi-card alive-item">
      <div class="kpi-body">
        <span class="kpi-label">Nouvelles à qualifier</span>
        <strong class="kpi-value" data-count-target="${pending}">${intFmt.format(pending)}</strong>
        <span class="kpi-delta">${alerts - pending} déjà prises en charge</span>
      </div>
    </div>
  </div>`;
}

function smoothBezier(pts) {
  if (!pts.length) return '';
  if (pts.length === 1) return `M ${pts[0].x} ${pts[0].y}`;
  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

function buildMultiSeriesChart(stats) {
  const days = (stats.by_day || []).map(d => d.day);
  if (!days.length) {
    activeChartPoints = null;
    return '<p class="subtitle" style="padding:24px">Aucune série temporelle disponible</p>';
  }
  const byDayType = {};
  for (const row of stats.by_day_type || []) {
    if (!byDayType[row.day]) byDayType[row.day] = {};
    byDayType[row.day][row.type] = row;
  }

  const w = 740, h = 296;
  const padL = 52, padR = 16, padT = 18, zeroY = 198, mirrorBottom = 268;
  const plotW = w - padL - padR;
  const topH = zeroY - padT;
  const botH = mirrorBottom - zeroY;

  const activeMeta = SERIES_META.filter(s => !hiddenSeries.has(s.key));
  let maxVal = 1;
  let maxAlerts = 1;
  for (const day of days) {
    for (const s of activeMeta) {
      const cell = byDayType[day]?.[s.key];
      const v = cell ? (chartMetric === 'volume' ? cell.volume : chartMetric === 'alerts' ? cell.alerts : cell.count) : 0;
      if (v > maxVal) maxVal = v;
    }
    const dayAlerts = (stats.by_day.find(d => d.day === day)?.alerts) || 0;
    if (dayAlerts > maxAlerts) maxAlerts = dayAlerts;
  }

  const xAt = idx => days.length === 1 ? padL + plotW / 2 : padL + (idx / (days.length - 1)) * plotW;
  const yTop = val => zeroY - (val / maxVal) * (topH - 8);
  const yBot = val => zeroY + (val / maxAlerts) * (botH - 8);

  const seriesPaths = SERIES_META.map(s => {
    if (hiddenSeries.has(s.key)) return '';
    const pts = days.map((day, idx) => {
      const cell = byDayType[day]?.[s.key];
      const v = cell ? (chartMetric === 'volume' ? cell.volume : chartMetric === 'alerts' ? cell.alerts : cell.count) : 0;
      return { x: xAt(idx), y: yTop(v), v };
    });
    return `<path class="series-path" data-series="${s.key}" stroke="${s.color}" d="${smoothBezier(pts)}"/>`;
  }).join('');

  const mirrorPaths = [1, 0.72, 0.45].map(scale => {
    const pts = days.map((day, idx) => {
      const al = (stats.by_day.find(d => d.day === day)?.alerts) || 0;
      return { x: xAt(idx), y: yBot(al * scale) };
    });
    return `<path class="mirror-path" d="${smoothBezier(pts)}"/>`;
  }).join('');

  activeChartPoints = days.map((day, idx) => ({
    day,
    x: xAt(idx),
    summary: stats.by_day[idx],
    markers: activeMeta.map(s => {
      const cell = byDayType[day]?.[s.key];
      const v = cell ? (chartMetric === 'volume' ? cell.volume : chartMetric === 'alerts' ? cell.alerts : cell.count) : 0;
      return { key: s.key, label: s.label, color: s.color, y: yTop(v), v };
    })
  }));

  const fmtTick = v => chartMetric === 'volume'
    ? (v >= 1_000_000 ? (v / 1_000_000).toFixed(1) + 'M' : Math.round(v / 1000) + 'k')
    : intFmt.format(Math.round(v));

  const ticks = [1, 0.66, 0.33, 0].map(f => {
    const y = zeroY - f * (topH - 8);
    return `<line class="${f === 0 ? 'zero-line' : 'grid-line'}" x1="${padL}" y1="${y}" x2="${w - padR}" y2="${y}"/>
      <text class="axis-label" x="${padL - 10}" y="${y + 4}" text-anchor="end">${fmtTick(maxVal * f)}</text>`;
  }).join('');

  const botTicks = [0.5, 1].map(f => {
    const y = zeroY + f * (botH - 8);
    return `<line class="grid-line" x1="${padL}" y1="${y}" x2="${w - padR}" y2="${y}"/>
      <text class="axis-label" x="${padL - 10}" y="${y + 4}" text-anchor="end">${intFmt.format(Math.round(maxAlerts * f))}</text>`;
  }).join('');

  const xLabels = days.map((day, idx) => {
    const lbl = day.slice(8, 10) + '/' + day.slice(5, 7);
    return `<text class="axis-label" x="${xAt(idx)}" y="${zeroY + 16}" text-anchor="middle">${esc(lbl)}</text>`;
  }).join('');

  const heroTotal = chartMetric === 'volume'
    ? currency.format((stats.by_day || []).reduce((s, d) => s + (d.volume || 0), 0))
    : chartMetric === 'alerts'
      ? intFmt.format(stats.alerts || 0) + ' alertes'
      : intFmt.format(stats.transactions || 0) + ' opérations';

  return `
    <div class="panel-header">
      <div>
        <h2>Flux PaySim par canal & onde d’alertes</h2>
        <div class="chart-hero-figure" id="chart-live-total">${esc(heroTotal)}</div>
        <p class="subtitle" id="chart-live-sub">Survolez la courbe pour inspecter chaque journée · miroir inférieur = alertes</p>
      </div>
      <div class="seg" role="tablist" aria-label="Métrique du graphique">
        <button type="button" class="${chartMetric === 'count' ? 'active' : ''}" data-chart-metric="count">Opérations</button>
        <button type="button" class="${chartMetric === 'volume' ? 'active' : ''}" data-chart-metric="volume">Volume MAD</button>
        <button type="button" class="${chartMetric === 'alerts' ? 'active' : ''}" data-chart-metric="alerts">Alertes</button>
      </div>
    </div>
    <div class="chart-stage" id="chart-stage">
      <svg class="reactive-svg" id="reactive-svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="Courbes multi-séries PaySim">
        ${ticks}
        ${botTicks}
        ${mirrorPaths}
        ${seriesPaths}
        ${xLabels}
        <line id="scrub-line" class="scrub-line" x1="0" y1="${padT}" x2="0" y2="${mirrorBottom}" style="opacity:0"/>
        <g id="scrub-dots"></g>
      </svg>
      <div class="chart-tooltip" id="chart-tooltip"></div>
    </div>
    <div class="chart-legend">
      ${SERIES_META.map(s => `<button type="button" class="legend-btn ${hiddenSeries.has(s.key) ? 'muted' : ''}" data-toggle-series="${s.key}" data-hover-series="${s.key}">
        <span class="dot ${s.key}"></span><span>${s.label}</span>
      </button>`).join('')}
    </div>`;
}

function channelSidebarCard(stats) {
  const byType = stats.by_type || [];
  const max = Math.max(1, ...byType.map(t => t.count));
  const riskMap = Object.fromEntries((stats.by_risk || []).map(r => [r.risk, r.count]));
  const totalRisk = Math.max(1, stats.analyzed || 1);

  return `<section class="panel alive-item" style="display:flex;flex-direction:column;justify-content:space-between">
    <div>
      <div class="panel-header">
        <div><h2>Répartition des canaux</h2><p class="subtitle">Survolez pour isoler · cliquez pour filtrer</p></div>
      </div>
      <div class="panel-body" style="padding-top:4px">
        <div class="ranked-list">
          ${byType.map(t => `<button type="button" class="ranked-item" data-hover-series="${esc(t.type)}" data-channel-jump="${esc(t.type)}">
            <div class="ranked-top">
              <span class="ranked-name"><span class="dot ${esc(t.type)}"></span>${esc(t.type)}</span>
              <span class="ranked-nums">${intFmt.format(t.count)} · ${t.alerts} al.</span>
            </div>
            <div class="thin-rail"><div class="thin-fill ${esc(t.type)}" style="width:${Math.max(3, (t.count / max) * 100)}%"></div></div>
          </button>`).join('')}
        </div>
      </div>
    </div>
    <div class="panel-body" style="border-top:1px solid var(--hairline)">
      <h3 style="margin-bottom:10px">Niveaux de risque</h3>
      <div class="ranked-list">
        ${[['ELEVE', 'Élevé (≥ 75)'], ['MODERE', 'Modéré (35–74)'], ['FAIBLE', 'Faible (< 35)']].map(([key, lbl]) => {
          const cnt = riskMap[key] || 0;
          const pct = (cnt / totalRisk) * 100;
          return `<button type="button" class="ranked-item" data-risk-jump="${key}">
            <div class="ranked-top">
              <span class="ranked-name"><span class="dot ${key}"></span>${lbl}</span>
              <span class="ranked-nums">${intFmt.format(cnt)} (${pct.toFixed(1)}%)</span>
            </div>
            <div class="thin-rail"><div class="thin-fill ${key}" style="width:${Math.max(2, pct)}%"></div></div>
          </button>`;
        }).join('')}
      </div>
    </div>
  </section>`;
}

function txTableHtml(rows, { showAction = true } = {}) {
  lastExportRows = rows;
  return `<div class="table-wrap"><table>
    <thead><tr><th>Identifiant</th><th>Canal</th><th>Émetteur</th><th>Bénéficiaire</th><th class="num-col">Montant</th><th>Risque</th><th class="num-col">Score</th><th>Horodatage</th>${showAction ? '<th class="num-col">Réseau</th>' : ''}</tr></thead>
    <tbody>${rows.map((t, i) => `<tr class="alive-row" style="--row-i:${Math.min(i, 16)}">
      <td>${copyableId(t.id)}</td>
      <td>${dotLabel(t.type, t.type)}</td>
      <td>${copyableId(t.source, t.source)}</td>
      <td>${copyableId(t.target, t.target)}</td>
      <td class="num-col mono cell-primary">${currency.format(t.amount)}</td>
      <td>${trustRiskPill(t.risk)}</td>
      <td class="num-col">${scoreCell(t.score, t.risk)}</td>
      <td class="mono">${esc(fmtDate(t.date))}</td>
      ${showAction ? `<td class="num-col"><button type="button" class="button sm" data-graph="${esc(t.source)}">${icon('graph')}Graphe</button></td>` : ''}
    </tr>`).join('') || `<tr><td colspan="${showAction ? 9 : 8}" class="subtitle" style="text-align:center;padding:32px">Aucune transaction trouvée</td></tr>`}</tbody>
  </table></div>`;
}

function alertTableHtml(rows) {
  lastExportRows = rows;
  return `<div class="table-wrap"><table>
    <thead><tr><th>Dossier</th><th>Transaction</th><th>Motif principal</th><th>Statut</th><th class="num-col">Score</th><th>Création</th><th class="num-col">Action</th></tr></thead>
    <tbody>${rows.map((a, i) => `<tr class="alive-row" style="--row-i:${Math.min(i, 16)}">
      <td class="mono cell-primary">#${Number(a.id)}</td>
      <td>${copyableId(a.transaction_id)}</td>
      <td>${esc((a.reasons || [])[0] || 'Signalement automatique')}</td>
      <td>${trustStatusPill(a.status)}</td>
      <td class="num-col">${scoreCell(a.score, a.risk || 'ELEVE')}</td>
      <td class="mono">${esc(fmtDate(a.created))}</td>
      <td class="num-col"><button type="button" class="button sm primary" data-case="${Number(a.id)}">Examiner</button></td>
    </tr>`).join('') || '<tr><td colspan="7" class="subtitle" style="text-align:center;padding:32px">Aucune alerte dans cette sélection</td></tr>'}</tbody>
  </table></div>`;
}

function pager(count) {
  return `<div class="table-footer">
    <span class="mono">Page ${page} · ${count} ligne(s)</span>
    <div class="actions">
      <button type="button" class="button sm" data-page="-1" ${page === 1 ? 'disabled' : ''}>Précédent</button>
      <button type="button" class="button sm" data-page="1" ${count < 100 ? 'disabled' : ''}>Suivant</button>
    </div>
  </div>`;
}

function renderGraphSvg(center, edges) {
  const peerMap = new Map();
  for (const tx of edges) {
    if (graphRiskOnly && (tx.score || 0) < 75) continue;
    const peer = tx.source === center ? tx.target : tx.source;
    if (peer && peer !== center) {
      const cur = peerMap.get(peer) || { count: 0, maxScore: 0, volume: 0 };
      cur.count += 1;
      cur.volume += tx.amount || 0;
      cur.maxScore = Math.max(cur.maxScore, tx.score || 0);
      peerMap.set(peer, cur);
    }
  }
  const peers = [...peerMap.entries()].sort((a, b) => b[1].count - a[1].count).slice(0, 12);
  const w = 720, h = 400, cx = w / 2, cy = h / 2;
  const nodes = peers.map(([id, meta], i) => {
    const angle = (i * Math.PI * 2) / Math.max(peers.length, 1) - Math.PI / 2;
    return { id, ...meta, x: cx + Math.cos(angle) * 235, y: cy + Math.sin(angle) * 145 };
  });

  return `<svg class="graph-svg" id="network-svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="Graphe relationnel ${esc(center)}">
    ${nodes.map(n => {
      const high = n.maxScore >= 75;
      return `<g class="graph-edge" data-peer="${esc(n.id)}">
        <line x1="${cx}" y1="${cy}" x2="${n.x}" y2="${n.y}" stroke="${high ? 'var(--s-cashout)' : 'var(--hairline-strong)'}" stroke-width="${high ? 2 : 1.25}" stroke-dasharray="${high ? '' : '4 4'}"/>
        <text x="${(cx + n.x) / 2}" y="${(cy + n.y) / 2 - 6}" text-anchor="middle">${n.count} op.</text>
      </g>`;
    }).join('')}
    ${nodes.map(n => {
      const high = n.maxScore >= 75;
      return `<g class="graph-node" data-account-node="${esc(n.id)}" data-peer="${esc(n.id)}" data-peer-vol="${Math.round(n.volume)}" data-peer-score="${n.maxScore}" data-peer-ops="${n.count}">
        <circle cx="${n.x}" cy="${n.y}" r="20" fill="var(--bg-card)" stroke="${high ? 'var(--s-cashout)' : 'var(--hairline-strong)'}" stroke-width="${high ? 2 : 1.5}"/>
        <circle cx="${n.x}" cy="${n.y}" r="4" fill="${high ? 'var(--s-cashout)' : 'var(--s-transfer)'}"/>
        <text x="${n.x}" y="${n.y + 34}" text-anchor="middle">${esc(n.id)}</text>
      </g>`;
    }).join('')}
    <g class="graph-node center-node">
      <circle cx="${cx}" cy="${cy}" r="28" fill="var(--btn-primary-bg)"/>
      <text x="${cx}" y="${cy + 4}" text-anchor="middle" style="fill:var(--btn-primary-fg);font-weight:500">${esc(center.slice(0, 7))}</text>
    </g>
    ${!nodes.length ? `<text x="${cx}" y="${cy + 58}" text-anchor="middle">Aucun voisin pour ce filtre</text>` : ''}
  </svg>
  <div class="chart-tooltip" id="graph-tooltip"></div>`;
}

const MODEL_CATALOG = {
  xgboost_fused: {
    title: 'XGBoost Hybride (Tx + Temporel + Graphe)',
    short: 'XGBoost Hybride',
    badge: 'Modèle IA retenu',
    pillCls: 'safe',
    note: 'Fusionne 28 variables strictement causales (montants, soldes initiaux, vélocité horaire et degrés de graphe entrant/sortant) avec explicabilité locale TreeSHAP. +7,37 pts de rappel vs XGBoost transactionnel seul.'
  },
  random_forest: {
    title: 'Random Forest (Ensemble d’arbres)',
    short: 'Random Forest',
    badge: 'Benchmark supervisé',
    pillCls: 'safe',
    note: 'Forêt aléatoire évaluée sur le même découpage temporel PaySim (918 617 opérations de test, step ≥ 379). Très haute précision mais latence d’inférence 3,4× supérieure à XGBoost.'
  },
  xgboost_tx_only: {
    title: 'XGBoost (Transactionnel seul — Ablation)',
    short: 'XGBoost Tx seul',
    badge: 'Étude d’ablation',
    pillCls: 'warn',
    note: 'Entraîné uniquement sur les variables de la transaction isolée (sans historique temporel ni topologie de graphe), démontrant l’apport décisif du graphe sur le rappel (77,28 % → 84,65 %).'
  },
  logistic_regression: {
    title: 'Régression Logistique (Linéaire pondérée)',
    short: 'Rég. Logistique',
    badge: 'Référence linéaire',
    pillCls: 'warn',
    note: 'Modèle linéaire de référence avec pondération des classes déséquilibrées. Génère davantage de fausses alertes (511 FP contre 34 FP pour XGBoost Hybride).'
  },
  baseline_v1: {
    title: 'Moteur de règles métier (baseline-v1)',
    short: 'Règles métier',
    badge: 'Règles temps réel',
    pillCls: 'warn',
    note: 'Règles déterministes explicables en agence (montant ≥ 50 000 MAD, ≥ 3 envois/h, concentration ≥ 2 émetteurs/h, vidage de solde émetteur et écart bénéficiaire).'
  }
};

const SHAP_LABELS_FR = {
  amount_to_oldbalance_ratio: 'Ratio montant / solde initial émetteur',
  is_full_balance_attempt: 'Tentative de vidage intégral du compte',
  is_payment: 'Canal PAYMENT (marchand)',
  is_cash_in: 'Canal CASH_IN (approvisionnement)',
  oldbalanceOrg: 'Solde initial du compte émetteur',
  oldbalanceDest: 'Solde initial du compte bénéficiaire',
  is_cash_out: 'Canal CASH_OUT (retrait rapide)',
  amount: 'Montant brut de la transaction',
  hour_of_day: 'Heure de l’opération (cycle temporel)',
  dest_is_merchant: 'Statut marchand du destinataire (M…)',
  is_transfer: 'Canal TRANSFER (virement inter-comptes)',
  time_since_last_dest_tx: 'Délai depuis dernier flux bénéficiaire'
};

function buildModelPerformanceSection(modelsInfo) {
  const bench = modelsInfo?.benchmark;
  if (!bench || !bench.models) return '';
  const models = bench.models;
  const order = ['xgboost_fused', 'random_forest', 'xgboost_tx_only', 'logistic_regression', 'baseline_v1'].filter(k => models[k]);
  if (!models[selectedModelKey]) selectedModelKey = order[0] || 'xgboost_fused';

  const m = models[selectedModelKey];
  const meta = MODEL_CATALOG[selectedModelKey] || { title: selectedModelKey, short: selectedModelKey, badge: 'Modèle', pillCls: 'safe', note: '' };
  const pct = v => (Number(v || 0) * 100).toFixed(2) + ' %';
  const pctNum = v => Math.min(100, Math.max(2, Number(v || 0) * 100));
  const cm = m.confusion || { tp: 0, fp: 0, tn: 0, fn: 0 };
  const hp = bench.best_hyperparams || {};
  const split = bench.split || {};

  const fprPct = (cm.fp / Math.max(1, cm.fp + cm.tn)) * 100;
  const maxFp = Math.max(1, ...order.map(k => models[k]?.confusion?.fp || 0));
  const fprBarWidth = Math.min(100, Math.max(2, ((cm.fp || 0) / maxFp) * 100));
  const shapEntries = Object.entries(bench.top_shap_features || {}).slice(0, 7);
  const maxShap = Math.max(0.01, ...shapEntries.map(([, v]) => Number(v)));

  const gauges = [
    ['Précision (Precision)', m.precision, 'TRANSFER'],
    ['Rappel (Recall)', m.recall, 'CASH_IN'],
    ['Score F1', m.f1, 'PAYMENT'],
    ['AUC-PR (Classes déséquilibrées)', m.auc_pr, 'TRANSFER'],
    ['ROC-AUC', m.roc_auc, 'PAYMENT']
  ];

  return `
    <div class="panel-header">
      <div>
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
          <h2>Performance & explicabilité des modèles IA</h2>
          <span class="trust-pill ${esc(meta.pillCls)}">${esc(meta.badge)}</span>
        </div>
        <p class="subtitle">${esc(bench.dataset || 'Benchmark PaySim')} · Test : ${intFmt.format(split.test?.rows || 918617)} transactions (${intFmt.format(split.test?.frauds || 4006)} fraudes réelles)</p>
      </div>
      <div class="seg" role="tablist" aria-label="Sélection du modèle">
        ${order.map(k => `<button type="button" class="${k === selectedModelKey ? 'active' : ''}" data-select-model="${esc(k)}">${esc(MODEL_CATALOG[k]?.short || k)}</button>`).join('')}
      </div>
    </div>

    <div class="model-studio-grid">
      <div>
        <div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:10px;gap:8px;flex-wrap:wrap">
          <h3>${esc(meta.title)}</h3>
          <span class="mono subtitle">Seuil optimal : ${esc(m.threshold)} · Latence : ${(Number(m.infer_ms_per_tx || 0) * 1000).toFixed(1)} µs/tx</span>
        </div>

        <div class="metric-bars-grid">
          ${gauges.map(([lbl, val, barCls]) => `
            <div class="metric-gauge">
              <div class="metric-gauge-top"><span>${esc(lbl)}</span><strong>${pct(val)}</strong></div>
              <div class="thin-rail"><div class="thin-fill ${barCls}" style="width:${pctNum(val)}%"></div></div>
            </div>`).join('')}
          <div class="metric-gauge">
            <div class="metric-gauge-top"><span>Taux de fausses alertes (FPR)</span><strong>${fprPct.toFixed(4)} %</strong></div>
            <div class="thin-rail"><div class="thin-fill PAYMENT" style="width:${fprBarWidth}%"></div></div>
          </div>
        </div>

        <h3 style="margin-bottom:8px">Matrice de confusion (jeu de test temporel · step ≥ ${esc(split.test?.step_min || 379)})</h3>
        <div class="cm-grid">
          <div class="cm-cell">
            <div class="cm-cell-head"><span>Vrais Positifs (VP · Fraudes détectées)</span><span class="trust-pill safe">Interceptées</span></div>
            <strong>${intFmt.format(cm.tp)}</strong>
          </div>
          <div class="cm-cell">
            <div class="cm-cell-head"><span>Faux Positifs (FP · Fausses alertes)</span><span class="trust-pill warn">À vérifier</span></div>
            <strong>${intFmt.format(cm.fp)}</strong>
          </div>
          <div class="cm-cell">
            <div class="cm-cell-head"><span>Faux Négatifs (FN · Fraudes manquées)</span><span class="trust-pill fraud">Risque résiduel</span></div>
            <strong>${intFmt.format(cm.fn)}</strong>
          </div>
          <div class="cm-cell">
            <div class="cm-cell-head"><span>Vrais Négatifs (VN · Flux légitimes)</span><span class="trust-pill safe">Sûr</span></div>
            <strong>${intFmt.format(cm.tn)}</strong>
          </div>
        </div>

        <div class="protocol-meta">
          <div><strong>Architecture & protocole :</strong> ${esc(meta.note)}<br>
          <span class="mono">Train : ${intFmt.format(split.train?.rows || 0)} · Val : ${intFmt.format(split.val?.rows || 0)} · Test : ${intFmt.format(split.test?.rows || 0)} · Hyperparamètres XGBoost : max_depth=${esc(hp.max_depth)}, lr=${esc(hp.learning_rate)}, λ=${esc(hp.reg_lambda)}, iter=${esc(hp.best_iteration)}</span></div>
        </div>
      </div>

      <div style="display:flex;flex-direction:column;gap:16px">
        <div>
          <h3 style="margin-bottom:4px">Variables les plus déterminantes (TreeSHAP)</h3>
          <p class="subtitle" style="margin:0 0 10px">Impact moyen |SHAP| sur le score de fraude XGBoost</p>
          <div class="ranked-list">
            ${shapEntries.map(([feat, val]) => `
              <div class="ranked-item" style="padding:7px 10px;gap:5px">
                <div class="ranked-top">
                  <span class="ranked-name" style="font-size:12.5px">${esc(SHAP_LABELS_FR[feat] || feat)}</span>
                  <span class="ranked-nums">+${Number(val).toFixed(2)}</span>
                </div>
                <div class="thin-rail"><div class="thin-fill TRANSFER" style="width:${Math.max(5, (Number(val) / maxShap) * 100)}%"></div></div>
              </div>`).join('')}
          </div>
        </div>
      </div>
    </div>

    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Modèle évalué (cliquer pour inspecter)</th>
            <th class="num-col">Précision</th>
            <th class="num-col">Rappel</th>
            <th class="num-col">Score F1</th>
            <th class="num-col">AUC-PR</th>
            <th class="num-col">ROC-AUC</th>
            <th class="num-col">Faux Positifs</th>
          </tr>
        </thead>
        <tbody>
          ${order.map(k => {
            const row = models[k];
            const cat = MODEL_CATALOG[k] || { title: k };
            return `<tr class="model-bench-row ${k === selectedModelKey ? 'selected' : ''}" data-select-model="${esc(k)}">
              <td class="cell-primary">${esc(cat.title)} ${k === 'xgboost_fused' ? '<span class="trust-pill safe" style="margin-left:6px">Retenu</span>' : ''}</td>
              <td class="num-col mono">${pct(row.precision)}</td>
              <td class="num-col mono">${pct(row.recall)}</td>
              <td class="num-col mono cell-primary">${pct(row.f1)}</td>
              <td class="num-col mono">${pct(row.auc_pr)}</td>
              <td class="num-col mono">${pct(row.roc_auc)}</td>
              <td class="num-col mono">${intFmt.format(row.confusion?.fp ?? 0)}</td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>
    </div>`;
}

function downloadCsv(rows, filename) {
  if (!rows || !rows.length) { message('Aucune ligne à exporter'); return; }
  const keys = Object.keys(rows[0]).filter(k => typeof rows[0][k] !== 'object');
  const safe = v => '"' + String(v ?? '').replace(/^[=+@-]/, "'$&").replace(/"/g, '""') + '"';
  const csv = [keys.join(','), ...rows.map(r => keys.map(k => safe(r[k])).join(','))].join('\r\n');
  const url = URL.createObjectURL(new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function content(route) {
  const stats = await api('dashboard');
  cachedStats = stats;

  switch (route) {
    case 'dashboard': {
      const detectBtn = user.role === 'analyst' ? `<button type="button" id="detect" class="button primary">${icon('shield')}Lancer la détection</button>` : '';
      const adminBtn = user.role === 'admin' ? `<button type="button" id="load-paysim" class="button primary">${icon('upload')}Actualiser PaySim (5 000)</button>` : '';
      const periodText = stats.by_day?.length ? `${stats.by_day[0].day.slice(5)} → ${stats.by_day[stats.by_day.length - 1].day.slice(5)}` : 'Agence ' + user.agency;
      const [alerts, modelsInfo] = await Promise.all([
        user.role === 'admin' ? Promise.resolve([]) : api('alerts?page=1'),
        api('models').catch(() => null)
      ]);
      cachedModelsInfo = modelsInfo;

      return `
        ${heading('Novembre 2026', periodText, `${detectBtn}${adminBtn}<button type="button" class="button" id="export-btn">${icon('download')}Exporter</button>`)}
        ${kpiSection(stats)}
        <div class="main-split">
          <section class="panel alive-item" id="main-chart-panel">${buildMultiSeriesChart(stats)}</section>
          ${channelSidebarCard(stats)}
        </div>
        ${user.role !== 'admin' && modelsInfo?.benchmark ? `<section class="panel alive-item" id="model-studio-panel" style="margin-bottom:20px">${buildModelPerformanceSection(modelsInfo)}</section>` : ''}
        ${user.role === 'admin' ? `
          <section class="panel alive-item">
            <div class="panel-header">
              <div><h2>État des statuts d’investigation</h2><p class="subtitle">Source active : data/${esc(stats.dataset || 'paysim dataset.csv')}</p></div>
              <div class="actions"><a class="button sm" href="#imports">Importation</a><a class="button sm" href="#users">Utilisateurs</a><a class="button sm" href="#settings">Seuil & audit</a></div>
            </div>
            <div class="table-wrap"><table>
              <thead><tr><th>Statut</th><th class="num-col">Dossiers</th></tr></thead>
              <tbody>${['NOUVELLE', 'EN_COURS', 'CONFIRMEE', 'REJETEE', 'CLOTUREE'].map((st, i) => {
                const cnt = (stats.by_status || []).find(s => s.status === st)?.count || 0;
                return `<tr class="alive-row" style="--row-i:${i}"><td>${dotLabel(st, states[st])}</td><td class="num-col mono cell-primary">${intFmt.format(cnt)}</td></tr>`;
              }).join('')}</tbody>
            </table></div>
          </section>` : `
          <section class="panel alive-item">
            <div class="panel-header">
              <div><h2>File d’alertes prioritaires</h2><p class="subtitle">Opérations au score supérieur ou égal au seuil d’agence</p></div>
              <a class="button sm" href="#alerts">Voir les ${intFmt.format(stats.alerts)} alertes →</a>
            </div>
            ${alertTableHtml(alerts.slice(0, 8))}
          </section>`}`;
    }

    case 'alerts': {
      const qs = new URLSearchParams({ page: String(page) });
      if (alertStatusFilter) qs.set('status', alertStatusFilter);
      const rows = await api('alerts?' + qs.toString());
      const detectBtn = user.role === 'analyst' ? `<button type="button" id="detect" class="button primary">${icon('shield')}Lancer la détection</button>` : '';
      return `
        ${heading('Centre d’alertes', `${intFmt.format(stats.alerts)} dossiers`, `${detectBtn}<button type="button" class="button" id="export-btn">${icon('download')}Exporter</button>`)}
        <div class="toolbar alive-item">
          <div class="seg" role="tablist">
            ${[['', 'Toutes'], ['NOUVELLE', 'Nouvelles'], ['EN_COURS', 'En cours'], ['CONFIRMEE', 'Confirmées'], ['REJETEE', 'Rejetées'], ['CLOTUREE', 'Clôturées']].map(([val, lbl]) =>
              `<button type="button" class="${alertStatusFilter === val ? 'active' : ''}" data-alert-status="${val}">${lbl}</button>`).join('')}
          </div>
        </div>
        <section class="panel alive-item">${alertTableHtml(rows)}${pager(rows.length)}</section>`;
    }

    case 'transactions': {
      const params = new URLSearchParams({ page: String(page) });
      if (txQuery) params.set('q', txQuery);
      if (txRisk) params.set('risk', txRisk);
      if (txType) params.set('type', txType);
      const rows = await api('transactions?' + params.toString());
      return `
        ${heading('Transactions PaySim', txType || 'Tous les canaux', `<button type="button" class="button" id="export-btn">${icon('download')}Exporter CSV</button>`)}
        <form id="tx-filter" class="toolbar alive-item">
          <label class="search">${icon('search')}<input name="q" type="search" value="${esc(txQuery)}" placeholder="Compte ou identifiant…"></label>
          <div class="seg">
            ${[['', 'Tous'], ['CASH_OUT', 'Cash out'], ['TRANSFER', 'Transfer'], ['PAYMENT', 'Payment'], ['CASH_IN', 'Cash in'], ['DEBIT', 'Debit']].map(([v, l]) =>
              `<button type="button" class="${txType === v ? 'active' : ''}" data-type-filter="${v}">${l}</button>`).join('')}
          </div>
          <select name="risk" aria-label="Risque">
            <option value="">Tous les risques</option>
            <option value="ELEVE" ${txRisk === 'ELEVE' ? 'selected' : ''}>Risque élevé</option>
            <option value="MODERE" ${txRisk === 'MODERE' ? 'selected' : ''}>Risque modéré</option>
            <option value="FAIBLE" ${txRisk === 'FAIBLE' ? 'selected' : ''}>Risque faible</option>
          </select>
          <button class="button primary">Filtrer</button>
          ${(txQuery || txRisk || txType) ? '<button type="button" class="button" id="reset-filter">Réinitialiser</button>' : ''}
        </form>
        <section class="panel alive-item">${txTableHtml(rows)}${pager(rows.length)}</section>`;
    }

    case 'graph': {
      const top = await api('accounts');
      if (!selectedAccount && top.length) selectedAccount = top[0].number;
      if (!selectedAccount) return `${heading('Graphe réseau')}<section class="panel alive-item"><p class="subtitle" style="padding:24px">Aucun compte disponible</p></section>`;
      const graph = await api('accounts/' + encodeURIComponent(selectedAccount) + '/graph');
      const edges = graph.edges || [];
      const incoming = edges.filter(t => t.target === selectedAccount).reduce((s, t) => s + t.amount, 0);
      const outgoing = edges.filter(t => t.source === selectedAccount).reduce((s, t) => s + t.amount, 0);
      const flagged = edges.filter(t => (t.score || 0) >= 75).length;

      return `
        ${heading('Graphe réseau', selectedAccount, `<div class="seg">
          <button type="button" class="${!graphRiskOnly ? 'active' : ''}" data-graph-mode="all">Tous les liens</button>
          <button type="button" class="${graphRiskOnly ? 'active' : ''}" data-graph-mode="risk">Risque ≥ 75</button>
        </div>`)}
        <form id="graph-select" class="toolbar alive-item">
          <select id="top-account" name="preset" aria-label="Comptes actifs">
            ${top.map(a => `<option value="${esc(a.number)}" ${a.number === selectedAccount ? 'selected' : ''}>${esc(a.number)} (${a.operations} op.)</option>`).join('')}
          </select>
          <label class="search">${icon('search')}<input name="account" value="${esc(selectedAccount)}" placeholder="Numéro de compte…"></label>
          <button class="button primary">Explorer</button>
        </form>
        <div class="main-split">
          <section class="panel alive-item">
            <div class="panel-header">
              <div><h2>Topologie directe</h2><p class="subtitle">Survolez un nœud pour inspecter les montants · cliquez pour pivoter</p></div>
              <button type="button" class="button sm" data-ask-account="${esc(selectedAccount)}">${icon('chat')}Interroger l’assistant</button>
            </div>
            <div class="graph-stage" id="graph-stage">${renderGraphSvg(selectedAccount, edges)}</div>
          </section>
          <section class="panel alive-item">
            <div class="panel-header"><div><h2>Bilan du compte</h2><p class="subtitle">Périmètre agence ${esc(user.agency)}</p></div></div>
            <div class="panel-body">
              <div class="detail-grid" style="margin-top:0">
                <div><small>Compte</small><strong class="mono">${esc(selectedAccount)}</strong></div>
                <div><small>Opérations</small><strong class="mono">${intFmt.format(edges.length)}${graph.truncated ? '+' : ''}</strong></div>
                <div><small>Entrants</small><strong class="mono">${currency.format(incoming)}</strong></div>
                <div><small>Sortants</small><strong class="mono">${currency.format(outgoing)}</strong></div>
                <div><small>Contreparties</small><strong class="mono">${intFmt.format(Math.max(0, (graph.nodes?.length || 1) - 1))}</strong></div>
                <div><small>Signalements</small><strong class="mono" style="color:var(--neg)">${intFmt.format(flagged)}</strong></div>
              </div>
              <div class="info-block">Les points rouges identifient les contreparties liées à au moins une opération de score ≥ 75.</div>
            </div>
          </section>
        </div>
        <section class="panel alive-item">
          <div class="panel-header"><div><h2>Opérations du compte</h2><p class="subtitle">30 mouvements les plus récents</p></div></div>
          ${txTableHtml(edges.slice(0, 30), { showAction: false })}
        </section>`;
    }

    case 'temporal': {
      return `
        ${heading('Chronologie & activité', 'Pas horaires PaySim')}
        <section class="panel alive-item" id="main-chart-panel" style="margin-bottom:20px">${buildMultiSeriesChart(stats)}</section>
        <section class="panel alive-item">
          <div class="panel-header"><div><h2>Comptes les plus sollicités</h2><p class="subtitle">Classement par nombre de mouvements</p></div></div>
          <div class="table-wrap"><table>
            <thead><tr><th>Compte</th><th class="num-col">Opérations</th><th class="num-col">Volume</th><th class="num-col">Alertes</th><th class="num-col">Action</th></tr></thead>
            <tbody>${(stats.top_accounts || []).map((a, i) => `<tr class="alive-row" style="--row-i:${i}">
              <td>${copyableId(a.account, a.account)}</td>
              <td class="num-col mono">${intFmt.format(a.operations)}</td>
              <td class="num-col mono cell-primary">${currency.format(a.volume)}</td>
              <td class="num-col mono">${a.alerts}</td>
              <td class="num-col"><button type="button" class="button sm" data-graph="${esc(a.account)}">Graphe</button></td>
            </tr>`).join('')}</tbody>
          </table></div>
        </section>`;
    }

    case 'assistant': {
      const [history, sampleAlerts] = await Promise.all([api('assistant/history'), api('alerts?page=1')]);
      const topTx = sampleAlerts[0]?.transaction_id || 'TX-3';
      const topAcc = stats.top_accounts?.[0]?.account || 'C985934102';
      const ordered = [...history].reverse();
      return `<div class="assistant-screen">
        ${heading('Assistant IA Gemini', 'Connecté aux données SQLite de l’agence')}
        <div class="assistant-split">
          <section class="panel chat-shell alive-item">
            <div class="chat-messages" id="messages">
              <div class="message">
                <div class="msg-sender"><span class="dot live"></span>Trace-Bot · Gemini</div>
                <div class="chat-body">
                  <p class="chat-p">Bonjour <strong>${esc(user.name)}</strong>. Posez-moi une question sur les flux PaySim : chaque compte ou transaction cité génère un bouton cliquable direct.</p>
                </div>
                <div class="msg-action-bar">
                  <button type="button" class="button sm msg-chip" data-graph="${esc(topAcc)}">${icon('graph')}Compte ${esc(topAcc)} →</button>
                  <button type="button" class="button sm msg-chip" data-open-tx="${esc(topTx)}">${icon('alert')}Alerte ${esc(shortId(topTx))} →</button>
                  <button type="button" class="button sm msg-chip" data-nav-jump="alerts">${icon('alert')}Centre d’alertes →</button>
                </div>
                <small class="msg-time">Google Gemini · Périmètre agence ${esc(user.agency)}</small>
              </div>
              ${ordered.map(r => `${renderUserBubble(r.question)}${renderBotBubble(r.answer, r.created)}`).join('')}
            </div>
            <div class="suggestions">
              <button type="button" class="button sm" data-suggest="Dresse une synthèse des alertes PaySim les plus critiques avec les comptes impliqués">Synthèse & comptes</button>
              <button type="button" class="button sm" data-suggest="Analyse le profil de risque du compte ${esc(topAcc)}">Analyser ${esc(topAcc)}</button>
              <button type="button" class="button sm" data-suggest="Explique pourquoi ${esc(topTx)} est suspecte et propose une observation d'enquête">Expliquer ${esc(shortId(topTx))}</button>
            </div>
            <form id="ask" class="chat-input">
              <input name="question" maxlength="600" required placeholder="Posez votre question à Gemini (comptes, transactions, alertes)…">
              <button class="button primary">Envoyer</button>
            </form>
          </section>
          <section class="panel assistant-side alive-item">
            <div class="panel-header"><div><h2>Accès rapides comptes</h2><p class="subtitle">Cliquez pour explorer ou analyser</p></div></div>
            <div class="panel-body" style="padding-top:4px">
              <div class="ranked-list">
                ${(stats.top_accounts || []).slice(0, 6).map(a => `<div class="ranked-item" style="gap:6px">
                  <div class="ranked-top">
                    <span class="ranked-name mono"><span class="dot ${a.alerts ? 'ELEVE' : 'TRANSFER'}"></span>${esc(a.account)}</span>
                    <span class="ranked-nums">${a.operations} op.</span>
                  </div>
                  <div class="actions" style="gap:6px">
                    <button type="button" class="button sm msg-chip" data-graph="${esc(a.account)}">${icon('graph')}Graphe</button>
                    <button type="button" class="button sm msg-chip" data-suggest="Analyse le compte ${esc(a.account)}">${icon('chat')}Demander</button>
                  </div>
                </div>`).join('')}
              </div>
            </div>
          </section>
        </div>
      </div>`;
    }

    case 'notifications': {
      const rows = await api('notifications');
      return `
        ${heading('Notifications simulées', `${intFmt.format(rows.length)} envois`)}
        <section class="panel alive-item">
          <div class="table-wrap"><table>
            <thead><tr><th>Client</th><th>Message</th><th>Canal</th><th>Statut</th><th>Date</th></tr></thead>
            <tbody>${rows.map((n, i) => `<tr class="alive-row" style="--row-i:${Math.min(i, 16)}">
              <td class="mono cell-primary">${esc(n.recipient)}</td>
              <td>${esc(n.message)}</td>
              <td class="mono">${esc(n.channel)}</td>
              <td>${dotLabel('MODERE', n.status)}</td>
              <td class="mono">${esc(fmtDate(n.created))}</td>
            </tr>`).join('') || '<tr><td colspan="5" class="subtitle" style="text-align:center;padding:32px">Aucune notification</td></tr>'}</tbody>
          </table></div>
        </section>`;
    }

    case 'reports': {
      const report = await api('reports');
      lastExportRows = report.by_type || [];
      return `
        ${heading('Rapport d’agence', `Agence ${report.agency}`, `<button type="button" class="button" id="export-btn">${icon('download')}Exporter synthèse</button>`)}
        ${kpiSection(report)}
        <div class="main-split">
          <section class="panel alive-item" id="main-chart-panel">${buildMultiSeriesChart(report)}</section>
          ${channelSidebarCard(report)}
        </div>
        <section class="panel alive-item">
          <div class="panel-header"><div><h2>Décisions par statut</h2></div></div>
          <div class="table-wrap"><table>
            <thead><tr><th>Statut</th><th class="num-col">Nombre de dossiers</th></tr></thead>
            <tbody>${['NOUVELLE', 'EN_COURS', 'CONFIRMEE', 'REJETEE', 'CLOTUREE'].map((st, i) => {
              const cnt = (report.by_status || []).find(s => s.status === st)?.count || 0;
              return `<tr class="alive-row" style="--row-i:${i}"><td>${dotLabel(st, states[st])}</td><td class="num-col mono cell-primary">${intFmt.format(cnt)}</td></tr>`;
            }).join('')}</tbody>
          </table></div>
        </section>`;
    }

    case 'imports': {
      return `
        ${heading('Importation de données', stats.dataset || 'CSV')}
        <div class="main-split">
          <section class="panel alive-item">
            <div class="panel-header">
              <div><h2>Jeu PaySim serveur</h2><p class="subtitle">Fichier détecté : data/${esc(stats.dataset || 'paysim dataset.csv')}</p></div>
              <button type="button" class="button primary" id="load-paysim">${icon('upload')}Charger 5 000 opérations</button>
            </div>
            <div class="panel-body">
              <form id="import">
                <div class="dropzone">
                  <p class="cell-primary" style="margin:0 0 6px">Téléverser un fichier CSV local (5 Mo max)</p>
                  <p class="subtitle" style="margin:0 0 16px">Format PaySim ou colonnes id, source, target, amount, type, date</p>
                  <input name="csv" type="file" accept=".csv,text/csv" required>
                </div>
                <p class="form-error" role="alert"></p>
                <div class="actions" style="margin-top:16px">
                  <button class="button primary">Importer le fichier</button>
                  <button type="button" class="button" id="sample">Importer l’exemple (3 lignes)</button>
                </div>
              </form>
            </div>
          </section>
          <section class="panel alive-item" style="align-self:start">
            <div class="panel-header"><div><h2>Règles d’intégration</h2></div></div>
            <div class="panel-body">
              <div class="info-block">
                L’import est atomique et ignore les doublons exacts. Les colonnes de soldes PaySim alimentent automatiquement l’évaluation du vidage de compte émetteur et des écarts bénéficiaires.
              </div>
            </div>
          </section>
        </div>`;
    }

    case 'users': {
      const rows = await api('users');
      return `
        ${heading('Utilisateurs', `${rows.length} comptes`)}
        <div class="main-split">
          <section class="panel alive-item">
            <div class="table-wrap"><table>
              <thead><tr><th>Nom</th><th>E-mail</th><th>Rôle</th><th>État</th><th class="num-col">Action</th></tr></thead>
              <tbody>${rows.map((u, i) => `<tr class="alive-row" style="--row-i:${i}">
                <td class="cell-primary">${esc(u.name)}</td>
                <td class="mono">${esc(u.email)}</td>
                <td>${esc(roleNames[u.role])}</td>
                <td>${dotLabel(u.active ? 'FAIBLE' : 'ELEVE', u.active ? 'Actif' : 'Désactivé')}</td>
                <td class="num-col">${u.id === user.id ? '<span class="mono">Session</span>' :
                  `<button type="button" class="button sm" data-toggle-user="${u.id}" data-role="${esc(u.role)}" data-active="${u.active ? 0 : 1}">${u.active ? 'Désactiver' : 'Réactiver'}</button>`}</td>
              </tr>`).join('')}</tbody>
            </table></div>
          </section>
          <section class="panel alive-item" style="align-self:start">
            <div class="panel-header"><div><h2>Nouveau collaborateur</h2></div></div>
            <div class="panel-body">
              <form id="new-user">
                <label class="field">Nom<input name="name" required maxlength="128"></label>
                <label class="field">E-mail<input name="email" type="email" required></label>
                <label class="field">Mot de passe (12+ car.)<input name="password" type="password" minlength="12" maxlength="256" required autocomplete="new-password"></label>
                <label class="field">Rôle<select name="role"><option value="analyst">Analyste</option><option value="manager">Responsable d’agence</option></select></label>
                <p class="form-error" role="alert"></p>
                <button class="button primary">Créer le compte</button>
              </form>
            </div>
          </section>
        </div>`;
    }

    case 'settings': {
      const [cfg, logs] = await Promise.all([api('settings'), api('audit')]);
      return `
        ${heading('Paramètres & audit', `Seuil ${cfg.threshold}/100`)}
        <div class="main-split">
          <section class="panel alive-item">
            <div class="panel-header"><div><h2>Journal d’audit</h2><p class="subtitle">Dernières actions authentifiées</p></div></div>
            <div class="table-wrap"><table>
              <thead><tr><th>ID</th><th>Auteur</th><th>Opération</th><th>Date (UTC)</th></tr></thead>
              <tbody>${logs.slice(0, 30).map((l, i) => `<tr class="alive-row" style="--row-i:${Math.min(i, 16)}">
                <td class="mono">#${l.id}</td>
                <td class="mono">#${esc(l.author)}</td>
                <td class="mono cell-primary">${esc(l.action)}</td>
                <td class="mono">${esc(l.created)}</td>
              </tr>`).join('')}</tbody>
            </table></div>
          </section>
          <section class="panel alive-item" style="align-self:start">
            <div class="panel-header"><div><h2>Seuil d’alerte</h2></div></div>
            <div class="panel-body">
              <form id="settings-form">
                <label class="field">Score minimum (1 à 100)<input name="threshold" type="number" min="1" max="100" required value="${esc(cfg.threshold)}"></label>
                <p class="form-error" role="alert"></p>
                <button class="button primary">Enregistrer</button>
              </form>
            </div>
          </section>
        </div>`;
    }
  }
}

/* Choreograph every component on load: staggered entrance + self-drawing SVG curves + live counters */
function activateScreenChoreography() {
  document.querySelectorAll('#content .alive-item').forEach((el, idx) => {
    el.style.setProperty('--stagger', String(idx));
  });

  // Self-draw Bezier curves
  document.querySelectorAll('.reactive-svg .series-path, .reactive-svg .mirror-path').forEach((p, idx) => {
    if (typeof p.getTotalLength !== 'function') return;
    const len = Math.ceil(p.getTotalLength());
    p.style.transition = 'none';
    p.style.strokeDasharray = `${len}`;
    p.style.strokeDashoffset = `${len}`;
    p.getBoundingClientRect();
    p.style.transition = `stroke-dashoffset ${800 + idx * 70}ms cubic-bezier(0.16, 1, 0.3, 1), opacity 180ms ease, stroke-width 180ms ease`;
    p.style.strokeDashoffset = '0';
  });

  // Count-up KPI digits
  document.querySelectorAll('[data-count-target]').forEach(el => {
    const target = Number(el.dataset.countTarget || 0);
    const isMad = el.dataset.countSuffix === ' MAD';
    if (!target) return;
    const start = performance.now();
    const dur = 480;
    const step = now => {
      const t = Math.min(1, (now - start) / dur);
      const eased = 1 - Math.pow(1 - t, 3);
      const val = Math.round(target * eased);
      el.textContent = isMad ? currency.format(val) : intFmt.format(val);
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}

function bindReactiveChart() {
  const svg = document.querySelector('#reactive-svg');
  const stage = document.querySelector('#chart-stage');
  const tt = document.querySelector('#chart-tooltip');
  const line = document.querySelector('#scrub-line');
  const dots = document.querySelector('#scrub-dots');
  const liveTotal = document.querySelector('#chart-live-total');
  const liveSub = document.querySelector('#chart-live-sub');

  if (svg && stage && activeChartPoints?.length) {
    const defaultTotal = liveTotal?.textContent || '';
    const defaultSub = liveSub?.textContent || '';

    svg.addEventListener('mousemove', e => {
      const rect = svg.getBoundingClientRect();
      const relX = ((e.clientX - rect.left) / rect.width) * 740;
      let nearest = activeChartPoints[0];
      let best = Infinity;
      for (const pt of activeChartPoints) {
        const d = Math.abs(pt.x - relX);
        if (d < best) { best = d; nearest = pt; }
      }
      line.setAttribute('x1', nearest.x);
      line.setAttribute('x2', nearest.x);
      line.style.opacity = '1';

      dots.innerHTML = nearest.markers.map(m =>
        `<circle cx="${nearest.x}" cy="${m.y}" r="4.5" fill="${m.color}" stroke="var(--bg-card)" stroke-width="1.8"/>`
      ).join('');

      const rowsHtml = nearest.markers
        .slice()
        .sort((a, b) => b.v - a.v)
        .map(m => `<div class="tt-row"><span class="status-inline"><span class="dot ${m.key}"></span>${m.label}</span><strong>${chartMetric === 'volume' ? currency.format(m.v) : intFmt.format(m.v)}</strong></div>`)
        .join('');

      tt.innerHTML = `<div class="tt-head"><span>${esc(nearest.day)}</span><span>${intFmt.format(nearest.summary.alerts)} al.</span></div>${rowsHtml}`;
      const stageRect = stage.getBoundingClientRect();
      const rawLeft = e.clientX - stageRect.left + 14;
      const clampedLeft = Math.min(stageRect.width - 216, Math.max(12, rawLeft));
      tt.style.left = clampedLeft + 'px';
      tt.classList.add('visible');

      if (liveTotal && liveSub) {
        liveTotal.textContent = chartMetric === 'volume'
          ? currency.format(nearest.summary.volume || 0)
          : chartMetric === 'alerts'
            ? intFmt.format(nearest.summary.alerts || 0) + ' alertes'
            : intFmt.format(nearest.summary.total || 0) + ' opérations';
        liveSub.textContent = `Journée du ${nearest.day} · ${intFmt.format(nearest.summary.alerts || 0)} signalement(s) détecté(s)`;
      }
    });

    svg.addEventListener('mouseleave', () => {
      line.style.opacity = '0';
      dots.innerHTML = '';
      tt.classList.remove('visible');
      if (liveTotal) liveTotal.textContent = defaultTotal;
      if (liveSub) liveSub.textContent = defaultSub;
    });
  }

  document.querySelectorAll('[data-hover-series]').forEach(el => {
    const key = el.dataset.hoverSeries;
    el.addEventListener('mouseenter', () => {
      const targetSvg = document.querySelector('#reactive-svg');
      if (!targetSvg || hiddenSeries.has(key)) return;
      targetSvg.classList.add('has-focus');
      targetSvg.querySelectorAll('.series-path').forEach(p => p.classList.toggle('focused', p.dataset.series === key));
    });
    el.addEventListener('mouseleave', () => {
      const targetSvg = document.querySelector('#reactive-svg');
      if (!targetSvg) return;
      targetSvg.classList.remove('has-focus');
      targetSvg.querySelectorAll('.series-path').forEach(p => p.classList.remove('focused'));
    });
  });

  const netSvg = document.querySelector('#network-svg');
  const netStage = document.querySelector('#graph-stage');
  const netTt = document.querySelector('#graph-tooltip');
  if (netSvg && netStage && netTt) {
    netSvg.querySelectorAll('[data-account-node]').forEach(node => {
      node.addEventListener('mouseenter', e => {
        const peer = node.dataset.peer;
        netSvg.classList.add('node-hover');
        node.classList.add('hovered');
        netSvg.querySelectorAll(`.graph-edge[data-peer="${peer}"]`).forEach(ed => ed.classList.add('hovered'));
        netTt.innerHTML = `<div class="tt-head"><span>${esc(peer)}</span><span>Cliquer pour pivoter</span></div>
          <div class="tt-row"><span>Opérations</span><strong>${esc(node.dataset.peerOps)}</strong></div>
          <div class="tt-row"><span>Volume lié</span><strong>${currency.format(Number(node.dataset.peerVol || 0))}</strong></div>
          <div class="tt-row"><span>Score max</span><strong>${esc(node.dataset.peerScore)} / 100</strong></div>`;
        const r = netStage.getBoundingClientRect();
        netTt.style.left = Math.min(r.width - 216, Math.max(12, e.clientX - r.left + 12)) + 'px';
        netTt.style.top = Math.max(12, e.clientY - r.top - 24) + 'px';
        netTt.classList.add('visible');
      });
      node.addEventListener('mouseleave', () => {
        netSvg.classList.remove('node-hover');
        netSvg.querySelectorAll('.hovered').forEach(x => x.classList.remove('hovered'));
        netTt.classList.remove('visible');
      });
    });
  }
}

/* ==========================================================================
   TRACE-BOT: Draggable Waving Humanoid Robot Assistant + Quick Chat Popover
   ========================================================================== */
function mountTraceBot() {
  if (document.querySelector('#robo-dock')) return;

  const dock = document.createElement('div');
  dock.id = 'robo-dock';
  dock.className = 'robo-dock greet';
  dock.innerHTML = `
    <div class="robo-speech" id="robo-speech">Salut ! Déplace-moi ou clique pour discuter</div>
    <button type="button" class="robo-btn" id="robo-trigger" aria-label="Assistant robot ScamTrace">
      <svg class="robo-svg" viewBox="0 0 96 108" role="img" aria-hidden="true">
        <defs>
          <linearGradient id="roboArmor" x1="20" y1="12" x2="74" y2="92" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#f8fafc"/>
            <stop offset="55%" stop-color="#cbd5e1"/>
            <stop offset="100%" stop-color="#94a3b8"/>
          </linearGradient>
          <linearGradient id="roboCore" x1="34" y1="50" x2="62" y2="78" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#1e3a8a"/>
            <stop offset="100%" stop-color="#3b82f6"/>
          </linearGradient>
          <linearGradient id="roboVisor" x1="30" y1="24" x2="66" y2="44" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#0f172a"/>
            <stop offset="100%" stop-color="#1e3a8a"/>
          </linearGradient>
        </defs>

        <!-- Anti-gravity pulsing ground shadow -->
        <ellipse class="robo-ground-shadow" cx="48" cy="102" rx="22" ry="4.5" fill="#0f172a"/>

        <!-- Levitating humanoid body -->
        <g class="robo-body-float" id="robo-tilt-group">
          <!-- Antenna -->
          <line x1="48" y1="11" x2="48" y2="19" stroke="#94a3b8" stroke-width="2.6" stroke-linecap="round"/>
          <circle class="robo-antenna-tip" cx="48" cy="9" r="4.2" fill="#3b82f6"/>
          <circle cx="46.8" cy="7.8" r="1.3" fill="#ffffff" opacity="0.8"/>

          <!-- Waving Right Arm (viewer's right, raised and articulated) -->
          <g class="robo-wave-arm">
            <circle cx="65" cy="54" r="4.5" fill="#64748b"/>
            <path d="M 66 54 Q 78 46 80 33" fill="none" stroke="url(#roboArmor)" stroke-width="7" stroke-linecap="round"/>
            <!-- Articulated 3-finger waving hand -->
            <g transform="translate(80, 31)">
              <circle cx="0" cy="0" r="5" fill="url(#roboArmor)" stroke="#64748b" stroke-width="0.8"/>
              <line x1="-3" y1="-4" x2="-5" y2="-9" stroke="#e2e8f0" stroke-width="2.2" stroke-linecap="round"/>
              <line x1="0" y1="-5" x2="0" y2="-10.5" stroke="#e2e8f0" stroke-width="2.2" stroke-linecap="round"/>
              <line x1="3" y1="-4" x2="5.5" y2="-8.5" stroke="#e2e8f0" stroke-width="2.2" stroke-linecap="round"/>
              <line x1="-4.5" y1="-1" x2="-8.5" y2="-3.5" stroke="#e2e8f0" stroke-width="2.2" stroke-linecap="round"/>
            </g>
          </g>

          <!-- Resting Left Arm -->
          <g>
            <circle cx="31" cy="54" r="4.5" fill="#64748b"/>
            <path d="M 30 54 Q 21 62 24 73" fill="none" stroke="url(#roboArmor)" stroke-width="6.8" stroke-linecap="round"/>
            <circle cx="24.5" cy="74" r="4.4" fill="#e2e8f0" stroke="#64748b" stroke-width="0.8"/>
          </g>

          <!-- Hover Legs & Thruster Boots -->
          <path d="M 41 78 L 39 90" stroke="#64748b" stroke-width="5.5" stroke-linecap="round"/>
          <path d="M 55 78 L 57 90" stroke="#64748b" stroke-width="5.5" stroke-linecap="round"/>
          <rect x="34" y="88" width="10" height="6" rx="3" fill="url(#roboArmor)" stroke="#64748b" stroke-width="0.8"/>
          <rect x="52" y="88" width="10" height="6" rx="3" fill="url(#roboArmor)" stroke="#64748b" stroke-width="0.8"/>
          <ellipse cx="39" cy="95.5" rx="3.5" ry="1.6" fill="#38bdf8" opacity="0.85"/>
          <ellipse cx="57" cy="95.5" rx="3.5" ry="1.6" fill="#38bdf8" opacity="0.85"/>

          <!-- Humanoid Torso & ScamTrace Reactor Core -->
          <rect x="32" y="48" width="32" height="31" rx="12" fill="url(#roboArmor)" stroke="#64748b" stroke-width="1"/>
          <rect x="37" y="53" width="22" height="17" rx="7" fill="#0f172a"/>
          <circle cx="48" cy="61.5" r="5.5" fill="url(#roboCore)"/>
          <path d="M 46.2 59.5 H 49.5 A 1.2 1.2 0 0 1 49.5 61.5 H 46.8 A 1.2 1.2 0 0 0 46.8 63.8 H 50.2" fill="none" stroke="#ffffff" stroke-width="1.3" stroke-linecap="round"/>

          <!-- Neck -->
          <rect x="44" y="43" width="8" height="6" rx="2" fill="#64748b"/>

          <!-- Head & Side Ear-Pods -->
          <rect x="22" y="28" width="5" height="12" rx="2.5" fill="url(#roboCore)"/>
          <rect x="69" y="28" width="5" height="12" rx="2.5" fill="url(#roboCore)"/>
          <rect x="25" y="18" width="46" height="28" rx="14" fill="url(#roboArmor)" stroke="#64748b" stroke-width="1"/>

          <!-- Glass Visor -->
          <rect x="30" y="23" width="36" height="19" rx="9.5" fill="url(#roboVisor)"/>
          <path d="M 34 25.5 H 52" stroke="#ffffff" stroke-width="1.2" stroke-linecap="round" opacity="0.22"/>

          <!-- Cursor-tracking glowing LED eyes & friendly smile -->
          <g id="robo-pupils">
            <g class="robo-eyes">
              <ellipse cx="41" cy="32.5" rx="3.4" ry="3.8" fill="#38bdf8"/>
              <ellipse cx="55" cy="32.5" rx="3.4" ry="3.8" fill="#38bdf8"/>
              <circle cx="42" cy="31.2" r="1.1" fill="#ffffff"/>
              <circle cx="56" cy="31.2" r="1.1" fill="#ffffff"/>
            </g>
            <path d="M 44 38 Q 48 41.2 52 38" fill="none" stroke="#38bdf8" stroke-width="1.6" stroke-linecap="round"/>
          </g>
        </g>
      </svg>
    </button>`;

  const drawer = document.createElement('aside');
  drawer.id = 'robo-drawer';
  drawer.className = 'robo-drawer';
  drawer.setAttribute('aria-label', 'Assistant rapide Trace-Bot');
  drawer.innerHTML = `
    <div class="robo-drawer-head">
      <div>
        <strong><span class="dot live"></span>Trace-Bot · Assistant</strong>
        <small>Déplaçable partout sur votre écran</small>
      </div>
      <button type="button" class="icon-btn" id="robo-close" style="color:#fff" aria-label="Fermer">${icon('close')}</button>
    </div>
    <div class="robo-drawer-msgs" id="robo-msgs"></div>
    <div class="robo-drawer-chips" id="robo-chips"></div>
    <form class="robo-drawer-form" id="robo-form">
      <input name="q" maxlength="400" placeholder="Ex. : Synthèse des alertes…" required>
      <button class="button sm primary">Envoyer</button>
    </form>`;

  document.body.append(dock, drawer);
  setTimeout(() => dock.classList.remove('greet'), 3800);

  // Restore saved position if valid
  try {
    const saved = JSON.parse(localStorage.getItem(roboPosKey) || 'null');
    if (saved && typeof saved.x === 'number' && typeof saved.y === 'number') {
      applyRoboPos(saved.x, saved.y);
    }
  } catch {}

  function clampPos(x, y) {
    const maxX = Math.max(12, window.innerWidth - 92);
    const maxY = Math.max(12, window.innerHeight - 106);
    return { x: Math.min(maxX, Math.max(12, x)), y: Math.min(maxY, Math.max(12, y)) };
  }

  function applyRoboPos(x, y) {
    const p = clampPos(x, y);
    dock.style.left = p.x + 'px';
    dock.style.top = p.y + 'px';
    dock.style.right = 'auto';
    dock.style.bottom = 'auto';
    positionDrawer();
  }

  function positionDrawer() {
    if (!drawer.classList.contains('open')) return;
    const r = dock.getBoundingClientRect();
    const dw = Math.min(350, window.innerWidth * 0.9);
    const dh = drawer.offsetHeight || 360;
    let left = r.left + r.width / 2 > window.innerWidth / 2 ? r.right - dw : r.left;
    left = Math.min(window.innerWidth - dw - 12, Math.max(12, left));
    let top = r.top > dh + 20 ? r.top - dh - 12 : r.bottom + 12;
    top = Math.min(window.innerHeight - dh - 12, Math.max(12, top));
    drawer.style.left = left + 'px';
    drawer.style.top = top + 'px';
  }

  function renderRoboConversation() {
    const box = document.querySelector('#robo-msgs');
    const chips = document.querySelector('#robo-chips');
    if (!box || !chips) return;
    const topAcc = cachedStats?.top_accounts?.[0]?.account || 'C985934102';

    if (!user) {
      box.innerHTML = `<div class="message">Bonjour ! Je suis <strong>Trace-Bot</strong>. Connectez-vous avec un profil Analyste, Responsable ou Admin pour interroger les données PaySim en direct.</div>`;
      chips.innerHTML = `
        <button type="button" class="button sm" data-fill-email="analyst@scamtrace.test">Profil Analyste</button>
        <button type="button" class="button sm" data-fill-email="manager@scamtrace.test">Profil Responsable</button>`;
      return;
    }

    if (!roboMessages.length) {
      roboMessages.push({
        from: 'bot',
        text: user.role === 'admin'
          ? `Bonjour ${user.name} ! Depuis votre espace Admin, vous pouvez charger 5 000 lignes PaySim, ajuster le seuil d’alerte ou gérer les analystes.`
          : `Bonjour ${user.name} ! Posez-moi une question sur les ${intFmt.format(cachedStats?.alerts || 0)} alertes PaySim ou sur un compte comme ${topAcc}.`
      });
    }

    box.innerHTML = roboMessages.map(m => m.from === 'user'
      ? renderUserBubble(m.text)
      : (m.typing
          ? `<div class="message"><div class="msg-sender"><span class="dot live"></span>Trace-Bot · Gemini</div><div class="typing-dots"><i></i><i></i><i></i></div></div>`
          : renderBotBubble(m.text))
    ).join('');
    box.scrollTop = box.scrollHeight;

    chips.innerHTML = user.role === 'admin'
      ? `<button type="button" class="button sm" data-robo-nav="imports">Import PaySim</button>
         <button type="button" class="button sm" data-robo-nav="settings">Seuil & audit</button>`
      : `<button type="button" class="button sm" data-robo-ask="Synthèse des alertes avec comptes principaux">Synthèse</button>
         <button type="button" class="button sm" data-robo-ask="Analyse le compte ${esc(topAcc)}">${esc(topAcc)}</button>
         <button type="button" class="button sm" data-robo-nav="assistant">Plein écran →</button>`;
  }

  async function askTraceBot(question) {
    if (!question) return;
    roboMessages.push({ from: 'user', text: question }, { from: 'bot', typing: true, text: '' });
    renderRoboConversation();
    positionDrawer();
    const popTyping = () => {
      const idx = roboMessages.findIndex(m => m.typing);
      if (idx !== -1) roboMessages.splice(idx, 1);
    };
    if (!user) {
      popTyping();
      roboMessages.push({ from: 'bot', text: 'Connectez-vous d’abord pour interroger la base SQLite de votre agence.' });
      renderRoboConversation();
      return;
    }
    if (user.role === 'admin') {
      const s = cachedStats || await api('dashboard');
      popTyping();
      roboMessages.push({ from: 'bot', text: `Agence **${user.agency}** : **${intFmt.format(s.transactions)}** transactions chargées, **${intFmt.format(s.alerts)}** alertes actives.` });
      renderRoboConversation();
      return;
    }
    try {
      const res = await api('assistant/messages', { method: 'POST', json: { question } });
      popTyping();
      roboMessages.push({ from: 'bot', text: res.answer });
    } catch (err) {
      popTyping();
      roboMessages.push({ from: 'bot', text: err.message });
    }
    renderRoboConversation();
    positionDrawer();
  }

  // Pointer drag + velocity tilt + click detection
  let dragState = null;
  const tiltGroup = dock.querySelector('#robo-tilt-group');

  dock.addEventListener('pointerdown', e => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const rect = dock.getBoundingClientRect();
    dragState = {
      id: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origX: rect.left,
      origY: rect.top,
      lastX: e.clientX,
      moved: false
    };
    dock.setPointerCapture(e.pointerId);
    dock.classList.add('is-dragging');
  });

  dock.addEventListener('pointermove', e => {
    if (!dragState || e.pointerId !== dragState.id) return;
    const dx = e.clientX - dragState.startX;
    const dy = e.clientY - dragState.startY;
    if (Math.hypot(dx, dy) > 6) dragState.moved = true;
    if (dragState.moved) {
      const vx = Math.max(-14, Math.min(14, (e.clientX - dragState.lastX) * 0.85));
      dragState.lastX = e.clientX;
      if (tiltGroup) tiltGroup.style.transform = `rotate(${vx.toFixed(1)}deg)`;
      applyRoboPos(dragState.origX + dx, dragState.origY + dy);
    }
  });

  function finishDrag(e) {
    if (!dragState || e.pointerId !== dragState.id) return;
    const wasMoved = dragState.moved;
    dock.classList.remove('is-dragging');
    if (tiltGroup) tiltGroup.style.transform = '';
    if (wasMoved) {
      const r = dock.getBoundingClientRect();
      localStorage.setItem(roboPosKey, JSON.stringify({ x: Math.round(r.left), y: Math.round(r.top) }));
    } else {
      const open = !drawer.classList.contains('open');
      drawer.classList.toggle('open', open);
      dock.classList.toggle('drawer-open', open);
      if (open) {
        renderRoboConversation();
        positionDrawer();
        drawer.querySelector('input')?.focus();
      }
    }
    dragState = null;
  }

  dock.addEventListener('pointerup', finishDrag);
  dock.addEventListener('pointercancel', finishDrag);

  window.addEventListener('resize', () => {
    if (dock.style.left) {
      const r = dock.getBoundingClientRect();
      applyRoboPos(r.left, r.top);
    }
  });

  drawer.querySelector('#robo-close').addEventListener('click', () => {
    drawer.classList.remove('open');
    dock.classList.remove('drawer-open');
  });

  drawer.querySelector('#robo-form').addEventListener('submit', async e => {
    e.preventDefault();
    const inp = e.target.elements.q;
    const q = inp.value.trim();
    if (!q) return;
    inp.value = '';
    await askTraceBot(q);
  });

  drawer.addEventListener('click', async e => {
    const askBtn = e.target.closest('[data-robo-ask]');
    if (askBtn) { await askTraceBot(askBtn.dataset.roboAsk); return; }
    const navBtn = e.target.closest('[data-robo-nav]');
    if (navBtn) {
      drawer.classList.remove('open');
      dock.classList.remove('drawer-open');
      location.hash = navBtn.dataset.roboNav;
    }
  });
}

// Global cursor reactivity: card spotlight (--mx, --my) + TRACE-BOT eye tracking!
document.addEventListener('pointermove', e => {
  const card = e.target.closest?.('.kpi-card, .panel');
  if (card) {
    const r = card.getBoundingClientRect();
    card.style.setProperty('--mx', `${(e.clientX - r.left).toFixed(0)}px`);
    card.style.setProperty('--my', `${(e.clientY - r.top).toFixed(0)}px`);
  }
  const pupils = document.querySelector('#robo-pupils');
  const dock = document.querySelector('#robo-dock');
  if (pupils && dock) {
    const r = dock.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + 34;
    const ang = Math.atan2(e.clientY - cy, e.clientX - cx);
    const dist = Math.min(1, Math.hypot(e.clientX - cx, e.clientY - cy) / 260);
    const ox = (Math.cos(ang) * 3.2 * dist).toFixed(2);
    const oy = (Math.sin(ang) * 2.1 * dist).toFixed(2);
    pupils.setAttribute('transform', `translate(${ox}, ${oy})`);
  }
}, { passive: true });

async function render() {
  if (!user) return;
  const version = ++revision;
  const route = allowed().includes(location.hash.slice(1)) ? location.hash.slice(1) : 'dashboard';
  if (!cachedStats) cachedStats = await api('dashboard').catch(() => null);
  frame(route);
  try {
    const html = await content(route);
    if (version === revision) {
      document.querySelector('#content').innerHTML = html;
      activateScreenChoreography();
      bindReactiveChart();
      const msgBox = document.querySelector('#messages');
      if (msgBox) {
        window.scrollTo(0, 0);
        msgBox.scrollTop = msgBox.scrollHeight;
        document.querySelector('#ask input[name="question"]')?.focus();
        if (pendingAssistantPrompt) {
          const nextQ = pendingAssistantPrompt;
          pendingAssistantPrompt = '';
          sendAssistantPrompt(nextQ);
        }
      }
    }
  } catch (error) {
    if (version === revision) {
      document.querySelector('#content').innerHTML = `<div class="info-block" style="color:var(--neg)">${esc(error.message)}</div><button type="button" id="retry" class="button" style="margin-top:12px">Réessayer</button>`;
    }
  }
}

function openCommandPalette() {
  if (!user) return;
  dialog.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px">
      <h2>Recherche & navigation rapide</h2>
      <button type="button" class="icon-btn" id="close" aria-label="Fermer">${icon('close')}</button>
    </div>
    <form id="cmd-search" style="margin-bottom:16px">
      <label class="search">${icon('search')}<input name="q" placeholder="Rechercher un compte (ex. C985934102) ou transaction PS-…" autofocus></label>
    </form>
    <div class="ranked-list">
      ${allowed().map(id => `<button type="button" class="ranked-item" data-cmd-route="${id}">
        <div class="ranked-top"><span class="ranked-name">${icon(navMeta[id][1])}${navMeta[id][0]}</span><span class="ranked-nums">Aller →</span></div>
      </button>`).join('')}
    </div>`;
  if (!dialog.open) dialog.showModal();
}

function transitions(status) {
  const manager = user.role === 'manager';
  return {
    NOUVELLE: ['EN_COURS'],
    EN_COURS: ['EN_COURS', 'REJETEE', ...(manager ? ['CONFIRMEE'] : [])],
    CONFIRMEE: manager ? ['CLOTUREE'] : [],
    REJETEE: manager ? ['CLOTUREE'] : [],
    CLOTUREE: []
  }[status] || [];
}

async function openCase(id) {
  const version = revision;
  const [record, history] = await Promise.all([api('alerts/' + id), api('alerts/' + id + '/history')]);
  const tx = await api('transactions/' + encodeURIComponent(record.transaction_id));
  if (version !== revision || !user) return;
  const choices = transitions(record.status);
  dialog.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center">
      <div><h2>Dossier #${Number(id)}</h2><p class="subtitle mono">${esc(shortId(tx.id))}</p></div>
      <button type="button" class="icon-btn" id="close" aria-label="Fermer">${icon('close')}</button>
    </div>
    <div class="detail-grid">
      <div><small>Montant</small><strong class="mono">${currency.format(tx.amount)}</strong></div>
      <div><small>Score & statut</small><div style="display:flex;gap:12px;align-items:center">${scoreCell(record.score, record.risk)} ${dotLabel(record.status, states[record.status])}</div></div>
      <div><small>Canal</small>${dotLabel(tx.type, tx.type)}</div>
      <div><small>Date (UTC)</small><span class="mono">${esc(fmtDate(tx.date))}</span></div>
      <div><small>Émetteur</small>${copyableId(tx.source, tx.source)}</div>
      <div><small>Bénéficiaire</small>${copyableId(tx.target, tx.target)}</div>
    </div>
    <div class="info-block"><strong>Motifs :</strong> ${(record.reasons || []).map(esc).join(' · ') || 'Signalement automatique'}</div>
    <div class="actions" style="margin:16px 0">
      <button type="button" class="button sm" data-graph="${esc(tx.source)}">${icon('graph')}Graphe émetteur</button>
      <button type="button" class="button sm" data-graph="${esc(tx.target)}">${icon('graph')}Graphe bénéficiaire</button>
    </div>
    <h3>Historique</h3>
    <ol class="timeline" style="padding-left:0;margin:8px 0">${history.map(h => `<li style="padding:6px 0;border-bottom:1px solid var(--hairline)">${dotLabel(h.status, states[h.status])} <span class="mono" style="font-size:11px;color:var(--text-3)">${esc(h.created)} UTC</span><div style="margin-top:4px">${esc(h.observation)}</div></li>`).join('')}</ol>
    ${choices.length ? `<form id="decision" data-id="${id}" data-status="${record.status}" style="margin-top:16px">
      <label class="field">Décision<select name="status">${choices.map(s => `<option value="${s}">${states[s]}</option>`).join('')}</select></label>
      <label class="field">Observation<textarea name="observation" required maxlength="1500" rows="3"></textarea></label>
      <p class="form-error" role="alert"></p>
      <button class="button primary">Enregistrer la décision</button>
    </form>` : ''}`;
  if (!dialog.open) dialog.showModal();
}

async function importData(file) {
  if (!file || !file.size) throw Error('Sélectionnez un fichier CSV');
  if (file.size > 5 * 1024 * 1024) throw Error('Fichier > 5 Mo : utilisez le chargement PaySim serveur');
  const result = await api('imports', { method: 'POST', file });
  cachedStats = null;
  await render();
  message(`${result.inserted} transaction(s) importée(s), ${result.duplicates} doublon(s)`);
}

document.addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    openCommandPalette();
  }
});

document.addEventListener('change', event => {
  if (event.target.id === 'top-account') {
    selectedAccount = event.target.value;
    render();
  }
});

document.addEventListener('submit', async event => {
  event.preventDefault();
  const form = event.target;
  if (form.id === 'robo-form') return;
  if (form.id === 'ask') {
    const q = (new FormData(form).get('question') || '').trim();
    if (q) await sendAssistantPrompt(q);
    return;
  }
  if (form.id === 'cmd-search') {
    const q = (new FormData(form).get('q') || '').trim();
    dialog.close();
    if (q) { txQuery = q; page = 1; location.hash = 'transactions'; render(); }
    return;
  }
  const button = form.querySelector('button:not([type="button"])');
  if (!button || button.disabled) return;
  const origHtml = button.innerHTML;
  button.disabled = true;
  button.innerHTML = `<span class="btn-spinner"></span>${button.textContent}`;
  const data = Object.fromEntries(new FormData(form));
  try {
    if (form.id === 'login') {
      const result = await api('auth/login', { method: 'POST', json: data, anonymous: true });
      token = result.access_token;
      sessionStorage.setItem(sessionKey, token);
      user = await api('auth/me');
      cachedStats = null;
      roboMessages = [];
      await render();
    } else if (form.id === 'forgot') {
      const email = (data.email || '').trim();
      form.querySelector('.form-error').textContent = '';
      form.querySelector('.form-success').textContent = `Si un compte actif correspond à ${email}, un lien de réinitialisation a été envoyé.`;
    } else if (form.id === 'tx-filter') {
      txQuery = (data.q || '').trim();
      txRisk = data.risk || '';
      page = 1;
      await render();
    } else if (form.id === 'graph-select') {
      selectedAccount = (data.account || data.preset || '').trim();
      await render();
    } else if (form.id === 'import') {
      await importData(data.csv);
    } else if (form.id === 'decision') {
      await api('alerts/' + form.dataset.id, { method: 'PATCH', json: { ...data, expected_status: form.dataset.status } });
      dialog.close();
      cachedStats = null;
      await render();
      message('Décision enregistrée');
    } else if (form.id === 'new-user') {
      await api('users', { method: 'POST', json: data });
      await render();
      message('Compte créé');
    } else if (form.id === 'settings-form') {
      await api('settings', { method: 'PATCH', json: { threshold: Number(data.threshold) } });
      await render();
      message('Seuil mis à jour');
    } else if (form.id === 'ask') {
      await api('assistant/messages', { method: 'POST', json: data });
      await render();
    }
  } catch (error) {
    const errorBox = form.querySelector('.form-error');
    if (errorBox && form.isConnected) errorBox.textContent = error.message;
    else message(error.message);
    if (form.id === 'decision' && error.status === 409) await openCase(form.dataset.id).catch(e => message(e.message));
  } finally {
    if (button.isConnected) {
      button.disabled = false;
      button.innerHTML = origHtml;
    }
  }
});

document.addEventListener('click', async event => {
  // Clickable entity / action buttons inside ANY chat message (both full Assistant & Trace-Bot drawer)
  const openTxBtn = event.target.closest('[data-open-tx]');
  if (openTxBtn) {
    await openTransactionFromChat(openTxBtn.dataset.openTx);
    return;
  }
  const accTxBtn = event.target.closest('[data-account-tx]');
  if (accTxBtn) {
    document.querySelector('#robo-drawer')?.classList.remove('open');
    document.querySelector('#robo-dock')?.classList.remove('drawer-open');
    txQuery = accTxBtn.dataset.accountTx;
    txType = '';
    txRisk = '';
    page = 1;
    if (location.hash === '#transactions') await render();
    else location.hash = 'transactions';
    return;
  }
  const navJumpBtn = event.target.closest('[data-nav-jump]');
  if (navJumpBtn) {
    document.querySelector('#robo-drawer')?.classList.remove('open');
    document.querySelector('#robo-dock')?.classList.remove('drawer-open');
    location.hash = navJumpBtn.dataset.navJump;
    return;
  }
  const graphJumpInDrawer = event.target.closest('#robo-drawer [data-graph], #robo-drawer [data-channel-jump]');
  if (graphJumpInDrawer) {
    document.querySelector('#robo-drawer')?.classList.remove('open');
    document.querySelector('#robo-dock')?.classList.remove('drawer-open');
  } else if (event.target.closest('#robo-dock') || event.target.closest('#robo-drawer')) {
    const fillBtn = event.target.closest('[data-fill-email]');
    if (fillBtn) {
      const inp = app.querySelector('#login input[name="email"]');
      if (inp) { inp.value = fillBtn.dataset.fillEmail; app.querySelector('#login input[name="password"]')?.focus(); }
    }
    return;
  }
  const themeBtn = event.target.closest('[data-theme-toggle]');
  if (themeBtn) { setTheme(theme === 'dark' ? 'light' : 'dark'); return; }
  if (event.target.closest('#pin-sidebar')) { toggleSidebarPin(); return; }

  const copyBtn = event.target.closest('[data-copy]');
  if (copyBtn) {
    const val = copyBtn.dataset.copy;
    navigator.clipboard?.writeText(val).catch(() => {});
    const prev = copyBtn.textContent;
    copyBtn.textContent = '✓ Copié';
    setTimeout(() => { if (copyBtn.isConnected) copyBtn.textContent = prev; }, 1100);
    return;
  }
  const modelSel = event.target.closest('[data-select-model]');
  if (modelSel) {
    selectedModelKey = modelSel.dataset.selectModel;
    const panel = document.querySelector('#model-studio-panel');
    if (panel && cachedModelsInfo) {
      panel.innerHTML = buildModelPerformanceSection(cachedModelsInfo);
    }
    return;
  }
  const nodeEl = event.target.closest('[data-account-node]');
  if (nodeEl) {
    selectedAccount = nodeEl.dataset.accountNode;
    if (location.hash === '#graph') await render();
    else location.hash = 'graph';
    return;
  }
  const button = event.target.closest('button');
  if (!button || (button.type === 'submit' && button.form)) return;

  if (button.id === 'menu') { document.querySelector('#sidebar')?.classList.toggle('open'); return; }
  if (button.id === 'open-cmd') { openCommandPalette(); return; }
  if (button.dataset.cmdRoute) { dialog.close(); location.hash = button.dataset.cmdRoute; return; }
  if (button.dataset.fillEmail) {
    const inp = app.querySelector('#login input[name="email"]');
    if (inp) { inp.value = button.dataset.fillEmail; app.querySelector('#login input[name="password"]')?.focus(); }
    return;
  }
  if (button.dataset.chartMetric) {
    chartMetric = button.dataset.chartMetric;
    const panel = document.querySelector('#main-chart-panel');
    if (panel && cachedStats) {
      panel.innerHTML = buildMultiSeriesChart(cachedStats);
      activateScreenChoreography();
      bindReactiveChart();
    }
    return;
  }
  if (button.dataset.toggleSeries) {
    const k = button.dataset.toggleSeries;
    if (hiddenSeries.has(k) && hiddenSeries.size < SERIES_META.length - 1) hiddenSeries.delete(k);
    else if (!hiddenSeries.has(k) && hiddenSeries.size < SERIES_META.length - 1) hiddenSeries.add(k);
    else hiddenSeries.delete(k);
    const panel = document.querySelector('#main-chart-panel');
    if (panel && cachedStats) {
      panel.innerHTML = buildMultiSeriesChart(cachedStats);
      activateScreenChoreography();
      bindReactiveChart();
    }
    return;
  }
  if (button.dataset.typeFilter !== undefined) {
    txType = button.dataset.typeFilter;
    page = 1;
    await render();
    return;
  }
  if (button.dataset.channelJump) {
    txType = button.dataset.channelJump;
    page = 1;
    if (location.hash === '#transactions') await render();
    else location.hash = 'transactions';
    return;
  }
  if (button.dataset.riskJump) {
    txRisk = button.dataset.riskJump;
    page = 1;
    if (location.hash === '#transactions') await render();
    else location.hash = 'transactions';
    return;
  }
  if (button.dataset.graphMode) {
    graphRiskOnly = button.dataset.graphMode === 'risk';
    await render();
    return;
  }

  const origHtml = button.innerHTML;
  button.disabled = true;
  try {
    if (button.id === 'forgot-password') forgotPasswordScreen(app.querySelector('#login input[name="email"]')?.value || '');
    else if (button.id === 'back-login') loginScreen(app.querySelector('#forgot input[name="email"]')?.value || '');
    else if (button.id === 'export-btn') downloadCsv(lastExportRows, 'scamtrace-export.csv');
    else if (button.id === 'reset-filter') { txQuery = ''; txRisk = ''; txType = ''; page = 1; await render(); }
    else if (button.dataset.alertStatus !== undefined) { alertStatusFilter = button.dataset.alertStatus; page = 1; await render(); }
    else if (button.dataset.suggest) {
      await sendAssistantPrompt(button.dataset.suggest);
    } else if (button.dataset.askAccount) {
      pendingAssistantPrompt = 'Analyse le profil de risque du compte ' + button.dataset.askAccount;
      if (location.hash === '#assistant') await render();
      else location.hash = 'assistant';
    } else if (button.dataset.toggleUser) {
      await api('users/' + button.dataset.toggleUser, {
        method: 'PATCH',
        json: { role: button.dataset.role, active: button.dataset.active === '1' }
      });
      await render();
      message('Utilisateur mis à jour');
    } else if (button.dataset.graph) {
      selectedAccount = button.dataset.graph;
      dialog.close();
      if (location.hash === '#graph') await render();
      else location.hash = 'graph';
    } else if (button.dataset.case) await openCase(button.dataset.case);
    else if (button.dataset.page) { page += Number(button.dataset.page); await render(); }
    else if (button.id === 'close') dialog.close();
    else if (button.id === 'retry') await render();
    else if (button.id === 'logout') { await api('auth/logout', { method: 'POST' }); signOutLocal(); }
    else if (button.id === 'sample') await importData(new Blob([sample], { type: 'text/csv' }));
    else if (button.id === 'load-paysim') {
      button.innerHTML = `<span class="btn-spinner"></span>Analyse PaySim…`;
      const result = await api('imports/paysim-local?limit=5000', { method: 'POST' });
      cachedStats = null;
      await render();
      message(`${result.inserted} ajoutée(s), ${result.alerts_created} alerte(s)`);
    } else if (button.id === 'detect') {
      button.innerHTML = `<span class="btn-spinner"></span>Détection…`;
      const result = await api('detections', { method: 'POST' });
      cachedStats = null;
      await render();
      message(`${result.analyzed} analysée(s), ${result.alerts_created} alerte(s)`);
    }
  } catch (error) {
    message(error.message);
  } finally {
    if (button.isConnected) {
      button.disabled = false;
      button.innerHTML = origHtml;
    }
  }
});

window.addEventListener('hashchange', () => {
  page = 1;
  dialog.close();
  document.querySelector('#sidebar')?.classList.remove('open');
  render();
  window.scrollTo(0, 0);
});

mountTraceBot();

if (token) {
  try { user = await api('auth/me'); await render(); }
  catch (error) { loginScreen(); message(error.message); }
} else loginScreen();
