import { useState } from 'react';
import { MODEL_CATALOG, SHAP_LABELS_FR, intFmt } from '../constants';

export function ModelStudio({ modelsInfo }) {
  const [selectedKey, setSelectedKey] = useState('xgboost_fused');
  const bench = modelsInfo?.benchmark;
  if (!bench || !bench.models) return null;

  const models = bench.models;
  const order = ['xgboost_fused', 'random_forest', 'xgboost_tx_only', 'logistic_regression', 'baseline_v1']
    .filter(k => models[k]);
  const activeKey = models[selectedKey] ? selectedKey : (order[0] || 'xgboost_fused');

  const m = models[activeKey];
  const meta = MODEL_CATALOG[activeKey] || {
    title: activeKey,
    short: activeKey,
    badge: 'Modèle',
    pillCls: 'safe',
    note: ''
  };

  const pct = v => `${(Number(v || 0) * 100).toFixed(2)} %`;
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

  return (
    <section className="panel alive-item" id="model-studio-panel" style={{ '--stagger': 7, marginBottom: 20 }}>
      <div className="panel-header">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <h2>Performance &amp; explicabilité des modèles IA</h2>
            <span className={`trust-pill ${meta.pillCls}`}>{meta.badge}</span>
          </div>
          <p className="subtitle">
            {bench.dataset || 'Benchmark PaySim'} · Test : {intFmt.format(split.test?.rows || 918617)} transactions ({intFmt.format(split.test?.frauds || 4006)} fraudes réelles)
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <div className="seg" role="tablist" aria-label="Sélection du modèle">
            {order.map(k => (
              <button
                key={k}
                type="button"
                className={k === activeKey ? 'active' : ''}
                onClick={() => setSelectedKey(k)}
              >
                {MODEL_CATALOG[k]?.short || k}
              </button>
            ))}
          </div>
          <a className="button sm" href="#models">Graphiques IA →</a>
        </div>
      </div>

      <div className="model-studio-grid">
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 10, gap: 8, flexWrap: 'wrap' }}>
            <h3>{meta.title}</h3>
            <span className="mono subtitle">
              Seuil optimal : {m.threshold} · Latence : {(Number(m.infer_ms_per_tx || 0) * 1000).toFixed(1)} µs/tx
            </span>
          </div>

          <div className="metric-bars-grid">
            {gauges.map(([lbl, val, barCls]) => (
              <div key={lbl} className="metric-gauge">
                <div className="metric-gauge-top">
                  <span>{lbl}</span>
                  <strong>{pct(val)}</strong>
                </div>
                <div className="thin-rail">
                  <div className={`thin-fill ${barCls}`} style={{ width: `${pctNum(val)}%` }} />
                </div>
              </div>
            ))}
            <div className="metric-gauge">
              <div className="metric-gauge-top">
                <span>Taux de fausses alertes (FPR)</span>
                <strong>{fprPct.toFixed(4)} %</strong>
              </div>
              <div className="thin-rail">
                <div className="thin-fill PAYMENT" style={{ width: `${fprBarWidth}%` }} />
              </div>
            </div>
          </div>

          <h3 style={{ marginBottom: 8 }}>
            Matrice de confusion (jeu de test temporel · step ≥ {split.test?.step_min || 379})
          </h3>
          <div className="cm-grid">
            <div className="cm-cell">
              <div className="cm-cell-head">
                <span>Vrais Positifs (VP · Fraudes détectées)</span>
                <span className="trust-pill safe">Interceptées</span>
              </div>
              <strong>{intFmt.format(cm.tp)}</strong>
            </div>
            <div className="cm-cell">
              <div className="cm-cell-head">
                <span>Faux Positifs (FP · Fausses alertes)</span>
                <span className="trust-pill warn">À vérifier</span>
              </div>
              <strong>{intFmt.format(cm.fp)}</strong>
            </div>
            <div className="cm-cell">
              <div className="cm-cell-head">
                <span>Faux Négatifs (FN · Fraudes manquées)</span>
                <span className="trust-pill fraud">Risque résiduel</span>
              </div>
              <strong>{intFmt.format(cm.fn)}</strong>
            </div>
            <div className="cm-cell">
              <div className="cm-cell-head">
                <span>Vrais Négatifs (VN · Flux légitimes)</span>
                <span className="trust-pill safe">Sûr</span>
              </div>
              <strong>{intFmt.format(cm.tn)}</strong>
            </div>
          </div>

          <div className="protocol-meta">
            <div>
              <strong>Architecture &amp; protocole :</strong> {meta.note}
              <br />
              <span className="mono">
                Train : {intFmt.format(split.train?.rows || 0)} · Val : {intFmt.format(split.val?.rows || 0)} · Test : {intFmt.format(split.test?.rows || 0)} · Hyperparamètres XGBoost : max_depth={hp.max_depth}, lr={hp.learning_rate}, λ={hp.reg_lambda}, iter={hp.best_iteration}
              </span>
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div>
            <h3 style={{ marginBottom: 4 }}>Variables les plus déterminantes (TreeSHAP)</h3>
            <p className="subtitle" style={{ margin: '0 0 10px' }}>Impact moyen |SHAP| sur le score de fraude XGBoost</p>
            <div className="ranked-list">
              {shapEntries.map(([feat, val]) => (
                <div key={feat} className="ranked-item" style={{ padding: '7px 10px', gap: 5 }}>
                  <div className="ranked-top">
                    <span className="ranked-name" style={{ fontSize: '12.5px' }}>{SHAP_LABELS_FR[feat] || feat}</span>
                    <span className="ranked-nums">+{Number(val).toFixed(2)}</span>
                  </div>
                  <div className="thin-rail">
                    <div className="thin-fill TRANSFER" style={{ width: `${Math.max(5, (Number(val) / maxShap) * 100)}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Modèle évalué (cliquer pour inspecter)</th>
              <th className="num-col">Précision</th>
              <th className="num-col">Rappel</th>
              <th className="num-col">Score F1</th>
              <th className="num-col">AUC-PR</th>
              <th className="num-col">ROC-AUC</th>
              <th className="num-col">Faux Positifs</th>
            </tr>
          </thead>
          <tbody>
            {order.map(k => {
              const row = models[k];
              const cat = MODEL_CATALOG[k] || { title: k };
              return (
                <tr
                  key={k}
                  className={`model-bench-row ${k === activeKey ? 'selected' : ''}`}
                  onClick={() => setSelectedKey(k)}
                >
                  <td className="cell-primary">
                    {cat.title}
                    {k === 'xgboost_fused' ? <span className="trust-pill safe" style={{ marginLeft: 6 }}>Retenu</span> : null}
                  </td>
                  <td className="num-col mono">{pct(row.precision)}</td>
                  <td className="num-col mono">{pct(row.recall)}</td>
                  <td className="num-col mono cell-primary">{pct(row.f1)}</td>
                  <td className="num-col mono">{pct(row.auc_pr)}</td>
                  <td className="num-col mono">{pct(row.roc_auc)}</td>
                  <td className="num-col mono">{intFmt.format(row.confusion?.fp ?? 0)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
