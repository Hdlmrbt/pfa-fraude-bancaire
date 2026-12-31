export const THEME_KEY = 'scamtrace.theme.navy';
export const PIN_KEY = 'scamtrace.pinned';
export const ROBO_POS_KEY = 'scamtrace.robopos';

export const PATHS = {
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
  pin: 'M9 4v6l-2 4v2h10v-2l-2-4V4M12 16v5M8 4h8',
  cpu: 'M9 3v2m6-2v2M9 19v2m6-2v2M3 9h2m-2 6h2m14-6h2m-2 6h2M7 5h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zm2.5 4.5h5v5h-5z'
};

export const SERIES_META = [
  { key: 'CASH_OUT', label: 'Cash out', color: 'var(--s-cashout)' },
  { key: 'PAYMENT', label: 'Payment', color: 'var(--s-payment)' },
  { key: 'CASH_IN', label: 'Cash in', color: 'var(--s-cashin)' },
  { key: 'TRANSFER', label: 'Transfer', color: 'var(--s-transfer)' },
  { key: 'DEBIT', label: 'Debit', color: 'var(--s-debit)' }
];

export const ROLE_NAMES = {
  admin: 'Administrateur',
  analyst: 'Analyste',
  manager: 'Responsable d’agence'
};

export const STATES = {
  NOUVELLE: 'Nouvelle',
  EN_COURS: 'En cours',
  CONFIRMEE: 'Confirmée',
  REJETEE: 'Rejetée',
  CLOTUREE: 'Clôturée'
};

export const NAV_META = {
  dashboard: ['Vue d’ensemble', 'dashboard'],
  models: ['Modèle IA', 'cpu'],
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

export function allowedRoutes(role) {
  if (role === 'admin') return ['dashboard', 'models', 'imports', 'users', 'settings'];
  const list = ['dashboard', 'models', 'alerts', 'transactions', 'graph', 'temporal', 'assistant', 'notifications'];
  if (role === 'manager') list.push('reports');
  return list;
}

export const SAMPLE_CSV = [
  'id,source,target,amount,type,date',
  'TX-1,A,H,100,TRANSFER,2026-01-01T09:01:00Z',
  'TX-2,B,H,200,TRANSFER,2026-01-01T09:02:00Z',
  'TX-3,H,X,60000,TRANSFER,2026-01-01T09:03:00Z'
].join('\n');

export const currency = new Intl.NumberFormat('fr-MA', {
  style: 'currency',
  currency: 'MAD',
  maximumFractionDigits: 0
});

export const intFmt = new Intl.NumberFormat('fr-FR');

export function shortId(value) {
  const s = String(value ?? '');
  return s.length > 16 ? s.slice(0, 9) + '…' + s.slice(-4) : s;
}

export function fmtDate(value) {
  return String(value ?? '').slice(0, 16).replace('T', ' ');
}

export function smoothBezier(pts) {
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

export function downloadCsv(rows, filename, onMessage) {
  if (!rows || !rows.length) {
    onMessage?.('Aucune ligne à exporter');
    return;
  }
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

export const MODEL_CATALOG = {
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

export const SHAP_LABELS_FR = {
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
