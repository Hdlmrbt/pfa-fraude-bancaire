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

Les polices Google Fonts sont facultatives : en l'absence de réseau, une police système est utilisée.

