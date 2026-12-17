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

## Front-end de démonstration

Pour se connecter et tester le parcours CSV → détection → décision avec SQLite, utiliser le [tableau de bord connecté et son guide](frontend/README.md). FastAPI sert l’application sur le port 8000.

Une interface interactive en français est disponible dans `frontend/` : tableau de bord,
transactions, graphe, analyse temporelle, alertes, assistant simulé et import CSV.

```powershell
cd frontend
npm run dev
```

Ouvrir http://127.0.0.1:5173. Aucun paquet npm à installer. Voir
`frontend/README.md` pour les fonctionnalités et limites, et `docs/frontend-parcours.md`
pour les parcours et les contrats API proposés à utiliser pendant la conception UML.
