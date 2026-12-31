import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { SERIES_META, currency, intFmt, smoothBezier } from '../constants';

export function MultiSeriesChart({ stats, focusedSeries, onHoverSeries }) {
  const [chartMetric, setChartMetric] = useState('count');
  const [hiddenKeys, setHiddenKeys] = useState([]);
  const [scrub, setScrub] = useState(null);
  const svgRef = useRef(null);
  const stageRef = useRef(null);

  const days = useMemo(() => (stats?.by_day || []).map(d => d.day), [stats]);

  const chartData = useMemo(() => {
    if (!days.length) return null;
    const byDayType = {};
    for (const row of stats?.by_day_type || []) {
      if (!byDayType[row.day]) byDayType[row.day] = {};
      byDayType[row.day][row.type] = row;
    }

    const w = 740, h = 296;
    const padL = 52, padR = 16, padT = 18, zeroY = 198, mirrorBottom = 268;
    const plotW = w - padL - padR;
    const topH = zeroY - padT;
    const botH = mirrorBottom - zeroY;

    const hiddenSet = new Set(hiddenKeys);
    const activeMeta = SERIES_META.filter(s => !hiddenSet.has(s.key));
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

    const xAt = idx => (days.length === 1 ? padL + plotW / 2 : padL + (idx / (days.length - 1)) * plotW);
    const yTop = val => zeroY - (val / maxVal) * (topH - 8);
    const yBot = val => zeroY + (val / maxAlerts) * (botH - 8);

    const seriesList = SERIES_META.filter(s => !hiddenSet.has(s.key)).map(s => {
      const pts = days.map((day, idx) => {
        const cell = byDayType[day]?.[s.key];
        const v = cell ? (chartMetric === 'volume' ? cell.volume : chartMetric === 'alerts' ? cell.alerts : cell.count) : 0;
        return { x: xAt(idx), y: yTop(v), v };
      });
      return { ...s, d: smoothBezier(pts) };
    });

    const mirrorList = [1, 0.72, 0.45].map((scale, i) => {
      const pts = days.map((day, idx) => {
        const al = (stats.by_day.find(d => d.day === day)?.alerts) || 0;
        return { x: xAt(idx), y: yBot(al * scale) };
      });
      return { key: `m-${i}`, d: smoothBezier(pts) };
    });

    const points = days.map((day, idx) => ({
      day,
      x: xAt(idx),
      summary: stats.by_day[idx],
      markers: activeMeta.map(s => {
        const cell = byDayType[day]?.[s.key];
        const v = cell ? (chartMetric === 'volume' ? cell.volume : chartMetric === 'alerts' ? cell.alerts : cell.count) : 0;
        return { key: s.key, label: s.label, color: s.color, y: yTop(v), v };
      })
    }));

    return {
      w, h, padL, padR, padT, zeroY, mirrorBottom, topH, botH,
      maxVal, maxAlerts, xAt, seriesList, mirrorList, points
    };
  }, [days, stats, chartMetric, hiddenKeys]);

  // Self-draw Bezier curves on mount & metric/filter change
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    svg.querySelectorAll('.series-path, .mirror-path').forEach((p, idx) => {
      if (typeof p.getTotalLength !== 'function') return;
      const len = Math.ceil(p.getTotalLength());
      p.style.transition = 'none';
      p.style.strokeDasharray = `${len}`;
      p.style.strokeDashoffset = `${len}`;
      p.getBoundingClientRect();
      p.style.transition = `stroke-dashoffset ${800 + idx * 70}ms cubic-bezier(0.16, 1, 0.3, 1), opacity 180ms ease, stroke-width 180ms ease`;
      p.style.strokeDashoffset = '0';
    });
  }, [chartData]);

  if (!chartData) {
    return <p className="subtitle" style={{ padding: 24 }}>Aucune série temporelle disponible</p>;
  }

  const {
    w, h, padL, padR, padT, zeroY, mirrorBottom, topH, botH,
    maxVal, maxAlerts, xAt, seriesList, mirrorList, points
  } = chartData;

  const fmtTick = v => (chartMetric === 'volume'
    ? (v >= 1_000_000 ? (v / 1_000_000).toFixed(1) + 'M' : Math.round(v / 1000) + 'k')
    : intFmt.format(Math.round(v)));

  const defaultTotal = chartMetric === 'volume'
    ? currency.format((stats.by_day || []).reduce((s, d) => s + (d.volume || 0), 0))
    : chartMetric === 'alerts'
      ? `${intFmt.format(stats.alerts || 0)} alertes`
      : `${intFmt.format(stats.transactions || 0)} opérations`;

  const liveTotal = scrub
    ? (chartMetric === 'volume'
        ? currency.format(scrub.pt.summary?.volume || 0)
        : chartMetric === 'alerts'
          ? `${intFmt.format(scrub.pt.summary?.alerts || 0)} alertes`
          : `${intFmt.format(scrub.pt.summary?.total || 0)} opérations`)
    : defaultTotal;

  const liveSub = scrub
    ? `Journée du ${scrub.pt.day} · ${intFmt.format(scrub.pt.summary?.alerts || 0)} signalement(s) détecté(s)`
    : 'Survolez la courbe pour inspecter chaque journée · miroir inférieur = alertes';

  const handleMouseMove = e => {
    const svg = svgRef.current;
    const stage = stageRef.current;
    if (!svg || !stage || !points.length) return;
    const rect = svg.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * w;
    let nearest = points[0];
    let best = Infinity;
    for (const pt of points) {
      const d = Math.abs(pt.x - relX);
      if (d < best) {
        best = d;
        nearest = pt;
      }
    }
    const stageRect = stage.getBoundingClientRect();
    const rawLeft = e.clientX - stageRect.left + 14;
    const left = Math.min(stageRect.width - 216, Math.max(12, rawLeft));
    setScrub({ pt: nearest, left });
  };

  const toggleSeries = key => {
    setHiddenKeys(prev => {
      const has = prev.includes(key);
      if (has) return prev.filter(k => k !== key);
      if (prev.length < SERIES_META.length - 1) return [...prev, key];
      return prev;
    });
  };

  const hasFocus = Boolean(focusedSeries && !hiddenKeys.includes(focusedSeries));

  return (
    <>
      <div className="panel-header">
        <div>
          <h2>Flux PaySim par canal &amp; onde d’alertes</h2>
          <div className="chart-hero-figure" id="chart-live-total">{liveTotal}</div>
          <p className="subtitle" id="chart-live-sub">{liveSub}</p>
        </div>
        <div className="seg" role="tablist" aria-label="Métrique du graphique">
          <button type="button" className={chartMetric === 'count' ? 'active' : ''} onClick={() => setChartMetric('count')}>Opérations</button>
          <button type="button" className={chartMetric === 'volume' ? 'active' : ''} onClick={() => setChartMetric('volume')}>Volume MAD</button>
          <button type="button" className={chartMetric === 'alerts' ? 'active' : ''} onClick={() => setChartMetric('alerts')}>Alertes</button>
        </div>
      </div>

      <div className="chart-stage" id="chart-stage" ref={stageRef}>
        <svg
          ref={svgRef}
          className={`reactive-svg ${hasFocus ? 'has-focus' : ''}`}
          id="reactive-svg"
          viewBox={`0 0 ${w} ${h}`}
          role="img"
          aria-label="Courbes multi-séries PaySim"
          onMouseMove={handleMouseMove}
          onMouseLeave={() => setScrub(null)}
        >
          {[1, 0.66, 0.33, 0].map(f => {
            const y = zeroY - f * (topH - 8);
            return (
              <Fragment key={`t-${f}`}>
                <line className={f === 0 ? 'zero-line' : 'grid-line'} x1={padL} y1={y} x2={w - padR} y2={y} />
                <text className="axis-label" x={padL - 10} y={y + 4} textAnchor="end">{fmtTick(maxVal * f)}</text>
              </Fragment>
            );
          })}

          {[0.5, 1].map(f => {
            const y = zeroY + f * (botH - 8);
            return (
              <Fragment key={`b-${f}`}>
                <line className="grid-line" x1={padL} y1={y} x2={w - padR} y2={y} />
                <text className="axis-label" x={padL - 10} y={y + 4} textAnchor="end">{intFmt.format(Math.round(maxAlerts * f))}</text>
              </Fragment>
            );
          })}

          {mirrorList.map(m => (
            <path key={m.key} className="mirror-path" d={m.d} />
          ))}

          {seriesList.map(s => (
            <path
              key={s.key}
              className={`series-path ${hasFocus && focusedSeries === s.key ? 'focused' : ''}`}
              data-series={s.key}
              stroke={s.color}
              d={s.d}
            />
          ))}

          {days.map((day, idx) => (
            <text key={day} className="axis-label" x={xAt(idx)} y={zeroY + 16} textAnchor="middle">
              {`${day.slice(8, 10)}/${day.slice(5, 7)}`}
            </text>
          ))}

          {scrub ? (
            <>
              <line className="scrub-line" x1={scrub.pt.x} y1={padT} x2={scrub.pt.x} y2={mirrorBottom} style={{ opacity: 1 }} />
              <g>
                {scrub.pt.markers.map(m => (
                  <circle key={m.key} cx={scrub.pt.x} cy={m.y} r="4.5" fill={m.color} stroke="var(--bg-card)" strokeWidth="1.8" />
                ))}
              </g>
            </>
          ) : null}
        </svg>

        <div
          className={`chart-tooltip ${scrub ? 'visible' : ''}`}
          style={scrub ? { left: `${scrub.left}px` } : undefined}
        >
          {scrub ? (
            <>
              <div className="tt-head">
                <span>{scrub.pt.day}</span>
                <span>{intFmt.format(scrub.pt.summary?.alerts || 0)} al.</span>
              </div>
              {scrub.pt.markers.slice().sort((a, b) => b.v - a.v).map(m => (
                <div key={m.key} className="tt-row">
                  <span className="status-inline"><span className={`dot ${m.key}`} />{m.label}</span>
                  <strong>{chartMetric === 'volume' ? currency.format(m.v) : intFmt.format(m.v)}</strong>
                </div>
              ))}
            </>
          ) : null}
        </div>
      </div>

      <div className="chart-legend">
        {SERIES_META.map(s => (
          <button
            key={s.key}
            type="button"
            className={`legend-btn ${hiddenKeys.includes(s.key) ? 'muted' : ''}`}
            onClick={() => toggleSeries(s.key)}
            onMouseEnter={() => onHoverSeries?.(s.key)}
            onMouseLeave={() => onHoverSeries?.(null)}
          >
            <span className={`dot ${s.key}`} />
            <span>{s.label}</span>
          </button>
        ))}
      </div>
    </>
  );
}

export function ChannelSidebarCard({ stats, onHoverSeries, onJumpChannel, onJumpRisk }) {
  const byType = stats?.by_type || [];
  const max = Math.max(1, ...byType.map(t => t.count));
  const riskMap = Object.fromEntries((stats?.by_risk || []).map(r => [r.risk, r.count]));
  const totalRisk = Math.max(1, stats?.analyzed || 1);

  return (
    <section className="panel alive-item" style={{ '--stagger': 6, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
      <div>
        <div className="panel-header">
          <div>
            <h2>Répartition des canaux</h2>
            <p className="subtitle">Survolez pour isoler · cliquez pour filtrer</p>
          </div>
        </div>
        <div className="panel-body" style={{ paddingTop: 4 }}>
          <div className="ranked-list">
            {byType.map(t => (
              <button
                key={t.type}
                type="button"
                className="ranked-item"
                onMouseEnter={() => onHoverSeries?.(t.type)}
                onMouseLeave={() => onHoverSeries?.(null)}
                onClick={() => onJumpChannel?.(t.type)}
              >
                <div className="ranked-top">
                  <span className="ranked-name"><span className={`dot ${t.type}`} />{t.type}</span>
                  <span className="ranked-nums">{intFmt.format(t.count)} · {t.alerts} al.</span>
                </div>
                <div className="thin-rail">
                  <div className={`thin-fill ${t.type}`} style={{ width: `${Math.max(3, (t.count / max) * 100)}%` }} />
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="panel-body" style={{ borderTop: '1px solid var(--hairline)' }}>
        <h3 style={{ marginBottom: 10 }}>Niveaux de risque</h3>
        <div className="ranked-list">
          {[
            ['ELEVE', 'Élevé (≥ 75)'],
            ['MODERE', 'Modéré (35–74)'],
            ['FAIBLE', 'Faible (< 35)']
          ].map(([key, lbl]) => {
            const cnt = riskMap[key] || 0;
            const pct = (cnt / totalRisk) * 100;
            return (
              <button key={key} type="button" className="ranked-item" onClick={() => onJumpRisk?.(key)}>
                <div className="ranked-top">
                  <span className="ranked-name"><span className={`dot ${key}`} />{lbl}</span>
                  <span className="ranked-nums">{intFmt.format(cnt)} ({pct.toFixed(1)}%)</span>
                </div>
                <div className="thin-rail">
                  <div className={`thin-fill ${key}`} style={{ width: `${Math.max(2, pct)}%` }} />
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
