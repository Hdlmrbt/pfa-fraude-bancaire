import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../api';
import { ROBO_POS_KEY, intFmt } from '../constants';
import { BotMessageBubble, UserMessageBubble } from './ChatFormattedText';
import { Icon } from './UiPrimitives';

export function TraceBot({ user, stats, chatHandlers, onFillLoginEmail, open, setOpen }) {
  const [greet, setGreet] = useState(true);
  const [dragging, setDragging] = useState(false);
  const [pos, setPos] = useState(null);
  const [drawerStyle, setDrawerStyle] = useState({});
  const [messages, setMessages] = useState([]);
  const [inputVal, setInputVal] = useState('');

  const dockRef = useRef(null);
  const drawerRef = useRef(null);
  const tiltRef = useRef(null);
  const pupilsRef = useRef(null);
  const msgsRef = useRef(null);
  const inputRef = useRef(null);
  const dragRef = useRef(null);

  const clampPos = useCallback((x, y) => {
    const maxX = Math.max(12, window.innerWidth - 92);
    const maxY = Math.max(12, window.innerHeight - 106);
    return { x: Math.min(maxX, Math.max(12, x)), y: Math.min(maxY, Math.max(12, y)) };
  }, []);

  const updateDrawerPosition = useCallback(() => {
    const dock = dockRef.current;
    const drawer = drawerRef.current;
    if (!dock || !drawer) return;
    const r = dock.getBoundingClientRect();
    const dw = Math.min(350, window.innerWidth * 0.9);
    const dh = drawer.offsetHeight || 360;
    let left = r.left + r.width / 2 > window.innerWidth / 2 ? r.right - dw : r.left;
    left = Math.min(window.innerWidth - dw - 12, Math.max(12, left));
    let top = r.top > dh + 20 ? r.top - dh - 12 : r.bottom + 12;
    top = Math.min(window.innerHeight - dh - 12, Math.max(12, top));
    setDrawerStyle({ left: `${left}px`, top: `${top}px` });
  }, []);

  // Greeting speech bubble timer + restore saved drag coordinates
  useEffect(() => {
    const t = setTimeout(() => setGreet(false), 3800);
    try {
      const saved = JSON.parse(localStorage.getItem(ROBO_POS_KEY) || 'null');
      if (saved && typeof saved.x === 'number' && typeof saved.y === 'number') {
        setPos(clampPos(saved.x, saved.y));
      }
    } catch {}
    return () => clearTimeout(t);
  }, [clampPos]);

  // Reset conversation when user logs in/out
  useEffect(() => {
    setMessages([]);
  }, [user?.id]);

  // Keep drawer aligned & scroll to newest message
  useEffect(() => {
    if (open) {
      updateDrawerPosition();
      setTimeout(() => {
        updateDrawerPosition();
        if (msgsRef.current) msgsRef.current.scrollTop = msgsRef.current.scrollHeight;
        inputRef.current?.focus();
      }, 20);
    }
  }, [open, messages, pos, updateDrawerPosition]);

  // Resize clamp + cursor eye tracking
  useEffect(() => {
    const onResize = () => {
      setPos(prev => (prev ? clampPos(prev.x, prev.y) : null));
    };
    const onPointerMove = e => {
      const dock = dockRef.current;
      const pupils = pupilsRef.current;
      if (!dock || !pupils) return;
      const r = dock.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + 34;
      const ang = Math.atan2(e.clientY - cy, e.clientX - cx);
      const dist = Math.min(1, Math.hypot(e.clientX - cx, e.clientY - cy) / 260);
      const ox = (Math.cos(ang) * 3.2 * dist).toFixed(2);
      const oy = (Math.sin(ang) * 2.1 * dist).toFixed(2);
      pupils.setAttribute('transform', `translate(${ox}, ${oy})`);
    };
    window.addEventListener('resize', onResize);
    document.addEventListener('pointermove', onPointerMove, { passive: true });
    return () => {
      window.removeEventListener('resize', onResize);
      document.removeEventListener('pointermove', onPointerMove);
    };
  }, [clampPos]);

  const topAcc = stats?.top_accounts?.[0]?.account || 'C985934102';

  const defaultGreeting = user
    ? (user.role === 'admin'
        ? `Bonjour ${user.name} ! Depuis votre espace Admin, vous pouvez charger 5 000 lignes PaySim, ajuster le seuil d’alerte ou gérer les analystes.`
        : `Bonjour ${user.name} ! Posez-moi une question sur les ${intFmt.format(stats?.alerts || 0)} alertes PaySim ou sur un compte comme ${topAcc}.`)
    : '';

  const askTraceBot = async question => {
    const q = String(question || '').trim();
    if (!q) return;
    const base = messages.length ? messages : (user ? [{ id: 'init', from: 'bot', text: defaultGreeting }] : []);
    const typingId = `typ-${Date.now()}`;
    setMessages([...base, { id: `u-${Date.now()}`, from: 'user', text: q }, { id: typingId, from: 'bot', typing: true, text: '' }]);

    if (!user) {
      setMessages(prev => prev.map(m => (m.id === typingId ? { ...m, typing: false, text: 'Connectez-vous d’abord pour interroger la base SQLite de votre agence.' } : m)));
      return;
    }
    if (user.role === 'admin') {
      try {
        const s = stats || await api('dashboard');
        setMessages(prev => prev.map(m => (
          m.id === typingId
            ? { ...m, typing: false, text: `Agence **${user.agency}** : **${intFmt.format(s.transactions)}** transactions chargées, **${intFmt.format(s.alerts)}** alertes actives.` }
            : m
        )));
      } catch (err) {
        setMessages(prev => prev.map(m => (m.id === typingId ? { ...m, typing: false, text: err.message } : m)));
      }
      return;
    }
    try {
      const res = await api('assistant/messages', { method: 'POST', json: { question: q } });
      setMessages(prev => prev.map(m => (m.id === typingId ? { ...m, typing: false, text: res.answer } : m)));
    } catch (err) {
      setMessages(prev => prev.map(m => (m.id === typingId ? { ...m, typing: false, text: err.message } : m)));
    }
  };

  const handlePointerDown = e => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const dock = dockRef.current;
    if (!dock) return;
    const rect = dock.getBoundingClientRect();
    dragRef.current = {
      id: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origX: rect.left,
      origY: rect.top,
      lastX: e.clientX,
      moved: false
    };
    dock.setPointerCapture(e.pointerId);
    setDragging(true);
  };

  const handlePointerMove = e => {
    const st = dragRef.current;
    if (!st || e.pointerId !== st.id) return;
    const dx = e.clientX - st.startX;
    const dy = e.clientY - st.startY;
    if (Math.hypot(dx, dy) > 6) st.moved = true;
    if (st.moved) {
      const vx = Math.max(-14, Math.min(14, (e.clientX - st.lastX) * 0.85));
      st.lastX = e.clientX;
      if (tiltRef.current) tiltRef.current.style.transform = `rotate(${vx.toFixed(1)}deg)`;
      setPos(clampPos(st.origX + dx, st.origY + dy));
    }
  };

  const finishDrag = e => {
    const st = dragRef.current;
    if (!st || e.pointerId !== st.id) return;
    setDragging(false);
    if (tiltRef.current) tiltRef.current.style.transform = '';
    if (st.moved) {
      const r = dockRef.current?.getBoundingClientRect();
      if (r) {
        localStorage.setItem(ROBO_POS_KEY, JSON.stringify({ x: Math.round(r.left), y: Math.round(r.top) }));
      }
    } else {
      setOpen(prev => !prev);
    }
    dragRef.current = null;
  };

  const drawerHandlers = {
    onJumpGraph: acc => { setOpen(false); chatHandlers.onJumpGraph(acc); },
    onJumpAccountTx: acc => { setOpen(false); chatHandlers.onJumpAccountTx(acc); },
    onOpenTx: tx => { setOpen(false); chatHandlers.onOpenTx(tx); },
    onJumpChannel: ch => { setOpen(false); chatHandlers.onJumpChannel(ch); },
    onJumpNav: nav => { setOpen(false); chatHandlers.onJumpNav(nav); }
  };

  const displayMessages = messages.length
    ? messages
    : (user ? [{ id: 'init', from: 'bot', text: defaultGreeting }] : []);

  return (
    <>
      <div
        ref={dockRef}
        id="robo-dock"
        className={`robo-dock ${greet ? 'greet' : ''} ${dragging ? 'is-dragging' : ''} ${open ? 'drawer-open' : ''}`}
        style={pos ? { left: `${pos.x}px`, top: `${pos.y}px`, right: 'auto', bottom: 'auto' } : undefined}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishDrag}
        onPointerCancel={finishDrag}
      >
        <div className="robo-speech" id="robo-speech">Salut ! Déplace-moi ou clique pour discuter</div>
        <button type="button" className="robo-btn" id="robo-trigger" aria-label="Assistant robot ScamTrace">
          <svg className="robo-svg" viewBox="0 0 96 108" role="img" aria-hidden="true">
            <defs>
              <linearGradient id="roboArmor" x1="20" y1="12" x2="74" y2="92" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#f8fafc" />
                <stop offset="55%" stopColor="#cbd5e1" />
                <stop offset="100%" stopColor="#94a3b8" />
              </linearGradient>
              <linearGradient id="roboCore" x1="34" y1="50" x2="62" y2="78" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#1e3a8a" />
                <stop offset="100%" stopColor="#3b82f6" />
              </linearGradient>
              <linearGradient id="roboVisor" x1="30" y1="24" x2="66" y2="44" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#0f172a" />
                <stop offset="100%" stopColor="#1e3a8a" />
              </linearGradient>
            </defs>

            <ellipse className="robo-ground-shadow" cx="48" cy="102" rx="22" ry="4.5" fill="#0f172a" />

            <g className="robo-body-float" ref={tiltRef}>
              <line x1="48" y1="11" x2="48" y2="19" stroke="#94a3b8" strokeWidth="2.6" strokeLinecap="round" />
              <circle className="robo-antenna-tip" cx="48" cy="9" r="4.2" fill="#3b82f6" />
              <circle cx="46.8" cy="7.8" r="1.3" fill="#ffffff" opacity="0.8" />

              <g className="robo-wave-arm">
                <circle cx="65" cy="54" r="4.5" fill="#64748b" />
                <path d="M 66 54 Q 78 46 80 33" fill="none" stroke="url(#roboArmor)" strokeWidth="7" strokeLinecap="round" />
                <g transform="translate(80, 31)">
                  <circle cx="0" cy="0" r="5" fill="url(#roboArmor)" stroke="#64748b" strokeWidth="0.8" />
                  <line x1="-3" y1="-4" x2="-5" y2="-9" stroke="#e2e8f0" strokeWidth="2.2" strokeLinecap="round" />
                  <line x1="0" y1="-5" x2="0" y2="-10.5" stroke="#e2e8f0" strokeWidth="2.2" strokeLinecap="round" />
                  <line x1="3" y1="-4" x2="5.5" y2="-8.5" stroke="#e2e8f0" strokeWidth="2.2" strokeLinecap="round" />
                  <line x1="-4.5" y1="-1" x2="-8.5" y2="-3.5" stroke="#e2e8f0" strokeWidth="2.2" strokeLinecap="round" />
                </g>
              </g>

              <g>
                <circle cx="31" cy="54" r="4.5" fill="#64748b" />
                <path d="M 30 54 Q 21 62 24 73" fill="none" stroke="url(#roboArmor)" strokeWidth="6.8" strokeLinecap="round" />
                <circle cx="24.5" cy="74" r="4.4" fill="#e2e8f0" stroke="#64748b" strokeWidth="0.8" />
              </g>

              <path d="M 41 78 L 39 90" stroke="#64748b" strokeWidth="5.5" strokeLinecap="round" />
              <path d="M 55 78 L 57 90" stroke="#64748b" strokeWidth="5.5" strokeLinecap="round" />
              <rect x="34" y="88" width="10" height="6" rx="3" fill="url(#roboArmor)" stroke="#64748b" strokeWidth="0.8" />
              <rect x="52" y="88" width="10" height="6" rx="3" fill="url(#roboArmor)" stroke="#64748b" strokeWidth="0.8" />
              <ellipse cx="39" cy="95.5" rx="3.5" ry="1.6" fill="#38bdf8" opacity="0.85" />
              <ellipse cx="57" cy="95.5" rx="3.5" ry="1.6" fill="#38bdf8" opacity="0.85" />

              <rect x="32" y="48" width="32" height="31" rx="12" fill="url(#roboArmor)" stroke="#64748b" strokeWidth="1" />
              <rect x="37" y="53" width="22" height="17" rx="7" fill="#0f172a" />
              <circle cx="48" cy="61.5" r="5.5" fill="url(#roboCore)" />
              <path d="M 46.2 59.5 H 49.5 A 1.2 1.2 0 0 1 49.5 61.5 H 46.8 A 1.2 1.2 0 0 0 46.8 63.8 H 50.2" fill="none" stroke="#ffffff" strokeWidth="1.3" strokeLinecap="round" />

              <rect x="44" y="43" width="8" height="6" rx="2" fill="#64748b" />

              <rect x="22" y="28" width="5" height="12" rx="2.5" fill="url(#roboCore)" />
              <rect x="69" y="28" width="5" height="12" rx="2.5" fill="url(#roboCore)" />
              <rect x="25" y="18" width="46" height="28" rx="14" fill="url(#roboArmor)" stroke="#64748b" strokeWidth="1" />

              <rect x="30" y="23" width="36" height="19" rx="9.5" fill="url(#roboVisor)" />
              <path d="M 34 25.5 H 52" stroke="#ffffff" strokeWidth="1.2" strokeLinecap="round" opacity="0.22" />

              <g id="robo-pupils" ref={pupilsRef}>
                <g className="robo-eyes">
                  <ellipse cx="41" cy="32.5" rx="3.4" ry="3.8" fill="#38bdf8" />
                  <ellipse cx="55" cy="32.5" rx="3.4" ry="3.8" fill="#38bdf8" />
                  <circle cx="42" cy="31.2" r="1.1" fill="#ffffff" />
                  <circle cx="56" cy="31.2" r="1.1" fill="#ffffff" />
                </g>
                <path d="M 44 38 Q 48 41.2 52 38" fill="none" stroke="#38bdf8" strokeWidth="1.6" strokeLinecap="round" />
              </g>
            </g>
          </svg>
        </button>
      </div>

      <aside
        ref={drawerRef}
        id="robo-drawer"
        className={`robo-drawer ${open ? 'open' : ''}`}
        style={drawerStyle}
        aria-label="Assistant rapide Trace-Bot"
      >
        <div className="robo-drawer-head">
          <div>
            <strong><span className="dot live" />Trace-Bot · Assistant</strong>
            <small>Déplaçable partout sur votre écran</small>
          </div>
          <button
            type="button"
            className="icon-btn"
            style={{ color: '#fff' }}
            aria-label="Fermer"
            onClick={() => setOpen(false)}
          >
            <Icon name="close" />
          </button>
        </div>

        <div className="robo-drawer-msgs" id="robo-msgs" ref={msgsRef}>
          {!user ? (
            <div className="message">
              Bonjour ! Je suis <strong>Trace-Bot</strong>. Connectez-vous avec un profil Analyste, Responsable ou Admin pour interroger les données PaySim en direct.
            </div>
          ) : (
            displayMessages.map(m => (
              m.from === 'user' ? (
                <UserMessageBubble key={m.id} question={m.text} />
              ) : m.typing ? (
                <div key={m.id} className="message">
                  <div className="msg-sender"><span className="dot live" />Trace-Bot · Gemini</div>
                  <div className="typing-dots"><i /><i /><i /></div>
                </div>
              ) : (
                <BotMessageBubble
                  key={m.id}
                  answer={m.text}
                  userRole={user.role}
                  handlers={drawerHandlers}
                />
              )
            ))
          )}
        </div>

        <div className="robo-drawer-chips" id="robo-chips">
          {!user ? (
            <>
              <button type="button" className="button sm" onClick={() => onFillLoginEmail?.('analyst@scamtrace.test')}>
                Profil Analyste
              </button>
              <button type="button" className="button sm" onClick={() => onFillLoginEmail?.('manager@scamtrace.test')}>
                Profil Responsable
              </button>
            </>
          ) : user.role === 'admin' ? (
            <>
              <button type="button" className="button sm" onClick={() => drawerHandlers.onJumpNav('imports')}>
                Import PaySim
              </button>
              <button type="button" className="button sm" onClick={() => drawerHandlers.onJumpNav('settings')}>
                Seuil &amp; audit
              </button>
            </>
          ) : (
            <>
              <button type="button" className="button sm" onClick={() => askTraceBot('Synthèse des alertes avec comptes principaux')}>
                Synthèse
              </button>
              <button type="button" className="button sm" onClick={() => askTraceBot(`Analyse le compte ${topAcc}`)}>
                {topAcc}
              </button>
              <button type="button" className="button sm" onClick={() => drawerHandlers.onJumpNav('assistant')}>
                Plein écran →
              </button>
            </>
          )}
        </div>

        <form
          className="robo-drawer-form"
          onSubmit={e => {
            e.preventDefault();
            const q = inputVal.trim();
            if (!q) return;
            setInputVal('');
            askTraceBot(q);
          }}
        >
          <input
            ref={inputRef}
            name="q"
            maxLength={400}
            value={inputVal}
            onChange={e => setInputVal(e.target.value)}
            placeholder="Ex. : Synthèse des alertes…"
            required
          />
          <button className="button sm primary" type="submit">Envoyer</button>
        </form>
      </aside>
    </>
  );
}
