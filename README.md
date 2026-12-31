# PFA : Plateforme intelligente de détection des fraudes bancaires

Détection de fraudes bancaires et suivi des transactions suspectes par Intelligence Artificielle
et analyse temporelle des graphes transactionnels.

## Objectifs

- Classifier chaque transaction (suspecte / normale) avec un score de prédiction
- Alertes en temps réel (API + WebSocket)
- Interface d'investigation : l'employé confirme la fraude ou clôture l'alerte
- Graphes de transactions et chronologie des opérations par client
- Rapports et statistiques par client (un client peut avoir plusieurs comptes)

## Jeu de données

**PaySim** (transactions de mobile money simulées), sur Kaggle :
« Synthetic Financial Datasets For Fraud Detection ».

1. Télécharger `paysim.csv` depuis Kaggle
2. Le placer dans `data/paysim.csv` (ce dossier n'est pas versionné)

## Installation

```bash
python -m venv .venv
source .venv/bin/activate        # Windows : .venv\Scripts\activate
pip install -r requirements.txt
jupyter notebook
```

## Structure

L’API FastAPI et son parcours de vérification sont décrits dans [le guide du backend](backend/README.md).

```
data/          jeu de données (non versionné)
notebooks/     exploration et modèles
src/           feature engineering, entraînement, graphes
backend/       API FastAPI + WebSocket
frontend/      tableau de bord et investigation
models/        modèles entraînés
docs/          rapport LaTeX, slides, diagrammes
```

## Avancement

- [ ] Exploration du dataset (`notebooks/01_exploration.ipynb`)
- [ ] Modèles de classification
- [ ] Graphe transactionnel
- [ ] Backend temps réel
- [ ] Frontend (dashboard, alertes, investigation)
- [ ] Rapport et présentation

## Front-end React + Vite

Pour se connecter et tester le parcours CSV → détection → décision avec SQLite, utiliser le [tableau de bord React et son guide](frontend/README.md). FastAPI sert directement le build React compilé (`frontend/dist/`) sur `http://127.0.0.1:8000`.

Une interface monopage **React 19 + Vite 6** en français est disponible dans `frontend/` : tableau de bord, performance des modèles IA & TreeSHAP, transactions, graphe réseau, chronologie, alertes, assistant Gemini et import CSV.

```powershell
# Démarrer le backend FastAPI (sert aussi le build React sur :8000)
.\.venv\Scripts\python -m uvicorn backend.api:app --host 127.0.0.1 --port 8000 --reload

# Optionnel : serveur de développement Vite Hot-Reload sur :5173
cd frontend
npm install
npm run dev
```

Voir `frontend/README.md` pour l’architecture React & les protections de sécurité (anti-XSS JSX, cookies `HttpOnly; SameSite=Strict`, protection CSRF et en-têtes CSP), et `docs/frontend-parcours.md` pour les parcours et contrats API.

confusion metrics
menu model IA
hyperparametres du model utilisé
protection de base de donnnées contre ingestion sql
feature extraction
imbalance dataset

si un compte est detecte qu'il ya une fraud on doit envoyé un message au client , mais pour faire ca on peut pas cree une interface client , seulement un envoie mail pour que le prof voit l'email de confirmation envoyé lors de detection d'une fraud .
donc tu ajoute un button dans l'administrateur pour charger des lignes de fraud et l'envoie de mail a moumniilyas6@gmail.com
et une gestion d'erreur si on click sur chargée 5000 operatinons pour q'on ne spam pas le mail .
