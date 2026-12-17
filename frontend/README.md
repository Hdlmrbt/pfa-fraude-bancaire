# ScamTrace — Interface web

L’interface s’inspire de [BankDash par Seju](https://www.figma.com/community/file/1323695683687017923).
Les écrans de référence et le logo sont dans [ScamTrace sur Figma](https://www.figma.com/design/Jp0HvmL57vB8Jw15mzDr5i).

Application web en français, en HTML, CSS et JavaScript natif. Aucune dépendance npm à installer. Node.js 20 ou supérieur suffit pour le serveur local.

## Tableau de bord connecté

FastAPI sert directement l’interface sur http://127.0.0.1:8000. Installer Python et les dépendances selon le [guide backend](../backend/README.md). Pour préparer une agence fictive et ses trois utilisateurs depuis la racine du projet :

```powershell
$env:SCAMTRACE_DB = Join-Path $PWD 'data/workflow.sqlite3'
.\.venv\Scripts\python -m backend.demo_accounts
.\.venv\Scripts\python -m uvicorn backend.api:app --host 127.0.0.1 --port 8000
```

Exécuter la création des comptes une seule fois. Les identifiants générés se trouvent dans `data/workflow.logins.txt`, exclu de Git et des fichiers servis par HTTP. Pour redémarrer, réutiliser le même chemin de base et la commande Uvicorn.

1. Administrateur : se connecter, choisir un CSV ou « Importer l’exemple », puis se déconnecter.
2. Analyste : lancer la détection depuis la vue d’ensemble, examiner TX-3, choisir « En cours », ajouter une observation et enregistrer.
3. Responsable : ouvrir le dossier, le confirmer, puis le rouvrir pour le clôturer. L’historique conserve chaque décision.

Le serveur fixe le rôle et l’agence. L’espace connecté affiche les données SQLite, y compris les alertes et les notifications simulées. Le jeton de session est conservé dans l’onglet et révoqué à la déconnexion.

## Serveur de développement facultatif

Depuis la racine du projet :

```powershell
cd frontend
npm run dev
```

Ouvrir http://127.0.0.1:5173. Ce serveur relaie les appels API vers FastAPI sur le port 8000. Vérification de syntaxe : `npm run check`.

## Démo hors ligne (/demo.html)

- Vue d’ensemble : indicateurs calculés à partir des transactions locales, histogramme, répartition du risque et alertes récentes.
- Transactions : recherche par identifiant, compte ou type, filtre de risque, pagination, dossier détaillé et export CSV.
- Graphe transactionnel : sélection d’un compte, exploration des voisins, volumes entrants et sortants et transactions individuelles.
- Analyse temporelle : activité par jour, agrégats par compte et chronologie récente.
- Centre d’alertes : signalements selon le seuil configuré, observations, décisions et historique local.
- Assistant : simulation à réponses structurées sur une transaction, un compte ou les alertes ; références aux données utilisées.
- Importation, profil administrateur : CSV standard ou PaySim, validation avant import, doublons ignorés et exemple téléchargeable.
- Administration : présentation des profils et réglage du seuil d’alerte et des notifications de test.
- Notifications : simulation explicite, déclenchée manuellement depuis un dossier, avec historique ; aucun envoi réel.

## Données et limites

84 transactions fictives, entre le 13 et le 19 novembre 2026, sont incluses. Les périodes proposées correspondent à cette semaine de démonstration. Les imports en dehors de cette période sont conservés mais ne sont pas affichés par ces filtres.

Les transactions importées, décisions, préférences et notifications sont conservées dans le `localStorage` de ce navigateur. L'historique du chat reste en mémoire jusqu'au rechargement. Pour réinitialiser la démonstration, supprimer les clés commençant par `sentinel.` dans les outils du navigateur.

Les scores et motifs initiaux sont fictifs. Un score importé vient du fichier ; sans score, la valeur est 0 en attendant le backend. Le graphe représente des relations directes regroupées ; il n'exécute aucun détecteur de cycles. Les séries temporelles affichent des agrégats sans détecteur d'anomalies. Le chatbot utilise des réponses déterministes et n'appelle aucun LLM. Le choix de profil simule les accès ; ce n'est pas une authentification et il ne protège pas les données côté navigateur.


Les polices Google Fonts sont facultatives : en l'absence de réseau, une police système est utilisée.

