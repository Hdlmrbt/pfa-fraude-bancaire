# API ScamTrace

Depuis la racine du projet, avec Python 3.11+ sur Windows :

```powershell
py -m venv .venv
.\.venv\Scripts\python -m pip install -r backend/requirements.txt
.\.venv\Scripts\python -m backend.db
.\.venv\Scripts\python -m uvicorn backend.api:app --host 127.0.0.1 --port 8000
```

La troisième commande crée le premier administrateur et demande son agence et son mot de passe. Elle s’exécute une seule fois par base. Les données sont enregistrées dans `data/scamtrace.sqlite3`. Définir `SCAMTRACE_DB` pour choisir un autre fichier. La documentation interactive se trouve sur http://127.0.0.1:8000/docs.

## Essayer le parcours des diagrammes

1. Appeler `POST /api/auth/login` avec `email` et `password`. Copier `access_token` dans **Authorize**. La session expire après huit heures et peut être révoquée par déconnexion. Un changement de rôle ou une désactivation révoque les sessions de l’utilisateur.
2. Comme administrateur, créer un analyste et un responsable avec `POST /api/users`. Fournir `email`, `name`, `password` et `role` (`analyst` ou `manager`). Ils appartiennent à l’agence de l’administrateur. Le seuil initial est 75/100.
3. Envoyer ce texte à `POST /api/imports` avec le type `text/csv` :

```csv
id,source,target,amount,type,date
TX-1,A,H,100,TRANSFER,2026-01-01T09:01:00Z
TX-2,B,H,200,TRANSFER,2026-01-01T09:02:00Z
TX-3,H,X,60000,TRANSFER,2026-01-01T09:03:00Z
```

4. Se connecter comme analyste et remplacer le jeton dans **Authorize**. Appeler `POST /api/detections`. Sur une base neuve, TX-3 obtient 85/100 : le montant apporte 40 points et les deux comptes émetteurs distincts dans l’heure précédente en apportent 45. Le serveur crée une alerte et une notification de test destinée au titulaire du compte H.
5. Consulter `GET /api/alerts` et `GET /api/accounts/H/graph`. Ouvrir le dossier puis appeler `PATCH /api/alerts/{aid}` avec `{"expected_status":"NOUVELLE","status":"EN_COURS","observation":"Contrôle des transferts entrants"}`. Pour ajouter une observation en cours d’enquête, conserver `EN_COURS` dans les deux champs.
6. Comme responsable, passer de `EN_COURS` à `CONFIRMEE`, puis de `CONFIRMEE` à `CLOTUREE`. Un dossier rejeté peut également être clôturé. L’historique conserve l’auteur, la date, le statut précédent et l’observation. Un statut attendu périmé renvoie HTTP 409.
7. Consulter `GET /api/reports` pour le bilan de l’agence. Avec un profil d’investigation, envoyer `{"question":"Pourquoi TX-3 ?"}` à `POST /api/assistant/messages` pour retrouver le score et ses motifs.

## Données et périmètre

- Les clients sont des destinataires externes, selon le diagramme de cas d’utilisation et le cahier des charges. Les rôles internes sont administrateur, analyste et responsable d’agence. Toutes les consultations métier sont limitées à l’agence de la session.
- L’import CSV est atomique (5 Mo maximum par requête). La validation porte sur les colonnes, le montant positif à deux décimales au plus, les dates et les identifiants. Un doublon identique est ignoré. Une réutilisation contradictoire d’identifiant annule le lot. Les montants sont stockés en centimes.
- Les colonnes facultatives `source_client` et `target_client` permettent de relier plusieurs comptes à un client fictif. À défaut, chaque nouveau compte reçoit un titulaire fictif distinct.
- Pour PaySim, `step=1` représente le 13 novembre 2026 à 00:00 UTC dans cette démo. Les identifiants synthétiques sont stables pour un même fichier réimporté dans le même ordre. Pour des fichiers réordonnés ou découpés, utiliser le format standard avec identifiants explicites.
- Les graphes dirigés et chronologies acceptent `from` inclus et `to` exclu. Chaque transfert garde son identifiant. La réponse signale toute troncature au-delà de 500 opérations.
- La référence `baseline-v1` est un moteur de règles explicables. Le troisième signal ajoute 35 points après trois envois dans l’heure précédente. Le score est plafonné à 100. Les transactions futures ou simultanées sont exclues de l’historique de calcul. Un résultat déjà enregistré conserve son score, même en cas d’import tardif ou de changement de seuil.
- Les notifications sont enregistrées dans SQLite par un canal simulé. L’assistant utilise des réponses structurées et conserve l’historique par utilisateur. Le [tableau de bord connecté](../frontend/README.md) permet de tester les imports et les décisions. L’entraînement et l’évaluation du modèle ML, l’intégration d’un LLM et le WebSocket constituent les étapes suivantes.

## Test d’intégration HTTP

```powershell
.\.venv\Scripts\python -m pip install -r backend/requirements-test.txt
.\.venv\Scripts\python -m unittest backend.test_api
```

Le test utilise une base temporaire et exerce les droits, le cloisonnement des agences, l’import, la détection, les décisions et la déconnexion.
