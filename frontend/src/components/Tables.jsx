import { currency, fmtDate } from '../constants';
import { CopyableId, DotLabel, Icon, ScoreCell, TrustRiskPill, TrustStatusPill } from './UiPrimitives';

export function TxTable({ rows = [], showAction = true, onOpenGraph }) {
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Identifiant</th>
            <th>Canal</th>
            <th>Émetteur</th>
            <th>Bénéficiaire</th>
            <th className="num-col">Montant</th>
            <th>Risque</th>
            <th className="num-col">Score</th>
            <th>Horodatage</th>
            {showAction ? <th className="num-col">Réseau</th> : null}
          </tr>
        </thead>
        <tbody>
          {rows.length ? rows.map((t, i) => (
            <tr key={t.id} className="alive-row" style={{ '--row-i': Math.min(i, 16) }}>
              <td><CopyableId full={t.id} /></td>
              <td><DotLabel cls={t.type} text={t.type} /></td>
              <td><CopyableId full={t.source} display={t.source} /></td>
              <td><CopyableId full={t.target} display={t.target} /></td>
              <td className="num-col mono cell-primary">{currency.format(t.amount)}</td>
              <td><TrustRiskPill level={t.risk} /></td>
              <td className="num-col"><ScoreCell score={t.score} level={t.risk} /></td>
              <td className="mono">{fmtDate(t.date)}</td>
              {showAction ? (
                <td className="num-col">
                  <button type="button" className="button sm" onClick={() => onOpenGraph?.(t.source)}>
                    <Icon name="graph" />Graphe
                  </button>
                </td>
              ) : null}
            </tr>
          )) : (
            <tr>
              <td colSpan={showAction ? 9 : 8} className="subtitle" style={{ textAlign: 'center', padding: 32 }}>
                Aucune transaction trouvée
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

export function AlertTable({ rows = [], onOpenCase }) {
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Dossier</th>
            <th>Transaction</th>
            <th>Motif principal</th>
            <th>Statut</th>
            <th className="num-col">Score</th>
            <th>Création</th>
            <th className="num-col">Action</th>
          </tr>
        </thead>
        <tbody>
          {rows.length ? rows.map((a, i) => (
            <tr key={a.id} className="alive-row" style={{ '--row-i': Math.min(i, 16) }}>
              <td className="mono cell-primary">#{Number(a.id)}</td>
              <td><CopyableId full={a.transaction_id} /></td>
              <td>{(a.reasons || [])[0] || 'Signalement automatique'}</td>
              <td><TrustStatusPill status={a.status} /></td>
              <td className="num-col"><ScoreCell score={a.score} level={a.risk || 'ELEVE'} /></td>
              <td className="mono">{fmtDate(a.created)}</td>
              <td className="num-col">
                <button type="button" className="button sm primary" onClick={() => onOpenCase?.(Number(a.id))}>
                  Examiner
                </button>
              </td>
            </tr>
          )) : (
            <tr>
              <td colSpan={7} className="subtitle" style={{ textAlign: 'center', padding: 32 }}>
                Aucune alerte dans cette sélection
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
