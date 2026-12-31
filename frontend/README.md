# ScamTrace — Interface Web React (React 19 + Vite 6)

Application monopage (**SPA React + Vite**) en français pour la supervision antifraude bancaire PaySim, connectée à l’API FastAPI.

## Architecture & Sécurité Frontend

- **React 19 + JSX strict (Anti-XSS)** : rendu intégralement déclaratif via le Virtual DOM React (`frontend/src/components/*.jsx`) avec **zéro** utilisation de `innerHTML` ou `dangerouslySetInnerHTML`, éliminant les injections DOM XSS sur les transactions, commentaires d’enquête et réponses LLM Gemini.
- **Sessions `HttpOnly` + Protection CSRF** : le jeton de session est stocké dans un cookie `HttpOnly; SameSite=Strict` (`scamtrace_session`, inaccessible au JavaScript et absent de `localStorage`/`sessionStorage`), accompagné de l’en-tête anti-CSRF `X-Requested-With: ScamTrace-React`.
- **En-têtes de sécurité HTTP (OWASP)** : `Content-Security-Policy` stricte (`script-src 'self'`, `frame-ancestors 'none'`), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff` et `Referrer-Policy`.

## Exécution rapide (Backend + Build React intégré)

Le bundle React précompilé dans `frontend/dist/` est servi automatiquement par FastAPI sur `http://127.0.0.1:8000` :

```powershell
.\.venv\Scripts\python -m uvicorn backend.api:app --host 127.0.0.1 --port 8000
```

## Développement Frontend avec Vite (Hot Reload)

Pour modifier les composants React dans `frontend/src/` avec rechargement à chaud sur `http://127.0.0.1:5173` (proxy automatique `/api` vers `:8000`) :

```powershell
cd frontend
npm install
npm run dev
```

Pour recompiler le bundle de production servi par FastAPI :

```powershell
cd frontend
npm run build
```
