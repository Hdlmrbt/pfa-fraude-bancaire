import { useEffect, useState } from 'react';
import { api } from '../api';
import { ROLE_NAMES, SAMPLE_CSV, STATES, currency, downloadCsv, fmtDate, intFmt } from '../constants';
import { ModelStudio } from './ModelStudio';
import { ChannelSidebarCard, MultiSeriesChart } from './MultiSeriesChart';
import { AlertTable, TxTable } from './Tables';
import { CopyableId, DotLabel, Icon, KpiSection, PageHeading, Pager } from './UiPrimitives';

export function DashboardView({ user, stats, onRefreshStats, onOpenCase, onJumpChannel, onJumpRisk, onMessage }) {
  const [alerts, setAlerts] = useState([]);
  const [modelsInfo, setModelsInfo] = useState(null);
  const [focusedSeries, setFocusedSeries] = useState(null);
  const [busyAction, setBusyAction] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([
      user.role === 'admin' ? Promise.resolve([]) : api('alerts?page=1'),
      api('models').catch(() => null)
    ])
      .then(([al, mod]) => {
        if (!active) return;
        setAlerts(al || []);
        setModelsInfo(mod);
      })
      .catch(err => {
        if (active) onMessage?.(err.message);
      });
    return () => { active = false; };
  }, [user.role, stats]);

  const handleDetect = async () => {
    if (busyAction) return;
    setBusyAction('detect');
    try {
      const result = await api('detections', { method: 'POST' });
      await onRefreshStats?.();
      onMessage?.(`${result.analyzed} analysée(s), ${result.alerts_created} alerte(s)`);
    } catch (err) {
      onMessage?.(err.message);
    } finally {
      setBusyAction('');
    }
  };

  const handleLoadPaysim = async () => {
    if (busyAction) return;
    setBusyAction('paysim');
    try {
      const result = await api('imports/paysim-local?limit=5000', { method: 'POST' });
      await onRefreshStats?.();
      onMessage?.(`${result.inserted} ajoutée(s), ${result.alerts_created} alerte(s)`);
    } catch (err) {
      onMessage?.(err.message);
    } finally {
      setBusyAction('');
    }
  };

  const periodText = stats?.by_day?.length
    ? `${stats.by_day[0].day.slice(5)} → ${stats.by_day[stats.by_day.length - 1].day.slice(5)}`
    : `Agence ${user.agency}`;

  const exportRows = user.role === 'admin' ? (stats?.by_status || []) : alerts.slice(0, 8);

  return (
    <>
      <PageHeading title="Novembre 2026" contextMuted={periodText}>
        {user.role === 'analyst' ? (
          <button type="button" className="button primary" disabled={Boolean(busyAction)} onClick={handleDetect}>
            {busyAction === 'detect' ? <><span className="btn-spinner" />Détection…</> : <><Icon name="shield" />Lancer la détection</>}
          </button>
        ) : null}
        {user.role === 'admin' ? (
          <button type="button" className="button primary" disabled={Boolean(busyAction)} onClick={handleLoadPaysim}>
            {busyAction === 'paysim' ? <><span className="btn-spinner" />Analyse PaySim…</> : <><Icon name="upload" />Actualiser PaySim (5 000)</>}
          </button>
        ) : null}
        <button type="button" className="button" onClick={() => downloadCsv(exportRows, 'scamtrace-export.csv', onMessage)}>
          <Icon name="download" />Exporter
        </button>
      </PageHeading>

      <KpiSection stats={stats} agency={user.agency} />

      <div className="main-split">
        <section className="panel alive-item" id="main-chart-panel" style={{ '--stagger': 5 }}>
          <MultiSeriesChart stats={stats} focusedSeries={focusedSeries} onHoverSeries={setFocusedSeries} />
        </section>
        <ChannelSidebarCard
          stats={stats}
          onHoverSeries={setFocusedSeries}
          onJumpChannel={onJumpChannel}
          onJumpRisk={onJumpRisk}
        />
      </div>

      {user.role !== 'admin' && modelsInfo?.benchmark ? (
        <ModelStudio modelsInfo={modelsInfo} />
      ) : null}

      {user.role === 'admin' ? (
        <section className="panel alive-item" style={{ '--stagger': 8 }}>
          <div className="panel-header">
            <div>
              <h2>État des statuts d’investigation</h2>
              <p className="subtitle">Source active : data/{stats?.dataset || 'paysim dataset.csv'}</p>
            </div>
            <div className="actions">
              <a className="button sm" href="#imports">Importation</a>
              <a className="button sm" href="#users">Utilisateurs</a>
              <a className="button sm" href="#settings">Seuil &amp; audit</a>
            </div>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Statut</th>
                  <th className="num-col">Dossiers</th>
                </tr>
              </thead>
              <tbody>
                {['NOUVELLE', 'EN_COURS', 'CONFIRMEE', 'REJETEE', 'CLOTUREE'].map((st, i) => {
                  const cnt = (stats?.by_status || []).find(s => s.status === st)?.count || 0;
                  return (
                    <tr key={st} className="alive-row" style={{ '--row-i': i }}>
                      <td><DotLabel cls={st} text={STATES[st]} /></td>
                      <td className="num-col mono cell-primary">{intFmt.format(cnt)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <section className="panel alive-item" style={{ '--stagger': 8 }}>
          <div className="panel-header">
            <div>
              <h2>File d’alertes prioritaires</h2>
              <p className="subtitle">Opérations au score supérieur ou égal au seuil d’agence</p>
            </div>
            <a className="button sm" href="#alerts">Voir les {intFmt.format(stats?.alerts || 0)} alertes →</a>
          </div>
          <AlertTable rows={alerts.slice(0, 8)} onOpenCase={onOpenCase} />
        </section>
      )}
    </>
  );
}

export function AlertsView({ user, stats, onRefreshStats, onOpenCase, onMessage, refreshKey }) {
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState([]);
  const [detecting, setDetecting] = useState(false);

  useEffect(() => {
    let active = true;
    const qs = new URLSearchParams({ page: String(page) });
    if (statusFilter) qs.set('status', statusFilter);
    api(`alerts?${qs.toString()}`)
      .then(data => { if (active) setRows(data || []); })
      .catch(err => { if (active) onMessage?.(err.message); });
    return () => { active = false; };
  }, [statusFilter, page, stats, refreshKey]);

  const handleDetect = async () => {
    if (detecting) return;
    setDetecting(true);
    try {
      const res = await api('detections', { method: 'POST' });
      await onRefreshStats?.();
      onMessage?.(`${res.analyzed} analysée(s), ${res.alerts_created} alerte(s)`);
    } catch (err) {
      onMessage?.(err.message);
    } finally {
      setDetecting(false);
    }
  };

  return (
    <>
      <PageHeading title="Centre d’alertes" contextMuted={`${intFmt.format(stats?.alerts || 0)} dossiers`}>
        {user.role === 'analyst' ? (
          <button type="button" className="button primary" disabled={detecting} onClick={handleDetect}>
            {detecting ? <><span className="btn-spinner" />Détection…</> : <><Icon name="shield" />Lancer la détection</>}
          </button>
        ) : null}
        <button type="button" className="button" onClick={() => downloadCsv(rows, 'scamtrace-alertes.csv', onMessage)}>
          <Icon name="download" />Exporter
        </button>
      </PageHeading>

      <div className="toolbar alive-item" style={{ '--stagger': 1 }}>
        <div className="seg" role="tablist">
          {[
            ['', 'Toutes'],
            ['NOUVELLE', 'Nouvelles'],
            ['EN_COURS', 'En cours'],
            ['CONFIRMEE', 'Confirmées'],
            ['REJETEE', 'Rejetées'],
            ['CLOTUREE', 'Clôturées']
          ].map(([val, lbl]) => (
            <button
              key={lbl}
              type="button"
              className={statusFilter === val ? 'active' : ''}
              onClick={() => { setStatusFilter(val); setPage(1); }}
            >
              {lbl}
            </button>
          ))}
        </div>
      </div>

      <section className="panel alive-item" style={{ '--stagger': 2 }}>
        <AlertTable rows={rows} onOpenCase={onOpenCase} />
        <Pager page={page} count={rows.length} onPage={delta => setPage(p => Math.max(1, p + delta))} />
      </section>
    </>
  );
}

export function TransactionsView({
  txQuery, setTxQuery,
  txRisk, setTxRisk,
  txType, setTxType,
  page, setPage,
  onOpenGraph,
  onMessage
}) {
  const [rows, setRows] = useState([]);
  const [draftQuery, setDraftQuery] = useState(txQuery);
  const [draftRisk, setDraftRisk] = useState(txRisk);

  useEffect(() => {
    setDraftQuery(txQuery);
    setDraftRisk(txRisk);
  }, [txQuery, txRisk]);

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams({ page: String(page) });
    if (txQuery) params.set('q', txQuery);
    if (txRisk) params.set('risk', txRisk);
    if (txType) params.set('type', txType);
    api(`transactions?${params.toString()}`)
      .then(data => { if (active) setRows(data || []); })
      .catch(err => { if (active) onMessage?.(err.message); });
    return () => { active = false; };
  }, [txQuery, txRisk, txType, page]);

  const handleFilter = e => {
    e.preventDefault();
    setTxQuery(draftQuery.trim());
    setTxRisk(draftRisk);
    setPage(1);
  };

  const handleReset = () => {
    setDraftQuery('');
    setDraftRisk('');
    setTxQuery('');
    setTxRisk('');
    setTxType('');
    setPage(1);
  };

  return (
    <>
      <PageHeading title="Transactions PaySim" contextMuted={txType || 'Tous les canaux'}>
        <button type="button" className="button" onClick={() => downloadCsv(rows, 'scamtrace-transactions.csv', onMessage)}>
          <Icon name="download" />Exporter CSV
        </button>
      </PageHeading>

      <form onSubmit={handleFilter} className="toolbar alive-item" style={{ '--stagger': 1 }}>
        <label className="search">
          <Icon name="search" />
          <input
            type="search"
            value={draftQuery}
            onChange={e => setDraftQuery(e.target.value)}
            placeholder="Compte ou identifiant…"
          />
        </label>
        <div className="seg">
          {[
            ['', 'Tous'],
            ['CASH_OUT', 'Cash out'],
            ['TRANSFER', 'Transfer'],
            ['PAYMENT', 'Payment'],
            ['CASH_IN', 'Cash in'],
            ['DEBIT', 'Debit']
          ].map(([v, l]) => (
            <button
              key={l}
              type="button"
              className={txType === v ? 'active' : ''}
              onClick={() => { setTxType(v); setPage(1); }}
            >
              {l}
            </button>
          ))}
        </div>
        <select aria-label="Risque" value={draftRisk} onChange={e => setDraftRisk(e.target.value)}>
          <option value="">Tous les risques</option>
          <option value="ELEVE">Risque élevé</option>
          <option value="MODERE">Risque modéré</option>
          <option value="FAIBLE">Risque faible</option>
        </select>
        <button className="button primary" type="submit">Filtrer</button>
        {(txQuery || txRisk || txType) ? (
          <button type="button" className="button" onClick={handleReset}>Réinitialiser</button>
        ) : null}
      </form>

      <section className="panel alive-item" style={{ '--stagger': 2 }}>
        <TxTable rows={rows} onOpenGraph={onOpenGraph} />
        <Pager page={page} count={rows.length} onPage={delta => setPage(p => Math.max(1, p + delta))} />
      </section>
    </>
  );
}

export function TemporalView({ stats, onOpenGraph }) {
  const [focusedSeries, setFocusedSeries] = useState(null);

  return (
    <>
      <PageHeading title="Chronologie & activité" contextMuted="Pas horaires PaySim" />
      <section className="panel alive-item" id="main-chart-panel" style={{ '--stagger': 1, marginBottom: 20 }}>
        <MultiSeriesChart stats={stats} focusedSeries={focusedSeries} onHoverSeries={setFocusedSeries} />
      </section>

      <section className="panel alive-item" style={{ '--stagger': 2 }}>
        <div className="panel-header">
          <div>
            <h2>Comptes les plus sollicités</h2>
            <p className="subtitle">Classement par nombre de mouvements</p>
          </div>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Compte</th>
                <th className="num-col">Opérations</th>
                <th className="num-col">Volume</th>
                <th className="num-col">Alertes</th>
                <th className="num-col">Action</th>
              </tr>
            </thead>
            <tbody>
              {(stats?.top_accounts || []).map((a, i) => (
                <tr key={a.account} className="alive-row" style={{ '--row-i': i }}>
                  <td><CopyableId full={a.account} display={a.account} /></td>
                  <td className="num-col mono">{intFmt.format(a.operations)}</td>
                  <td className="num-col mono cell-primary">{currency.format(a.volume)}</td>
                  <td className="num-col mono">{a.alerts}</td>
                  <td className="num-col">
                    <button type="button" className="button sm" onClick={() => onOpenGraph(a.account)}>Graphe</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}

export function NotificationsView({ onMessage }) {
  const [rows, setRows] = useState([]);

  useEffect(() => {
    let active = true;
    api('notifications')
      .then(data => { if (active) setRows(data || []); })
      .catch(err => { if (active) onMessage?.(err.message); });
    return () => { active = false; };
  }, []);

  return (
    <>
      <PageHeading title="Notifications simulées" contextMuted={`${intFmt.format(rows.length)} envois`} />
      <section className="panel alive-item" style={{ '--stagger': 1 }}>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Client</th>
                <th>Message</th>
                <th>Canal</th>
                <th>Statut</th>
                <th>Date</th>
              </tr>
            </thead>
            <tbody>
              {rows.length ? rows.map((n, i) => (
                <tr key={n.id} className="alive-row" style={{ '--row-i': Math.min(i, 16) }}>
                  <td className="mono cell-primary">{n.recipient}</td>
                  <td>{n.message}</td>
                  <td className="mono">{n.channel}</td>
                  <td><DotLabel cls="MODERE" text={n.status} /></td>
                  <td className="mono">{fmtDate(n.created)}</td>
                </tr>
              )) : (
                <tr>
                  <td colSpan={5} className="subtitle" style={{ textAlign: 'center', padding: 32 }}>
                    Aucune notification
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}

export function ReportsView({ onJumpChannel, onJumpRisk, onMessage }) {
  const [report, setReport] = useState(null);
  const [focusedSeries, setFocusedSeries] = useState(null);

  useEffect(() => {
    let active = true;
    api('reports')
      .then(res => { if (active) setReport(res); })
      .catch(err => { if (active) onMessage?.(err.message); });
    return () => { active = false; };
  }, []);

  if (!report) return <p className="subtitle">Chargement du rapport…</p>;

  return (
    <>
      <PageHeading title="Rapport d’agence" contextMuted={`Agence ${report.agency}`}>
        <button
          type="button"
          className="button"
          onClick={() => downloadCsv(report.by_type || [], 'scamtrace-rapport.csv', onMessage)}
        >
          <Icon name="download" />Exporter synthèse
        </button>
      </PageHeading>

      <KpiSection stats={report} agency={report.agency} />

      <div className="main-split">
        <section className="panel alive-item" id="main-chart-panel" style={{ '--stagger': 5 }}>
          <MultiSeriesChart stats={report} focusedSeries={focusedSeries} onHoverSeries={setFocusedSeries} />
        </section>
        <ChannelSidebarCard
          stats={report}
          onHoverSeries={setFocusedSeries}
          onJumpChannel={onJumpChannel}
          onJumpRisk={onJumpRisk}
        />
      </div>

      <section className="panel alive-item" style={{ '--stagger': 7 }}>
        <div className="panel-header"><div><h2>Décisions par statut</h2></div></div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Statut</th>
                <th className="num-col">Nombre de dossiers</th>
              </tr>
            </thead>
            <tbody>
              {['NOUVELLE', 'EN_COURS', 'CONFIRMEE', 'REJETEE', 'CLOTUREE'].map((st, i) => {
                const cnt = (report.by_status || []).find(s => s.status === st)?.count || 0;
                return (
                  <tr key={st} className="alive-row" style={{ '--row-i': i }}>
                    <td><DotLabel cls={st} text={STATES[st]} /></td>
                    <td className="num-col mono cell-primary">{intFmt.format(cnt)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}

export function ImportsView({ stats, onRefreshStats, onMessage }) {
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  const uploadBlob = async (blob, tag) => {
    if (!blob || !blob.size) {
      setError('Sélectionnez un fichier CSV');
      return;
    }
    if (blob.size > 5 * 1024 * 1024) {
      setError('Fichier > 5 Mo : utilisez le chargement PaySim serveur');
      return;
    }
    setBusy(tag);
    setError('');
    try {
      const result = await api('imports', { method: 'POST', file: blob });
      await onRefreshStats?.();
      onMessage?.(`${result.inserted} transaction(s) importée(s), ${result.duplicates} doublon(s)`);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy('');
    }
  };

  const handleServerPaysim = async () => {
    if (busy) return;
    setBusy('paysim');
    setError('');
    try {
      const res = await api('imports/paysim-local?limit=5000', { method: 'POST' });
      await onRefreshStats?.();
      onMessage?.(`${res.inserted} ajoutée(s), ${res.alerts_created} alerte(s)`);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy('');
    }
  };

  return (
    <>
      <PageHeading title="Importation de données" contextMuted={stats?.dataset || 'CSV'} />
      <div className="main-split">
        <section className="panel alive-item" style={{ '--stagger': 1 }}>
          <div className="panel-header">
            <div>
              <h2>Jeu PaySim serveur</h2>
              <p className="subtitle">Fichier détecté : data/{stats?.dataset || 'paysim dataset.csv'}</p>
            </div>
            <button type="button" className="button primary" disabled={Boolean(busy)} onClick={handleServerPaysim}>
              {busy === 'paysim'
                ? <><span className="btn-spinner" />Analyse PaySim…</>
                : <><Icon name="upload" />Charger 5 000 opérations</>}
            </button>
          </div>
          <div className="panel-body">
            <form
              onSubmit={e => {
                e.preventDefault();
                uploadBlob(file, 'file');
              }}
            >
              <div className="dropzone">
                <p className="cell-primary" style={{ margin: '0 0 6px' }}>Téléverser un fichier CSV local (5 Mo max)</p>
                <p className="subtitle" style={{ margin: '0 0 16px' }}>Format PaySim ou colonnes id, source, target, amount, type, date</p>
                <input
                  name="csv"
                  type="file"
                  accept=".csv,text/csv"
                  onChange={e => setFile(e.target.files?.[0] || null)}
                  required
                />
              </div>
              {error ? <p className="form-error" role="alert">{error}</p> : null}
              <div className="actions" style={{ marginTop: 16 }}>
                <button className="button primary" type="submit" disabled={Boolean(busy)}>
                  {busy === 'file' ? <><span className="btn-spinner" />Importer le fichier</> : 'Importer le fichier'}
                </button>
                <button
                  type="button"
                  className="button"
                  disabled={Boolean(busy)}
                  onClick={() => uploadBlob(new Blob([SAMPLE_CSV], { type: 'text/csv' }), 'sample')}
                >
                  Importer l’exemple (3 lignes)
                </button>
              </div>
            </form>
          </div>
        </section>

        <section className="panel alive-item" style={{ '--stagger': 2, alignSelf: 'start' }}>
          <div className="panel-header"><div><h2>Règles d’intégration</h2></div></div>
          <div className="panel-body">
            <div className="info-block">
              L’import est atomique et ignore les doublons exacts. Les colonnes de soldes PaySim alimentent automatiquement l’évaluation du vidage de compte émetteur et des écarts bénéficiaires.
            </div>
          </div>
        </section>
      </div>
    </>
  );
}

export function UsersView({ user, onMessage }) {
  const [rows, setRows] = useState([]);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('analyst');
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');

  const loadUsers = () => {
    api('users')
      .then(data => setRows(data || []))
      .catch(err => onMessage?.(err.message));
  };

  useEffect(() => {
    loadUsers();
  }, []);

  const toggleUser = async u => {
    try {
      await api(`users/${u.id}`, {
        method: 'PATCH',
        json: { role: u.role, active: !u.active }
      });
      loadUsers();
      onMessage?.('Utilisateur mis à jour');
    } catch (err) {
      onMessage?.(err.message);
    }
  };

  const handleCreate = async e => {
    e.preventDefault();
    if (creating) return;
    setCreating(true);
    setError('');
    try {
      await api('users', {
        method: 'POST',
        json: { name, email: email.trim(), password, role }
      });
      setName('');
      setEmail('');
      setPassword('');
      setRole('analyst');
      loadUsers();
      onMessage?.('Compte créé');
    } catch (err) {
      setError(err.message);
    } finally {
      setCreating(false);
    }
  };

  return (
    <>
      <PageHeading title="Utilisateurs" contextMuted={`${rows.length} comptes`} />
      <div className="main-split">
        <section className="panel alive-item" style={{ '--stagger': 1 }}>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Nom</th>
                  <th>E-mail</th>
                  <th>Rôle</th>
                  <th>État</th>
                  <th className="num-col">Action</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((u, i) => (
                  <tr key={u.id} className="alive-row" style={{ '--row-i': i }}>
                    <td className="cell-primary">{u.name}</td>
                    <td className="mono">{u.email}</td>
                    <td>{ROLE_NAMES[u.role]}</td>
                    <td><DotLabel cls={u.active ? 'FAIBLE' : 'ELEVE'} text={u.active ? 'Actif' : 'Désactivé'} /></td>
                    <td className="num-col">
                      {u.id === user.id ? (
                        <span className="mono">Session</span>
                      ) : (
                        <button type="button" className="button sm" onClick={() => toggleUser(u)}>
                          {u.active ? 'Désactiver' : 'Réactiver'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="panel alive-item" style={{ '--stagger': 2, alignSelf: 'start' }}>
          <div className="panel-header"><div><h2>Nouveau collaborateur</h2></div></div>
          <div className="panel-body">
            <form onSubmit={handleCreate}>
              <label className="field">
                Nom
                <input value={name} onChange={e => setName(e.target.value)} required maxLength={128} />
              </label>
              <label className="field">
                E-mail
                <input type="email" value={email} onChange={e => setEmail(e.target.value)} required />
              </label>
              <label className="field">
                Mot de passe (12+ car.)
                <input
                  type="password"
                  minLength={12}
                  maxLength={256}
                  autoComplete="new-password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  required
                />
              </label>
              <label className="field">
                Rôle
                <select value={role} onChange={e => setRole(e.target.value)}>
                  <option value="analyst">Analyste</option>
                  <option value="manager">Responsable d’agence</option>
                </select>
              </label>
              {error ? <p className="form-error" role="alert">{error}</p> : null}
              <button className="button primary" type="submit" disabled={creating}>
                {creating ? <><span className="btn-spinner" />Créer le compte</> : 'Créer le compte'}
              </button>
            </form>
          </div>
        </section>
      </div>
    </>
  );
}

export function SettingsView({ onMessage }) {
  const [threshold, setThreshold] = useState(75);
  const [logs, setLogs] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const loadSettings = () => {
    Promise.all([api('settings'), api('audit')])
      .then(([cfg, auditLogs]) => {
        setThreshold(cfg.threshold ?? 75);
        setLogs(auditLogs || []);
      })
      .catch(err => onMessage?.(err.message));
  };

  useEffect(() => {
    loadSettings();
  }, []);

  const handleSave = async e => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    setError('');
    try {
      await api('settings', { method: 'PATCH', json: { threshold: Number(threshold) } });
      loadSettings();
      onMessage?.('Seuil mis à jour');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <PageHeading title="Paramètres & audit" contextMuted={`Seuil ${threshold}/100`} />
      <div className="main-split">
        <section className="panel alive-item" style={{ '--stagger': 1 }}>
          <div className="panel-header">
            <div>
              <h2>Journal d’audit</h2>
              <p className="subtitle">Dernières actions authentifiées</p>
            </div>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Auteur</th>
                  <th>Opération</th>
                  <th>Date (UTC)</th>
                </tr>
              </thead>
              <tbody>
                {logs.slice(0, 30).map((l, i) => (
                  <tr key={l.id} className="alive-row" style={{ '--row-i': Math.min(i, 16) }}>
                    <td className="mono">#{l.id}</td>
                    <td className="mono">#{l.author}</td>
                    <td className="mono cell-primary">{l.action}</td>
                    <td className="mono">{l.created}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="panel alive-item" style={{ '--stagger': 2, alignSelf: 'start' }}>
          <div className="panel-header"><div><h2>Seuil d’alerte</h2></div></div>
          <div className="panel-body">
            <form onSubmit={handleSave}>
              <label className="field">
                Score minimum (1 à 100)
                <input
                  type="number"
                  min={1}
                  max={100}
                  required
                  value={threshold}
                  onChange={e => setThreshold(e.target.value)}
                />
              </label>
              {error ? <p className="form-error" role="alert">{error}</p> : null}
              <button className="button primary" type="submit" disabled={saving}>
                {saving ? <><span className="btn-spinner" />Enregistrer</> : 'Enregistrer'}
              </button>
            </form>
          </div>
        </section>
      </div>
    </>
  );
}
