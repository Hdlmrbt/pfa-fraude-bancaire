import { useEffect, useRef, useState } from 'react';
import { api } from '../api';
import { shortId } from '../constants';
import { BotMessageBubble, UserMessageBubble } from './ChatFormattedText';
import { Icon, PageHeading } from './UiPrimitives';

export function AssistantView({ user, stats, pendingPrompt, onConsumePendingPrompt, chatHandlers }) {
  const [exchanges, setExchanges] = useState([]);
  const [topTx, setTopTx] = useState('TX-3');
  const [question, setQuestion] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const msgBoxRef = useRef(null);
  const inputRef = useRef(null);

  const topAcc = stats?.top_accounts?.[0]?.account || 'C985934102';

  useEffect(() => {
    window.scrollTo(0, 0);
    let active = true;
    Promise.all([api('assistant/history'), api('alerts?page=1')])
      .then(([hist, sampleAlerts]) => {
        if (!active) return;
        if (sampleAlerts?.[0]?.transaction_id) {
          setTopTx(sampleAlerts[0].transaction_id);
        }
        const ordered = [...(hist || [])].reverse().map(r => ({
          id: `h-${r.id}`,
          question: r.question,
          answer: r.answer,
          created: r.created
        }));
        setExchanges(ordered);
        setTimeout(() => inputRef.current?.focus(), 30);
      })
      .catch(err => {
        if (active) setError(err.message);
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const el = msgBoxRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [exchanges, sending]);

  const sendPrompt = async rawQ => {
    const q = String(rawQ || '').trim();
    if (!q || sending) return;
    setQuestion('');
    setError('');
    const tempId = `live-${Date.now()}`;
    setExchanges(prev => [...prev, { id: tempId, question: q, answer: null, created: '' }]);
    setSending(true);
    try {
      const res = await api('assistant/messages', { method: 'POST', json: { question: q } });
      const nowUtc = new Date().toISOString().slice(0, 19).replace('T', ' ');
      setExchanges(prev => prev.map(item => (
        item.id === tempId ? { ...item, answer: res.answer, created: nowUtc } : item
      )));
    } catch (err) {
      setExchanges(prev => prev.map(item => (
        item.id === tempId ? { ...item, error: err.message } : item
      )));
    } finally {
      setSending(false);
      inputRef.current?.focus();
    }
  };

  useEffect(() => {
    if (pendingPrompt) {
      const p = pendingPrompt;
      onConsumePendingPrompt?.();
      sendPrompt(p);
    }
  }, [pendingPrompt]);

  const handleSubmit = e => {
    e.preventDefault();
    sendPrompt(question);
  };

  return (
    <div className="assistant-screen">
      <PageHeading title="Assistant IA Gemini" contextMuted="Connecté aux données SQLite de l’agence" />
      {error ? <div className="info-block" style={{ color: 'var(--neg)', marginBottom: 12 }}>{error}</div> : null}

      <div className="assistant-split">
        <section className="panel chat-shell alive-item" style={{ '--stagger': 1 }}>
          <div className="chat-messages" id="messages" ref={msgBoxRef}>
            <div className="message">
              <div className="msg-sender"><span className="dot live" />Trace-Bot · Gemini</div>
              <div className="chat-body">
                <p className="chat-p">
                  Bonjour <strong>{user.name}</strong>. Posez-moi une question sur les flux PaySim : chaque compte ou transaction cité génère un bouton cliquable direct.
                </p>
              </div>
              <div className="msg-action-bar">
                <button type="button" className="button sm msg-chip" onClick={() => chatHandlers.onJumpGraph(topAcc)}>
                  <Icon name="graph" />Compte {topAcc} →
                </button>
                <button type="button" className="button sm msg-chip" onClick={() => chatHandlers.onOpenTx(topTx)}>
                  <Icon name="alert" />Alerte {shortId(topTx)} →
                </button>
                <button type="button" className="button sm msg-chip" onClick={() => chatHandlers.onJumpNav('alerts')}>
                  <Icon name="alert" />Centre d’alertes →
                </button>
              </div>
              <small className="msg-time">Google Gemini · Périmètre agence {user.agency}</small>
            </div>

            {exchanges.map(ex => (
              <div key={ex.id} style={{ display: 'contents' }}>
                <UserMessageBubble question={ex.question} />
                {ex.error ? (
                  <div className="message">
                    <div className="info-block" style={{ color: 'var(--neg)' }}>{ex.error}</div>
                  </div>
                ) : ex.answer !== null ? (
                  <BotMessageBubble
                    answer={ex.answer}
                    timestampStr={ex.created}
                    userRole={user.role}
                    handlers={chatHandlers}
                  />
                ) : (
                  <div className="message">
                    <div className="msg-sender"><span className="dot live" />Trace-Bot · Gemini</div>
                    <div className="typing-dots" aria-label="Analyse en cours"><i /><i /><i /></div>
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="suggestions">
            <button
              type="button"
              className="button sm"
              disabled={sending}
              onClick={() => sendPrompt('Dresse une synthèse des alertes PaySim les plus critiques avec les comptes impliqués')}
            >
              Synthèse &amp; comptes
            </button>
            <button
              type="button"
              className="button sm"
              disabled={sending}
              onClick={() => sendPrompt(`Analyse le profil de risque du compte ${topAcc}`)}
            >
              Analyser {topAcc}
            </button>
            <button
              type="button"
              className="button sm"
              disabled={sending}
              onClick={() => sendPrompt(`Explique pourquoi ${topTx} est suspecte et propose une observation d'enquête`)}
            >
              Expliquer {shortId(topTx)}
            </button>
          </div>

          <form id="ask" className="chat-input" onSubmit={handleSubmit}>
            <input
              ref={inputRef}
              name="question"
              maxLength={600}
              required
              value={question}
              onChange={e => setQuestion(e.target.value)}
              placeholder="Posez votre question à Gemini (comptes, transactions, alertes)…"
            />
            <button className="button primary" type="submit" disabled={sending}>
              {sending ? <><span className="btn-spinner" />Envoyer</> : 'Envoyer'}
            </button>
          </form>
        </section>

        <section className="panel assistant-side alive-item" style={{ '--stagger': 2 }}>
          <div className="panel-header">
            <div>
              <h2>Accès rapides comptes</h2>
              <p className="subtitle">Cliquez pour explorer ou analyser</p>
            </div>
          </div>
          <div className="panel-body" style={{ paddingTop: 4 }}>
            <div className="ranked-list">
              {(stats?.top_accounts || []).slice(0, 6).map(a => (
                <div key={a.account} className="ranked-item" style={{ gap: 6 }}>
                  <div className="ranked-top">
                    <span className="ranked-name mono">
                      <span className={`dot ${a.alerts ? 'ELEVE' : 'TRANSFER'}`} />
                      {a.account}
                    </span>
                    <span className="ranked-nums">{a.operations} op.</span>
                  </div>
                  <div className="actions" style={{ gap: 6 }}>
                    <button type="button" className="button sm msg-chip" onClick={() => chatHandlers.onJumpGraph(a.account)}>
                      <Icon name="graph" />Graphe
                    </button>
                    <button
                      type="button"
                      className="button sm msg-chip"
                      disabled={sending}
                      onClick={() => sendPrompt(`Analyse le compte ${a.account}`)}
                    >
                      <Icon name="chat" />Demander
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
