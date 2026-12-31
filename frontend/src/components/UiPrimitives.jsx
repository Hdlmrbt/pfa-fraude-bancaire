import { useEffect, useRef, useState } from 'react';
import { PATHS, STATES, currency, intFmt, shortId } from '../constants';

export function Icon({ name }) {
  return (
    <svg
      className="ui-icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={PATHS[name] || PATHS.shield} />
    </svg>
  );
}

export function BrandCoins() {
  return (
    <svg className="brand-coins" width="28" height="28" viewBox="-2 -8 68 80" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <g className="coin-layer coin-bottom">
        <path d="M7 35C7 32.3478 9.63392 29.8043 14.3223 27.9289C19.0107 26.0536 25.3696 25 32 25C38.6304 25 44.9893 26.0536 49.6777 27.9289C54.3661 29.8043 57 32.3478 57 35V42C57 44.6522 54.3661 47.1957 49.6777 49.0711C44.9893 50.9464 38.6304 52 32 52C25.3696 52 19.0107 50.9464 14.3223 49.0711C9.63392 47.1957 7 44.6522 7 42V35Z" fill="#244de2" strokeWidth="2" strokeLinejoin="round" stroke="#182f91" />
        <path d="M13 43V47M22 45V50M32 46V50M42 45V50M51 43V47" strokeWidth="1.5" strokeLinecap="round" stroke="#193ab7" />
      </g>
      <g className="coin-layer coin-middle">
        <path d="M7 28C7 25.3478 9.63392 22.8043 14.3223 20.9289C19.0107 19.0536 25.3696 18 32 18C38.6304 18 44.9893 19.0536 49.6777 20.9289C54.3661 22.8043 57 25.3478 57 28V35C57 37.6522 54.3661 40.1957 49.6777 42.0711C44.9893 43.9464 38.6304 45 32 45C25.3696 45 19.0107 43.9464 14.3223 42.0711C9.63392 40.1957 7 37.6522 7 35V28Z" fill="#7295ff" strokeWidth="2" strokeLinejoin="round" stroke="#182f91" />
        <path d="M13 36V40M22 38V43M32 39V43M42 38V43M51 36V40" strokeWidth="1.5" strokeLinecap="round" stroke="#193ab7" />
      </g>
      <g className="coin-layer coin-top">
        <path d="M7 20C7 17.3478 9.63392 14.8043 14.3223 12.9289C19.0107 11.0536 25.3696 10 32 10C38.6304 10 44.9893 11.0536 49.6777 12.9289C54.3661 14.8043 57 17.3478 57 20V28C57 30.6522 54.3661 33.1957 49.6777 35.0711C44.9893 36.9464 38.6304 38 32 38C25.3696 38 19.0107 36.9464 14.3223 35.0711C9.63392 33.1957 7 30.6522 7 28V20Z" fill="#7295ff" strokeWidth="2" strokeLinejoin="round" stroke="#182f91" />
        <path d="M13 28V33M22 31V36M32 32V36M42 31V36M51 28V33" strokeWidth="1.5" strokeLinecap="round" stroke="#193ab7" />
        <path d="M32 30C45.8071 30 57 25.5228 57 20C57 14.4772 45.8071 10 32 10C18.1929 10 7 14.4772 7 20C7 25.5228 18.1929 30 32 30Z" fill="#edf1ff" strokeWidth="2" stroke="#182f91" />
        <path d="M32 26.5C43.0457 26.5 52 23.5899 52 20C52 16.4101 43.0457 13.5 32 13.5C20.9543 13.5 12 16.4101 12 20C12 23.5899 20.9543 26.5 32 26.5Z" fill="#edf1ff" strokeWidth="1.5" stroke="#244de2" />
      </g>
    </svg>
  );
}

export function BrandFull() {
  return (
    <a className="brand" href="#dashboard">
      <BrandCoins />
      <span>ScamTrace</span>
    </a>
  );
}

export function BrandRail() {
  return (
    <a className="brand" href="#dashboard" title="ScamTrace">
      <BrandCoins />
      <span className="rail-text">ScamTrace</span>
    </a>
  );
}

export function PageHeading({ title, contextMuted = '', sub = '', children }) {
  return (
    <div className="page-heading alive-item" style={{ '--stagger': 0 }}>
      <div className="page-title-wrap">
        <h1>
          {title}
          {contextMuted ? <> <span className="muted-context">{contextMuted}</span></> : null}
        </h1>
        {sub ? <p className="subtitle">{sub}</p> : null}
      </div>
      {children ? <div className="actions">{children}</div> : null}
    </div>
  );
}

export function CopyableId({ full, display }) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef(null);

  const handleCopy = () => {
    navigator.clipboard?.writeText(String(full ?? '')).catch(() => {});
    setCopied(true);
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setCopied(false), 1100);
  };

  useEffect(() => () => clearTimeout(timerRef.current), []);

  return (
    <button type="button" className="copy-id" onClick={handleCopy} title={`Copier ${full}`}>
      {copied ? '✓ Copié' : (display || shortId(full))}
    </button>
  );
}

export function DotLabel({ cls, text }) {
  return (
    <span className="status-inline">
      <span className={`dot ${cls || ''}`} />
      <span>{text}</span>
    </span>
  );
}

export function TrustRiskPill({ level }) {
  if (level === 'ELEVE') return <span className="trust-pill fraud">Fraude</span>;
  if (level === 'MODERE') return <span className="trust-pill warn">Suspect</span>;
  if (level === 'FAIBLE') return <span className="trust-pill safe">Sûr</span>;
  return <span className="mono">En attente</span>;
}

export function TrustStatusPill({ status }) {
  const label = STATES[status] || status;
  if (status === 'NOUVELLE' || status === 'CONFIRMEE') {
    return <span className="trust-pill fraud">{label}</span>;
  }
  if (status === 'EN_COURS') {
    return <span className="trust-pill warn">{label}</span>;
  }
  return <span className="trust-pill safe">{label}</span>;
}

export function ScoreCell({ score, level }) {
  if (score === null || score === undefined) return <span className="mono">En attente</span>;
  const lvl = level || (score >= 75 ? 'ELEVE' : score >= 35 ? 'MODERE' : 'FAIBLE');
  return (
    <div className="score-inline">
      <span className="score-bar">
        <i className={lvl} style={{ width: `${Math.min(100, Math.max(4, Number(score)))}%` }} />
      </span>
      <span>{score}</span>
    </div>
  );
}

export function Pager({ page, count, onPage }) {
  return (
    <div className="table-footer">
      <span className="mono">Page {page} · {count} ligne(s)</span>
      <div className="actions">
        <button type="button" className="button sm" disabled={page <= 1} onClick={() => onPage(-1)}>
          Précédent
        </button>
        <button type="button" className="button sm" disabled={count < 100} onClick={() => onPage(1)}>
          Suivant
        </button>
      </div>
    </div>
  );
}

function AnimatedNumber({ target, isCurrency = false }) {
  const [val, setVal] = useState(0);

  useEffect(() => {
    const num = Number(target || 0);
    if (!num) {
      setVal(0);
      return;
    }
    let rafId;
    const start = performance.now();
    const dur = 480;
    const tick = now => {
      const t = Math.min(1, (now - start) / dur);
      const eased = 1 - Math.pow(1 - t, 3);
      setVal(Math.round(num * eased));
      if (t < 1) rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [target]);

  return <>{isCurrency ? currency.format(val) : intFmt.format(val)}</>;
}

export function KpiSection({ stats, agency }) {
  const d = stats || {};
  const total = d.transactions || 0;
  const analyzed = d.analyzed || 0;
  const alerts = d.alerts || 0;
  const flagged = Math.round(d.flagged_amount || 0);
  const pct = total ? ((alerts / total) * 100).toFixed(1) : '0.0';
  const pending = (d.by_status || []).find(s => s.status === 'NOUVELLE')?.count || 0;

  return (
    <div className="kpi-row">
      <div className="kpi-card alive-item" style={{ '--stagger': 1 }}>
        <div className="kpi-body">
          <span className="kpi-label">Volume signalé</span>
          <strong className="kpi-value"><AnimatedNumber target={flagged} isCurrency /></strong>
          <span className="kpi-delta"><span className="neg">{pct}%</span> des opérations PaySim</span>
        </div>
        <div className="ledger-card-obj" aria-hidden="true">
          <div className="ledger-card-top"><div className="ledger-chip" /><span className="dot live" /></div>
          <div className="ledger-card-num">AG-{agency} · {String(alerts).padStart(4, '0')}</div>
        </div>
      </div>

      <div className="kpi-card alive-item" style={{ '--stagger': 2 }}>
        <div className="kpi-body">
          <span className="kpi-label">Transactions importées</span>
          <strong className="kpi-value"><AnimatedNumber target={total} /></strong>
          <span className="kpi-delta">
            <span className="pos">{total ? Math.round((analyzed / total) * 100) : 0}%</span> analysées par règles
          </span>
        </div>
      </div>

      <div className="kpi-card alive-item" style={{ '--stagger': 3 }}>
        <div className="kpi-body">
          <span className="kpi-label">Alertes générées</span>
          <strong className="kpi-value"><AnimatedNumber target={alerts} /></strong>
          <span className="kpi-delta">Seuil risque ≥ 75</span>
        </div>
      </div>

      <div className="kpi-card alive-item" style={{ '--stagger': 4 }}>
        <div className="kpi-body">
          <span className="kpi-label">Nouvelles à qualifier</span>
          <strong className="kpi-value"><AnimatedNumber target={pending} /></strong>
          <span className="kpi-delta">{alerts - pending} déjà prises en charge</span>
        </div>
      </div>
    </div>
  );
}
