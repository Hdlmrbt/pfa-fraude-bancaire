import { useEffect, useRef, useState } from 'react';
import { api } from '../api';
import { NAV_META, STATES, allowedRoutes, currency, fmtDate, shortId } from '../constants';
import { CopyableId, DotLabel, Icon, ScoreCell } from './UiPrimitives';

function getTransitions(status, role) {
  const manager = role === 'manager';
  return {
    NOUVELLE: ['EN_COURS'],
    EN_COURS: ['EN_COURS', 'REJETEE', ...(manager ? ['CONFIRMEE'] : [])],
    CONFIRMEE: manager ? ['CLOTUREE'] : [],
    REJETEE: manager ? ['CLOTUREE'] : [],
    CLOTUREE: []
  }[status] || [];
}

export function CaseModal({ caseId, user, onClose, onJumpGraph, onDecisionSaved, onMessage }) {
  const dialogRef = useRef(null);
  const [data, setData] = useState(null);
  const [nextStatus, setNextStatus] = useState('');
  const [observation, setObservation] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const loadCase = async id => {
    setError('');
    try {
      const [record, history] = await Promise.all([api(`alerts/${id}`), api(`alerts/${id}/history`)]);
      const tx = await api(`transactions/${encodeURIComponent(record.transaction_id)}`);
      const choices = getTransitions(record.status, user.role);
      setData({ record, history, tx, choices });
      setNextStatus(choices[0] || '');
      setObservation('');
    } catch (err) {
      onMessage?.(err.message);
      onClose?.();
    }
  };

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (caseId && user) {
      setData(null);
      if (!dlg.open) dlg.showModal();
      loadCase(caseId);
    } else if (dlg.open) {
      dlg.close();
    }
  }, [caseId, user]);

  const handleSubmit = async e => {
    e.preventDefault();
    if (!data || saving) return;
    setSaving(true);
    setError('');
    try {
      await api(`alerts/${caseId}`, {
        method: 'PATCH',
        json: {
          status: nextStatus,
          observation,
          expected_status: data.record.status
        }
      });
      onDecisionSaved?.();
      onMessage?.('Décision enregistrée');
      onClose?.();
    } catch (err) {
      setError(err.message);
      if (err.status === 409) {
        await loadCase(caseId);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <dialog
      id="detail"
      ref={dialogRef}
      aria-labelledby="case-title"
      onCancel={e => { e.preventDefault(); onClose?.(); }}
    >
      {data ? (
        <>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <h2 id="case-title">Dossier #{Number(caseId)}</h2>
              <p className="subtitle mono">{shortId(data.tx.id)}</p>
            </div>
            <button type="button" className="icon-btn" aria-label="Fermer" onClick={onClose}>
              <Icon name="close" />
            </button>
          </div>

          <div className="detail-grid">
            <div><small>Montant</small><strong className="mono">{currency.format(data.tx.amount)}</strong></div>
            <div>
              <small>Score &amp; statut</small>
              <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                <ScoreCell score={data.record.score} level={data.record.risk} />
                <DotLabel cls={data.record.status} text={STATES[data.record.status]} />
              </div>
            </div>
            <div><small>Canal</small><DotLabel cls={data.tx.type} text={data.tx.type} /></div>
            <div><small>Date (UTC)</small><span className="mono">{fmtDate(data.tx.date)}</span></div>
            <div><small>Émetteur</small><CopyableId full={data.tx.source} display={data.tx.source} /></div>
            <div><small>Bénéficiaire</small><CopyableId full={data.tx.target} display={data.tx.target} /></div>
          </div>

          <div className="info-block">
            <strong>Motifs :</strong> {(data.record.reasons || []).join(' · ') || 'Signalement automatique'}
          </div>

          <div className="actions" style={{ margin: '16px 0' }}>
            <button
              type="button"
              className="button sm"
              onClick={() => { onClose?.(); onJumpGraph?.(data.tx.source); }}
            >
              <Icon name="graph" />Graphe émetteur
            </button>
            <button
              type="button"
              className="button sm"
              onClick={() => { onClose?.(); onJumpGraph?.(data.tx.target); }}
            >
              <Icon name="graph" />Graphe bénéficiaire
            </button>
          </div>

          <h3>Historique</h3>
          <ol className="timeline" style={{ paddingLeft: 0, margin: '8px 0', listStyle: 'none' }}>
            {data.history.map(h => (
              <li key={h.id} style={{ padding: '6px 0', borderBottom: '1px solid var(--hairline)' }}>
                <DotLabel cls={h.status} text={STATES[h.status]} />{' '}
                <span className="mono" style={{ fontSize: 11, color: 'var(--text-3)' }}>{h.created} UTC</span>
                <div style={{ marginTop: 4 }}>{h.observation}</div>
              </li>
            ))}
          </ol>

          {data.choices.length ? (
            <form onSubmit={handleSubmit} style={{ marginTop: 16 }}>
              <label className="field">
                Décision
                <select value={nextStatus} onChange={e => setNextStatus(e.target.value)}>
                  {data.choices.map(s => <option key={s} value={s}>{STATES[s]}</option>)}
                </select>
              </label>
              <label className="field">
                Observation
                <textarea
                  value={observation}
                  onChange={e => setObservation(e.target.value)}
                  required
                  maxLength={1500}
                  rows={3}
                />
              </label>
              {error ? <p className="form-error" role="alert">{error}</p> : null}
              <button className="button primary" type="submit" disabled={saving}>
                {saving ? <><span className="btn-spinner" />Enregistrer la décision</> : 'Enregistrer la décision'}
              </button>
            </form>
          ) : null}
        </>
      ) : (
        <div style={{ padding: '12px 0' }} className="subtitle">Chargement du dossier #{caseId}…</div>
      )}
    </dialog>
  );
}

export function CommandPalette({ open, user, onClose, onNavigate, onSearchTx }) {
  const dialogRef = useRef(null);
  const inputRef = useRef(null);
  const [query, setQuery] = useState('');

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (open && user) {
      setQuery('');
      if (!dlg.open) dlg.showModal();
      setTimeout(() => inputRef.current?.focus(), 20);
    } else if (dlg.open) {
      dlg.close();
    }
  }, [open, user]);

  if (!user) return null;
  const routes = allowedRoutes(user.role);

  return (
    <dialog
      ref={dialogRef}
      onCancel={e => { e.preventDefault(); onClose?.(); }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <h2>Recherche &amp; navigation rapide</h2>
        <button type="button" className="icon-btn" aria-label="Fermer" onClick={onClose}>
          <Icon name="close" />
        </button>
      </div>

      <form
        style={{ marginBottom: 16 }}
        onSubmit={e => {
          e.preventDefault();
          const q = query.trim();
          onClose?.();
          if (q) onSearchTx?.(q);
        }}
      >
        <label className="search">
          <Icon name="search" />
          <input
            ref={inputRef}
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Rechercher un compte (ex. C985934102) ou transaction PS-…"
          />
        </label>
      </form>

      <div className="ranked-list">
        {routes.map(id => (
          <button
            key={id}
            type="button"
            className="ranked-item"
            onClick={() => { onClose?.(); onNavigate?.(id); }}
          >
            <div className="ranked-top">
              <span className="ranked-name"><Icon name={NAV_META[id][1]} />{NAV_META[id][0]}</span>
              <span className="ranked-nums">Aller →</span>
            </div>
          </button>
        ))}
      </div>
    </dialog>
  );
}
