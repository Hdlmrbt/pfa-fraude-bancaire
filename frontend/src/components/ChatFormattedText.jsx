import { Fragment } from 'react';
import { shortId } from '../constants';
import { Icon } from './UiPrimitives';

/**
 * Pure React JSX Chat Markdown & Clickable Entity Renderer
 * Zero innerHTML / dangerouslySetInnerHTML: immune to XSS injection from DB or LLM output.
 */
function renderEntityTokens(text, interactive, handlers, keyPrefix = '') {
  const regex = /\b((?:PS|TX)-[A-Za-z0-9_-]{1,64})\b|\b([CM]\d{4,})\b/g;
  const parts = [];
  let lastIndex = 0;
  let match;
  let i = 0;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const [full, tx, acc] = match;
    const key = `${keyPrefix}-ent-${i++}`;
    if (!interactive) {
      parts.push(<code key={key} className="chat-code">{full}</code>);
    } else if (tx) {
      parts.push(
        <button
          key={key}
          type="button"
          className="chat-entity-chip"
          onClick={() => handlers?.onOpenTx?.(tx)}
          title={`Ouvrir ${tx}`}
        >
          <span className="dot CASH_OUT" />
          {shortId(tx)} ↗
        </button>
      );
    } else if (acc) {
      const up = acc.toUpperCase();
      parts.push(
        <button
          key={key}
          type="button"
          className="chat-entity-chip"
          onClick={() => handlers?.onJumpGraph?.(up)}
          title={`Ouvrir le compte ${up}`}
        >
          <span className="dot TRANSFER" />
          {up} ↗
        </button>
      );
    }
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }
  return parts;
}

function renderInlineLine(rawLine, interactive, handlers, lineKey = 'l') {
  const regex = /`([^`\n]+)`|\*\*([^*\n]+)\*\*|\b((?:PS|TX)-[A-Za-z0-9_-]{1,64})\b|\b([CM]\d{4,})\b/g;
  const nodes = [];
  let lastIndex = 0;
  let match;
  let idx = 0;

  while ((match = regex.exec(rawLine)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(rawLine.slice(lastIndex, match.index));
    }
    const [full, code, bold, tx, acc] = match;
    const key = `${lineKey}-${idx++}`;

    if (code !== undefined) {
      const trimmed = code.trim();
      if (interactive && /^[CM]\d{4,}$/i.test(trimmed)) {
        const up = trimmed.toUpperCase();
        nodes.push(
          <button
            key={key}
            type="button"
            className="chat-entity-chip"
            onClick={() => handlers?.onJumpGraph?.(up)}
            title={`Ouvrir le compte ${up}`}
          >
            <span className="dot TRANSFER" />
            {up} ↗
          </button>
        );
      } else if (interactive && /^(?:PS|TX)-[A-Za-z0-9_-]{1,64}$/i.test(trimmed)) {
        nodes.push(
          <button
            key={key}
            type="button"
            className="chat-entity-chip"
            onClick={() => handlers?.onOpenTx?.(trimmed)}
            title={`Ouvrir ${trimmed}`}
          >
            <span className="dot CASH_OUT" />
            {shortId(trimmed)} ↗
          </button>
        );
      } else {
        nodes.push(<code key={key} className="chat-code">{code}</code>);
      }
    } else if (bold !== undefined) {
      nodes.push(
        <strong key={key}>
          {renderEntityTokens(bold, interactive, handlers, key)}
        </strong>
      );
    } else if (tx !== undefined && interactive) {
      nodes.push(
        <button
          key={key}
          type="button"
          className="chat-entity-chip"
          onClick={() => handlers?.onOpenTx?.(tx)}
          title={`Ouvrir ${tx}`}
        >
          <span className="dot CASH_OUT" />
          {shortId(tx)} ↗
        </button>
      );
    } else if (acc !== undefined && interactive) {
      const up = acc.toUpperCase();
      nodes.push(
        <button
          key={key}
          type="button"
          className="chat-entity-chip"
          onClick={() => handlers?.onJumpGraph?.(up)}
          title={`Ouvrir le compte ${up}`}
        >
          <span className="dot TRANSFER" />
          {up} ↗
        </button>
      );
    } else {
      nodes.push(full);
    }

    lastIndex = regex.lastIndex;
  }

  if (lastIndex < rawLine.length) {
    nodes.push(rawLine.slice(lastIndex));
  }
  return nodes;
}

export function ChatFormattedBody({ text, interactive = true, handlers }) {
  const lines = String(text ?? '').replace(/\r\n/g, '\n').split('\n');
  const blocks = [];
  let para = [];
  let list = [];
  let bIdx = 0;

  const flushPara = () => {
    if (para.length) {
      const items = para;
      para = [];
      blocks.push(
        <p key={`p-${bIdx++}`} className="chat-p">
          {items.map((lineNodes, i) => (
            <Fragment key={i}>
              {i > 0 ? <br /> : null}
              {lineNodes}
            </Fragment>
          ))}
        </p>
      );
    }
  };

  const flushList = () => {
    if (list.length) {
      const items = list;
      list = [];
      blocks.push(
        <ul key={`ul-${bIdx++}`} className="chat-list">
          {items.map((liNodes, i) => <li key={i}>{liNodes}</li>)}
        </ul>
      );
    }
  };

  lines.forEach((raw, lIdx) => {
    const trimmed = raw.trim();
    if (!trimmed) {
      flushPara();
      flushList();
      return;
    }
    const headMatch = trimmed.match(/^#{1,3}\s+(.*)$/);
    if (headMatch) {
      flushPara();
      flushList();
      blocks.push(
        <div key={`h-${bIdx++}`} className="chat-heading">
          {renderInlineLine(headMatch[1], interactive, handlers, `h-${lIdx}`)}
        </div>
      );
      return;
    }
    const listMatch = trimmed.match(/^(?:[-*•]|\d+[.)])\s+(.*)$/);
    if (listMatch) {
      flushPara();
      list.push(renderInlineLine(listMatch[1], interactive, handlers, `li-${lIdx}`));
      return;
    }
    flushList();
    para.push(renderInlineLine(trimmed, interactive, handlers, `p-${lIdx}`));
  });

  flushPara();
  flushList();

  return (
    <div className="chat-body">
      {blocks.length ? blocks : <p className="chat-p" />}
    </div>
  );
}

export function BotMessageBubble({ answer, timestampStr = '', userRole, handlers }) {
  const txt = String(answer ?? '');
  const badges = [];
  if (/fraude|élevé|critique|alerte|vidage/i.test(txt)) {
    badges.push(<span key="fraud" className="trust-pill fraud">Fraude</span>);
  }
  if (/suspect|modéré|surveillance|écart/i.test(txt)) {
    badges.push(<span key="warn" className="trust-pill warn">Suspect</span>);
  }
  if (/\bsûr\b|faible|normal|conforme|0 alerte/i.test(txt)) {
    badges.push(<span key="safe" className="trust-pill safe">Sûr</span>);
  }

  const actionButtons = [];
  if (userRole && userRole !== 'admin') {
    const accounts = [...new Set((txt.match(/\b[CM]\d{4,}\b/gi) || []).map(a => a.toUpperCase()))].slice(0, 4);
    const txs = [...new Set(txt.match(/\b(?:PS|TX)-[A-Za-z0-9_-]{1,64}\b/gi) || [])].slice(0, 3);
    const channels = [...new Set(txt.match(/\b(?:TRANSFER|CASH_OUT|PAYMENT|CASH_IN|DEBIT)\b/g) || [])].slice(0, 2);

    accounts.forEach(acc => {
      actionButtons.push(
        <button key={`acc-${acc}`} type="button" className="button sm msg-chip" onClick={() => handlers?.onJumpGraph?.(acc)}>
          <Icon name="graph" />Compte {acc} →
        </button>
      );
    });
    if (accounts.length === 1) {
      actionButtons.push(
        <button key={`acctx-${accounts[0]}`} type="button" className="button sm msg-chip" onClick={() => handlers?.onJumpAccountTx?.(accounts[0])}>
          <Icon name="transactions" />Transactions {accounts[0]}
        </button>
      );
    }
    txs.forEach(tx => {
      actionButtons.push(
        <button key={`tx-${tx}`} type="button" className="button sm msg-chip" onClick={() => handlers?.onOpenTx?.(tx)}>
          <Icon name="alert" />Ouvrir {shortId(tx)} →
        </button>
      );
    });
    if (actionButtons.length < 3) {
      channels.forEach(ch => {
        actionButtons.push(
          <button key={`ch-${ch}`} type="button" className="button sm msg-chip" onClick={() => handlers?.onJumpChannel?.(ch)}>
            <span className={`dot ${ch}`} />Flux {ch} →
          </button>
        );
      });
    }
    if (!txs.length && /\balertes?\b/i.test(txt) && actionButtons.length < 4) {
      actionButtons.push(
        <button key="nav-alerts" type="button" className="button sm msg-chip" onClick={() => handlers?.onJumpNav?.('alerts')}>
          <Icon name="alert" />Centre d’alertes →
        </button>
      );
    }
  }

  return (
    <div className="message">
      <div className="msg-sender"><span className="dot TRANSFER" />Trace-Bot · Gemini</div>
      <ChatFormattedBody text={answer} interactive handlers={handlers} />
      {badges.length ? (
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>{badges}</div>
      ) : null}
      {actionButtons.length ? <div className="msg-action-bar">{actionButtons}</div> : null}
      {timestampStr ? <small className="msg-time mono">{timestampStr} UTC</small> : null}
    </div>
  );
}

export function UserMessageBubble({ question }) {
  return (
    <div className="message user">
      <ChatFormattedBody text={question} interactive={false} />
    </div>
  );
}
