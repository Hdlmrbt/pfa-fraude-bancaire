import { useEffect, useRef, useState } from 'react';
import { api, setMemoryToken } from '../api';
import { BrandFull, Icon } from './UiPrimitives';

export function LoginView({ theme, onToggleTheme, onLoginSuccess, externalEmail }) {
  const [mode, setMode] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const pwdRef = useRef(null);

  useEffect(() => {
    if (externalEmail) {
      setMode('login');
      setEmail(externalEmail);
      setTimeout(() => pwdRef.current?.focus(), 20);
    }
  }, [externalEmail]);

  const fillRole = addr => {
    setEmail(addr);
    setError('');
    pwdRef.current?.focus();
  };

  const handleLogin = async e => {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    setError('');
    try {
      const res = await api('auth/login', {
        method: 'POST',
        json: { email: email.trim(), password },
        anonymous: true,
        extraHeaders: { 'X-Cookie-Session': '1' }
      });
      setMemoryToken(res.access_token);
      const me = await api('auth/me');
      onLoginSuccess(me);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleForgot = e => {
    e.preventDefault();
    const trimmed = email.trim();
    if (!trimmed) return;
    setError('');
    setSuccess(`Si un compte actif correspond à ${trimmed}, un lien de réinitialisation a été envoyé.`);
  };

  if (mode === 'forgot') {
    return (
      <main className="login">
        <section className="login-card alive-item" style={{ '--stagger': 0 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
            <BrandFull />
          </div>
          <h1>Mot de passe oublié</h1>
          <p className="subtitle">Saisissez votre adresse professionnelle pour demander une réinitialisation</p>
          <form onSubmit={handleForgot}>
            <label className="field">
              Adresse e-mail
              <input
                name="email"
                type="email"
                autoComplete="username"
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
              />
            </label>
            {error ? <p className="form-error" role="alert">{error}</p> : null}
            {success ? <p className="form-success" role="status">{success}</p> : null}
            <button className="button primary" type="submit">Envoyer le lien</button>
          </form>
          <button
            type="button"
            className="link-button"
            onClick={() => { setMode('login'); setSuccess(''); setError(''); }}
          >
            ← Retour à la connexion
          </button>
        </section>
      </main>
    );
  }

  return (
    <main className="login">
      <section className="login-card alive-item" style={{ '--stagger': 0 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
          <BrandFull />
          <button
            type="button"
            className="icon-btn"
            onClick={onToggleTheme}
            aria-label="Changer de thème"
            title={theme === 'dark' ? 'Passer au thème clair' : 'Passer au thème sombre'}
          >
            <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
          </button>
        </div>

        <h1>Connexion agence</h1>
        <p className="subtitle">Supervision des flux transactionnels PaySim</p>

        <div className="quick-roles" aria-label="Comptes de démonstration">
          <button type="button" className="button sm" onClick={() => fillRole('analyst@scamtrace.test')}>Analyste</button>
          <button type="button" className="button sm" onClick={() => fillRole('manager@scamtrace.test')}>Responsable</button>
          <button type="button" className="button sm" onClick={() => fillRole('admin@scamtrace.test')}>Admin</button>
        </div>

        <form onSubmit={handleLogin}>
          <label className="field">
            Adresse e-mail
            <input
              name="email"
              type="email"
              autoComplete="username"
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="analyst@scamtrace.test"
              required
            />
          </label>
          <label className="field">
            Mot de passe
            <input
              ref={pwdRef}
              name="password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              required
            />
          </label>
          <div className="login-aux">
            <button
              type="button"
              className="link-button"
              onClick={() => { setMode('forgot'); setError(''); setSuccess(''); }}
            >
              Mot de passe oublié ?
            </button>
          </div>
          {error ? <p className="form-error" role="alert">{error}</p> : null}
          <button className="button primary" type="submit" disabled={loading}>
            {loading ? <><span className="btn-spinner" />Se connecter</> : 'Se connecter'}
          </button>
        </form>
      </section>
    </main>
  );
}
