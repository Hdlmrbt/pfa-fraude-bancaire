"""Assistant conversationnel intelligent (RAG sécurisé + support LLM local/distant).

Couvre les six fonctionnalités F10.1 à F10.6 du cahier des charges en respectant
strictement le cloisonnement par agence, les droits de l'utilisateur et la règle
anti-hallucination (aucune information inventée hors base).
"""

from __future__ import annotations

import json
import os
import re
import urllib.request
from pathlib import Path

from .graph_analysis import analyze_graph_patterns


def _call_optional_llm(question: str, context_facts: str) -> str | None:
    """Interroge Gemini (si GEMINI_API_KEY configurée) ou un LLM local/OpenAI-compatible (SCAMTRACE_LLM_URL)."""
    # En mode test unitaire isolé (SCAMTRACE_DB temporaire), rester déterministe sans appel réseau externe
    db_override = os.environ.get("SCAMTRACE_DB", "")
    is_temp_test = bool(db_override and ("Temp" in db_override or "tmp" in db_override or "test" in Path(db_override).name.lower()))
    if not is_temp_test:
        try:
            from backend.llm import generate_fraud_answer
            gem = generate_fraud_answer(question, {"authorized_facts": context_facts})
            if gem:
                return gem[0]
        except Exception:
            pass

    url = os.environ.get("SCAMTRACE_LLM_URL", "").strip()
    if not url:
        return None
    model = os.environ.get("SCAMTRACE_LLM_MODEL", "llama3.2").strip()
    api_key = os.environ.get("SCAMTRACE_LLM_API_KEY", "").strip()

    system_prompt = (
        "Tu es l'assistant d'investigation antifraude de la plateforme bancaire ScamTrace. "
        "Réponds en français clair et concis UNIQUEMENT à partir des faits fournis ci-dessous. "
        "N'invente jamais de transaction, de compte ou de montant. Ne confirme jamais automatiquement "
        "une fraude (la décision appartient à l'analyste ou au responsable d'agence). "
        "Cite toujours les identifiants de transactions ou de comptes présents dans le contexte."
    )
    user_prompt = f"Faits autorisés extraits de la base :\n{context_facts}\n\nQuestion : {question}"

    headers = {"Content-Type": "application/json"}
    if api_key:
        headers["Authorization"] = f"Bearer {api_key}"

    if "ollama" in url or "/api/chat" in url:
        payload = {
            "model": model,
            "stream": False,
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
        }
    else:
        payload = {
            "model": model,
            "temperature": 0.1,
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
        }

    try:
        req = urllib.request.Request(
            url, data=json.dumps(payload).encode("utf-8"), headers=headers, method="POST"
        )
        with urllib.request.urlopen(req, timeout=15) as resp:
            data = json.loads(resp.read().decode("utf-8"))
        if "message" in data and isinstance(data["message"], dict):
            return data["message"].get("content", "").strip() or None
        if "choices" in data and data["choices"]:
            return data["choices"][0]["message"]["content"].strip() or None
    except Exception:
        return None
    return None


def answer_question(db, user: dict, question: str, transaction_id: str | None = None) -> tuple[str, str | None, str]:
    """Construit une réponse vérifiée (RAG structuré, enrichi par LLM si configuré).

    Retourne ``(answer, reference, mode)``.
    """
    agency = user["agency"]
    q_low = question.lower()

    # ── F10.1 : Interrogation d'une transaction précise ──────────────────────
    tx_match = re.search(r"\b(?:TX|PS)-[\w-]+", question, re.I)
    ref = transaction_id or (tx_match.group() if tx_match else None)
    if ref:
        row = db.execute(
            """SELECT t.id AS tx_pk, t.ref, s.number AS source, d.number AS target,
                      t.cents/100.0 AS amount, t.occurred AS date, t.kind AS type,
                      r.score, r.level AS risk, r.reasons,
                      rm.score AS ml_score, rm.level AS ml_risk, rm.reasons AS ml_reasons,
                      a.id AS alert_id, a.status AS alert_status
               FROM transactions t
               JOIN accounts s ON s.id=t.source
               JOIN accounts d ON d.id=t.target
               LEFT JOIN results r ON r.tx=t.id AND r.model='baseline-v1'
               LEFT JOIN results rm ON rm.tx=t.id AND rm.model='xgboost-hybrid-v1'
               LEFT JOIN alerts a ON a.result=r.id
               WHERE t.agency=? AND t.ref=?""",
            (agency, ref),
        ).fetchone()
        if row is None:
            return (
                "Transaction introuvable dans les données accessibles de votre agence.",
                None,
                "structured-rag",
            )
        if row["score"] is None:
            return (
                f"{ref} ({row['source']} → {row['target']}, {row['amount']:,.2f} MAD) : analyse en attente.",
                ref,
                "structured-rag",
            )
        reasons = ", ".join(json.loads(row["reasons"])) or "aucun indicateur déclenché"
        ml_part = ""
        if row["ml_score"] is not None:
            ml_reasons = ", ".join(json.loads(row["ml_reasons"])) or "aucun facteur SHAP majeur"
            ml_part = f" Modèle IA (XGBoost) : {row['ml_score']}/100 ({ml_reasons})."
        alert_part = (
            f" Alerte #{row['alert_id']} au statut {row['alert_status']}."
            if row["alert_id"]
            else " Aucune alerte critique créée."
        )
        facts = (
            f"{ref} ({row['type']}, {row['source']} → {row['target']}, {row['amount']:,.2f} MAD, {row['date']}) : "
            f"score {row['score']}/100, niveau {row['risk']}. Indices : {reasons}.{ml_part}{alert_part}"
        )
        llm_txt = _call_optional_llm(question, facts)
        return (llm_txt or facts, ref, "llm-rag" if llm_txt else "structured-rag")

    # ── F10.2 & F10.4 : Analyse d'un compte & relations associées ────────────
    acc_match = re.search(r"\bcompte\s+([A-Za-z0-9_-]+)\b", question, re.I)
    paysim_acc = re.search(r"\b([CM]\d{4,})\b", question, re.I)
    if acc_match or paysim_acc:
        acc_num = acc_match.group(1) if acc_match else paysim_acc.group(1).upper()
        acc = db.execute(
            "SELECT id, number FROM accounts WHERE agency=? AND number=?",
            (agency, acc_num),
        ).fetchone()
        if acc is None:
            return (
                f"Le compte {acc_num} est introuvable dans les données autorisées de votre agence.",
                None,
                "structured-rag",
            )
        edges = [
            dict(r)
            for r in db.execute(
                """SELECT t.ref AS id, s.number AS source, d.number AS target,
                          t.cents/100.0 AS amount, t.occurred AS date, t.kind AS type
                   FROM transactions t
                   JOIN accounts s ON s.id=t.source
                   JOIN accounts d ON d.id=t.target
                   WHERE t.agency=? AND (s.number=? OR d.number=?)
                   ORDER BY t.occurred, t.id LIMIT 500""",
                (agency, acc_num, acc_num),
            )
        ]
        in_tx = [e for e in edges if e["target"] == acc_num]
        out_tx = [e for e in edges if e["source"] == acc_num]
        g_info = analyze_graph_patterns(edges, focus_account=acc_num)
        pat_txt = (
            " Motifs détectés : " + " ; ".join(p["label"] for p in g_info["patterns"][:4]) + "."
            if g_info["patterns"]
            else " Aucune structure suspecte de graphe détectée."
        )
        facts = (
            f"Compte {acc_num} : {len(edges)} opération(s) ({len(in_tx)} entrante(s) pour "
            f"{sum(e['amount'] for e in in_tx):,.2f} MAD, {len(out_tx)} sortante(s) pour "
            f"{sum(e['amount'] for e in out_tx):,.2f} MAD).{pat_txt}"
        )
        llm_txt = _call_optional_llm(question, facts)
        return (llm_txt or facts, f"account:{acc_num}", "llm-rag" if llm_txt else "structured-rag")

    # ── F10.3 : Analyse temporelle conversationnelle (toute durée : Nh, N heures, N jours) ─
    dur_match = re.search(r"\b(\d+)\s*(h|heure|heures|j|jour|jours)\b", q_low)
    temporal_words = (
        "activité", "activite", "période", "periode", "temporel", "augmentation",
        "fréquence", "frequence", "actif", "dernier", "dernière", "derniere",
        "heure", "jour", "tendance", "évolution", "evolution", "pic", "chronolog",
    )
    if dur_match or any(w in q_low for w in temporal_words):
        latest_row = db.execute(
            "SELECT max(occurred) AS latest FROM transactions WHERE agency=?", (agency,)
        ).fetchone()
        latest = latest_row["latest"] if latest_row else None
        if not latest:
            return ("Aucune transaction enregistrée pour effectuer une analyse temporelle.", "timeline", "structured-rag")

        where_time = ""
        params: list = [agency]
        window_label = "sur l'ensemble de la période disponible"
        if dur_match:
            qty = max(1, int(dur_match.group(1)))
            unit = dur_match.group(2)
            from datetime import datetime, timedelta
            delta = timedelta(days=qty) if unit.startswith("j") else timedelta(hours=qty)
            cutoff = (datetime.fromisoformat(latest) - delta).isoformat(timespec="microseconds")
            where_time = " AND t.occurred >= ?"
            params.append(cutoff)
            u_lbl = "jour(s)" if unit.startswith("j") else "heure(s)"
            window_label = f"sur les {qty} dernier(s) {u_lbl} (jusqu'au {latest[:16]} UTC)"

        summary_row = db.execute(
            f"""SELECT count(*) AS total_tx, coalesce(sum(t.cents),0)/100.0 AS total_vol,
                       count(a.id) AS total_alerts
                FROM transactions t
                LEFT JOIN results r ON r.tx=t.id AND r.model='baseline-v1'
                LEFT JOIN alerts a ON a.result=r.id
                WHERE t.agency=?{where_time}""",
            params,
        ).fetchone()
        top_accounts = db.execute(
            f"""SELECT s.number AS account, count(*) AS cnt, sum(t.cents)/100.0 AS total
                FROM transactions t JOIN accounts s ON s.id=t.source
                WHERE t.agency=?{where_time}
                GROUP BY s.number ORDER BY cnt DESC, total DESC LIMIT 5""",
            params,
        ).fetchall()
        if not top_accounts:
            return (
                f"Aucune transaction enregistrée {window_label}.",
                "timeline",
                "structured-rag",
            )
        listing = ", ".join(
            f"{r['account']} ({r['cnt']} envoi(s), {r['total']:,.2f} MAD)" for r in top_accounts
        )
        facts = (
            f"Analyse temporelle {window_label} : {summary_row['total_tx']} transaction(s) pour "
            f"{summary_row['total_vol']:,.2f} MAD ({summary_row['total_alerts']} alerte(s)). "
            f"Comptes émetteurs les plus actifs : {listing}."
        )
        llm_txt = _call_optional_llm(question, facts)
        return (llm_txt or facts, "timeline", "llm-rag" if llm_txt else "structured-rag")

    # ── F10.6 : Explication des scores, indicateurs et limites ───────────────
    if any(w in q_low for w in ("score", "indicateur", "seuil", "shap", "limite", "comment")):
        thr_row = db.execute("SELECT threshold FROM settings WHERE agency=?", (agency,)).fetchone()
        thr = thr_row[0] if thr_row else 75
        facts = (
            f"Le score de risque (0 à 100) combine l'évaluation du modèle XGBoost (variables transactionnelles, "
            f"temporelles et de graphe expliquées par TreeSHAP) et les règles métier explicables (montant >= 50 000 MAD, "
            f"rafales >= 3 envois/h, redistribution après >= 2 sources/h). Le seuil d'alerte actuel de votre agence "
            f"est fixé à {thr}/100. Le score constitue une aide à la décision et ne vaut jamais preuve définitive de fraude."
        )
        llm_txt = _call_optional_llm(question, facts)
        return (llm_txt or facts, "methodology", "llm-rag" if llm_txt else "structured-rag")

    # ── F10.5 : Synthèse des alertes et statistiques d'agence ────────────────
    if any(w in q_low for w in ("alerte", "synthèse", "résumé", "risque", "bilan", "statistique", "relation")):
        stats = db.execute(
            """SELECT count(*) AS transactions, count(r.id) AS analyzed, count(a.id) AS alerts,
                      coalesce(sum(CASE WHEN a.id IS NOT NULL THEN cents END),0)/100.0 AS flagged_amount
               FROM transactions t
               LEFT JOIN results r ON t.id=r.tx AND r.model='baseline-v1'
               LEFT JOIN alerts a ON a.result=r.id
               WHERE t.agency=?""",
            (agency,),
        ).fetchone()
        by_status = db.execute(
            """SELECT a.status, count(*) AS cnt FROM alerts a
               JOIN results r ON r.id=a.result JOIN transactions t ON t.id=r.tx
               WHERE t.agency=? GROUP BY a.status""",
            (agency,),
        ).fetchall()
        status_txt = ", ".join(f"{r['status']} : {r['cnt']}" for r in by_status) or "aucune alerte active"
        by_type = db.execute(
            """SELECT t.kind AS type, count(*) AS cnt, count(a.id) AS alerts
               FROM transactions t
               LEFT JOIN results r ON t.id=r.tx AND r.model='baseline-v1'
               LEFT JOIN alerts a ON a.result=r.id
               WHERE t.agency=? GROUP BY t.kind ORDER BY cnt DESC""",
            (agency,),
        ).fetchall()
        type_txt = ", ".join(f"{r['type']} ({r['cnt']} op., {r['alerts']} alertes)" for r in by_type)
        top_accs = db.execute(
            """SELECT a.number AS acc, count(al.id) AS alerts, count(t.id) AS ops
               FROM accounts a JOIN transactions t ON (t.source=a.id OR t.target=a.id)
               LEFT JOIN results r ON r.tx=t.id AND r.model='baseline-v1'
               LEFT JOIN alerts al ON al.result=r.id
               WHERE a.agency=? GROUP BY a.id ORDER BY alerts DESC, ops DESC LIMIT 4""",
            (agency,),
        ).fetchall()
        acc_txt = ", ".join(f"{r['acc']} ({r['ops']} op., {r['alerts']} alertes)" for r in top_accs)
        facts = (
            f"{stats['alerts']} alertes pour {stats['analyzed']} opérations analysées "
            f"(sur {stats['transactions']} importées, montant signalé {stats['flagged_amount']:,.2f} MAD) "
            f"dans votre agence. Statuts : {status_txt}. Canaux : {type_txt}. Comptes principaux : {acc_txt}."
        )
        llm_txt = _call_optional_llm(question, facts)
        return (llm_txt or facts, "dashboard", "llm-rag" if llm_txt else "structured-rag")

    return (
        "Précisez un identifiant de transaction (ex. TX-3), un compte (ex. « compte H »), "
        "une demande de synthèse des alertes ou une question sur les indicateurs de score.",
        None,
        "structured-rag",
    )
