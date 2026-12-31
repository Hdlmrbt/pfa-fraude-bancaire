import { useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../api';
import { currency, intFmt } from '../constants';
import { TxTable } from './Tables';
import { Icon, PageHeading } from './UiPrimitives';

export function NetworkGraphView({ user, selectedAccount, onSelectAccount, onAskAccount }) {
  const [topAccounts, setTopAccounts] = useState([]);
  const [graph, setGraph] = useState(null);
  const [riskOnly, setRiskOnly] = useState(false);
  const [accountInput, setAccountInput] = useState(selectedAccount || '');
  const [hoveredPeer, setHoveredPeer] = useState(null);
  const [error, setError] = useState('');
  const stageRef = useRef(null);

  useEffect(() => {
    let active = true;
    api('accounts')
      .then(rows => {
        if (!active) return;
        setTopAccounts(rows);
        if (!selectedAccount && rows.length) {
          onSelectAccount(rows[0].number);
        }
      })
      .catch(err => {
        if (active) setError(err.message);
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    setAccountInput(selectedAccount || '');
    if (!selectedAccount) return;
    let active = true;
    setError('');
    api(`accounts/${encodeURIComponent(selectedAccount)}/graph`)
      .then(res => {
        if (active) setGraph(res);
      })
      .catch(err => {
        if (active) setError(err.message);
      });
    return () => { active = false; };
  }, [selectedAccount]);

  const edges = graph?.edges || [];
  const incoming = edges.filter(t => t.target === selectedAccount).reduce((s, t) => s + t.amount, 0);
  const outgoing = edges.filter(t => t.source === selectedAccount).reduce((s, t) => s + t.amount, 0);
  const flagged = edges.filter(t => (t.score || 0) >= 75).length;

  const nodesLayout = useMemo(() => {
    if (!selectedAccount) return [];
    const peerMap = new Map();
    for (const tx of edges) {
      if (riskOnly && (tx.score || 0) < 75) continue;
      const peer = tx.source === selectedAccount ? tx.target : tx.source;
      if (peer && peer !== selectedAccount) {
        const cur = peerMap.get(peer) || { count: 0, maxScore: 0, volume: 0 };
        cur.count += 1;
        cur.volume += tx.amount || 0;
        cur.maxScore = Math.max(cur.maxScore, tx.score || 0);
        peerMap.set(peer, cur);
      }
    }
    const peers = [...peerMap.entries()].sort((a, b) => b[1].count - a[1].count).slice(0, 12);
    const cx = 360, cy = 200;
    return peers.map(([id, meta], i) => {
      const angle = (i * Math.PI * 2) / Math.max(peers.length, 1) - Math.PI / 2;
      return {
        id,
        ...meta,
        x: cx + Math.cos(angle) * 235,
        y: cy + Math.sin(angle) * 145
      };
    });
  }, [selectedAccount, edges, riskOnly]);

  const handleSubmit = e => {
    e.preventDefault();
    const target = accountInput.trim();
    if (target) onSelectAccount(target);
  };

  const handleNodeHover = (e, node) => {
    const r = stageRef.current?.getBoundingClientRect();
    const left = r ? Math.min(r.width - 216, Math.max(12, e.clientX - r.left + 12)) : 16;
    const top = r ? Math.max(12, e.clientY - r.top - 24) : 16;
    setHoveredPeer({ ...node, left, top });
  };

  if (error) {
    return (
      <>
        <PageHeading title="Graphe réseau" contextMuted={selectedAccount} />
        <div className="info-block" style={{ color: 'var(--neg)' }}>{error}</div>
      </>
    );
  }

  if (!selectedAccount && !topAccounts.length) {
    return (
      <>
        <PageHeading title="Graphe réseau" />
        <section className="panel alive-item"><p className="subtitle" style={{ padding: 24 }}>Aucun compte disponible</p></section>
      </>
    );
  }

  const cx = 360, cy = 200;

  return (
    <>
      <PageHeading title="Graphe réseau" contextMuted={selectedAccount}>
        <div className="seg">
          <button type="button" className={!riskOnly ? 'active' : ''} onClick={() => setRiskOnly(false)}>
            Tous les liens
          </button>
          <button type="button" className={riskOnly ? 'active' : ''} onClick={() => setRiskOnly(true)}>
            Risque ≥ 75
          </button>
        </div>
      </PageHeading>

      <form onSubmit={handleSubmit} className="toolbar alive-item" style={{ '--stagger': 1 }}>
        <select
          aria-label="Comptes actifs"
          value={topAccounts.some(a => a.number === selectedAccount) ? selectedAccount : ''}
          onChange={e => onSelectAccount(e.target.value)}
        >
          {topAccounts.map(a => (
            <option key={a.number} value={a.number}>
              {a.number} ({a.operations} op.)
            </option>
          ))}
        </select>
        <label className="search">
          <Icon name="search" />
          <input
            value={accountInput}
            onChange={e => setAccountInput(e.target.value)}
            placeholder="Numéro de compte…"
          />
        </label>
        <button className="button primary" type="submit">Explorer</button>
      </form>

      <div className="main-split">
        <section className="panel alive-item" style={{ '--stagger': 2 }}>
          <div className="panel-header">
            <div>
              <h2>Topologie directe</h2>
              <p className="subtitle">Survolez un nœud pour inspecter les montants · cliquez pour pivoter</p>
            </div>
            <button type="button" className="button sm" onClick={() => onAskAccount(selectedAccount)}>
              <Icon name="chat" />Interroger l’assistant
            </button>
          </div>
          <div className="graph-stage" id="graph-stage" ref={stageRef}>
            <svg
              className={`graph-svg ${hoveredPeer ? 'node-hover' : ''}`}
              id="network-svg"
              viewBox="0 0 720 400"
              role="img"
              aria-label={`Graphe relationnel ${selectedAccount}`}
            >
              {nodesLayout.map(n => {
                const high = n.maxScore >= 75;
                const isHov = hoveredPeer?.id === n.id;
                return (
                  <g key={`edge-${n.id}`} className={`graph-edge ${isHov ? 'hovered' : ''}`}>
                    <line
                      x1={cx}
                      y1={cy}
                      x2={n.x}
                      y2={n.y}
                      stroke={high ? 'var(--s-cashout)' : 'var(--hairline-strong)'}
                      strokeWidth={high ? 2 : 1.25}
                      strokeDasharray={high ? undefined : '4 4'}
                    />
                    <text x={(cx + n.x) / 2} y={(cy + n.y) / 2 - 6} textAnchor="middle">
                      {n.count} op.
                    </text>
                  </g>
                );
              })}

              {nodesLayout.map(n => {
                const high = n.maxScore >= 75;
                const isHov = hoveredPeer?.id === n.id;
                return (
                  <g
                    key={`node-${n.id}`}
                    className={`graph-node ${isHov ? 'hovered' : ''}`}
                    onMouseEnter={e => handleNodeHover(e, n)}
                    onMouseLeave={() => setHoveredPeer(null)}
                    onClick={() => { setHoveredPeer(null); onSelectAccount(n.id); }}
                  >
                    <circle
                      cx={n.x}
                      cy={n.y}
                      r="20"
                      fill="var(--bg-card)"
                      stroke={high ? 'var(--s-cashout)' : 'var(--hairline-strong)'}
                      strokeWidth={high ? 2 : 1.5}
                    />
                    <circle
                      cx={n.x}
                      cy={n.y}
                      r="4"
                      fill={high ? 'var(--s-cashout)' : 'var(--s-transfer)'}
                    />
                    <text x={n.x} y={n.y + 34} textAnchor="middle">{n.id}</text>
                  </g>
                );
              })}

              <g className="graph-node center-node">
                <circle cx={cx} cy={cy} r="28" fill="var(--btn-primary-bg)" />
                <text x={cx} y={cy + 4} textAnchor="middle" style={{ fill: 'var(--btn-primary-fg)', fontWeight: 500 }}>
                  {(selectedAccount || '').slice(0, 7)}
                </text>
              </g>

              {!nodesLayout.length ? (
                <text x={cx} y={cy + 58} textAnchor="middle">Aucun voisin pour ce filtre</text>
              ) : null}
            </svg>

            <div
              className={`chart-tooltip ${hoveredPeer ? 'visible' : ''}`}
              style={hoveredPeer ? { left: `${hoveredPeer.left}px`, top: `${hoveredPeer.top}px` } : undefined}
            >
              {hoveredPeer ? (
                <>
                  <div className="tt-head">
                    <span>{hoveredPeer.id}</span>
                    <span>Cliquer pour pivoter</span>
                  </div>
                  <div className="tt-row"><span>Opérations</span><strong>{hoveredPeer.count}</strong></div>
                  <div className="tt-row"><span>Volume lié</span><strong>{currency.format(Math.round(hoveredPeer.volume || 0))}</strong></div>
                  <div className="tt-row"><span>Score max</span><strong>{hoveredPeer.maxScore} / 100</strong></div>
                </>
              ) : null}
            </div>
          </div>
        </section>

        <section className="panel alive-item" style={{ '--stagger': 3 }}>
          <div className="panel-header">
            <div>
              <h2>Bilan du compte</h2>
              <p className="subtitle">Périmètre agence {user.agency}</p>
            </div>
          </div>
          <div className="panel-body">
            <div className="detail-grid" style={{ marginTop: 0 }}>
              <div><small>Compte</small><strong className="mono">{selectedAccount}</strong></div>
              <div><small>Opérations</small><strong className="mono">{intFmt.format(edges.length)}{graph?.truncated ? '+' : ''}</strong></div>
              <div><small>Entrants</small><strong className="mono">{currency.format(incoming)}</strong></div>
              <div><small>Sortants</small><strong className="mono">{currency.format(outgoing)}</strong></div>
              <div><small>Contreparties</small><strong className="mono">{intFmt.format(Math.max(0, (graph?.nodes?.length || 1) - 1))}</strong></div>
              <div><small>Signalements</small><strong className="mono" style={{ color: 'var(--neg)' }}>{intFmt.format(flagged)}</strong></div>
            </div>
            <div className="info-block">
              Les points rouges identifient les contreparties liées à au moins une opération de score ≥ 75.
            </div>
          </div>
        </section>
      </div>

      <section className="panel alive-item" style={{ '--stagger': 4 }}>
        <div className="panel-header">
          <div>
            <h2>Opérations du compte</h2>
            <p className="subtitle">30 mouvements les plus récents</p>
          </div>
        </div>
        <TxTable rows={edges.slice(0, 30)} showAction={false} />
      </section>
    </>
  );
}
