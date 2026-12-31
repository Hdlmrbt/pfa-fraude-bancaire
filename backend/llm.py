"""Gemini LLM fraud-investigation assistant grounded on live agency SQLite context."""
import json
import os
import urllib.error
import urllib.request
from pathlib import Path

ENV_FILE = Path(__file__).resolve().parents[1] / ".env"

SYSTEM_PROMPT = """Tu es Trace-Bot, l'assistant expert en investigation antifraude bancaire de la plateforme ScamTrace.
Règles strictes :
1. Appuie-toi EXCLUSIVEMENT sur les données factuelles SQLite de l'agence fournies dans le bloc [CONTEXTE AGENCE EN DIRECT]. N'invente jamais de transactions, de montants ou de comptes absents du contexte.
2. Réponds dans la langue de l'utilisateur (français par défaut) avec une mise en page aérée et très lisible : utilise un court paragraphe d'introduction suivi de listes à puces (- ) claires et de termes clés en **gras**.
3. Cite systématiquement les numéros de comptes pertinents (ex. C985934102, C1286084959…) et les identifiants de transactions (PS-… ou TX-…) présents dans le contexte afin que l'interface génère automatiquement des boutons cliquables vers ces comptes et dossiers.
4. Explique les signaux de risque PaySim (vidage complet du compte émetteur sur TRANSFER/CASH_OUT, solde bénéficiaire resté à zéro après transfert, montant ≥ 50 000 MAD, concentration d'émetteurs ou répétition rapide).
5. Rappelle brièvement qu'un score élevé est une aide à la décision et que la qualification finale relève de l'analyste et du responsable d'agence."""

GEMINI_MODELS = [
    "gemini-2.5-flash",
    "gemini-2.0-flash",
    "gemini-3.5-flash-lite",
    "gemini-3.8-flash",
]


def get_api_key() -> str | None:
    key = os.environ.get("GEMINI_API_KEY", "").strip()
    if key:
        return key
    if ENV_FILE.is_file():
        for line in ENV_FILE.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if line and not line.startswith("#") and "=" in line:
                k, _, v = line.partition("=")
                if k.strip() == "GEMINI_API_KEY":
                    val = v.strip().strip('"').strip("'")
                    if val:
                        return val
    return None


def generate_fraud_answer(question: str, context_data: dict, history_rows: list[dict] | None = None) -> tuple[str, str] | None:
    """Call Gemini REST API with grounded SQLite context. Returns (answer, model_name) or None on failure."""
    api_key = get_api_key()
    if not api_key:
        return None

    contents = []
    if history_rows:
        for item in reversed(history_rows[:4]):
            contents.append({"role": "user", "parts": [{"text": item["question"]}]})
            contents.append({"role": "model", "parts": [{"text": item["answer"]}]})

    grounded_user_msg = (
        f"[CONTEXTE AGENCE EN DIRECT]\n{json.dumps(context_data, ensure_ascii=False)}\n\n"
        f"[QUESTION DE L'ENQUÊTEUR]\n{question}"
    )
    contents.append({"role": "user", "parts": [{"text": grounded_user_msg}]})

    payload = json.dumps({
        "systemInstruction": {"parts": [{"text": SYSTEM_PROMPT}]},
        "contents": contents,
        "generationConfig": {
            "temperature": 0.25,
            "maxOutputTokens": 650,
        },
    }).encode("utf-8")

    headers = {
        "Content-Type": "application/json",
        "x-goog-api-key": api_key,
    }

    for model_name in GEMINI_MODELS:
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model_name}:generateContent"
        req = urllib.request.Request(url, data=payload, headers=headers, method="POST")
        try:
            with urllib.request.urlopen(req, timeout=20) as resp:
                data = json.loads(resp.read().decode("utf-8"))
            candidates = data.get("candidates") or []
            if candidates:
                parts = candidates[0].get("content", {}).get("parts") or []
                text = "".join(p.get("text", "") for p in parts if not p.get("thought")).strip()
                if text:
                    return text, model_name
        except (urllib.error.HTTPError, urllib.error.URLError, TimeoutError, ValueError):
            continue
    return None
