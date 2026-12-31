import csv
import hashlib
import io
import json
from collections import defaultdict
from datetime import datetime, timedelta, timezone
from decimal import Decimal, InvalidOperation

from src.ml_engine import load_ml_artifact, predict_with_explanation
try:
    from src.features import build_realtime_feature_row
except ImportError:
    build_realtime_feature_row = None


def timestamp(value):
    instant = datetime.fromisoformat(value.replace("Z", "+00:00"))
    if instant.tzinfo is None:
        instant = instant.replace(tzinfo=timezone.utc)
    return instant.astimezone(timezone.utc).isoformat(timespec="microseconds")


def _opt_cents(row, key):
    raw = row.get(key)
    if raw is None or raw == "":
        return None
    val = Decimal(raw)
    if not val.is_finite() or val < 0:
        raise ValueError()
    return int((val * 100).to_integral_value())


def import_csv(db, raw, user):
    if not raw.strip():
        raise ValueError("Fichier vide")
    header = raw.partition("\n")[0]
    rows = csv.DictReader(io.StringIO(raw, newline=""), delimiter=";" if ";" in header else ",", strict=True)
    columns = rows.fieldnames or []
    paysim = {"step","nameOrig","nameDest","type","amount"} <= set(columns)
    if len(set(columns)) != len(columns) or not (paysim or {"id","source","target","date","type","amount"} <= set(columns)):
        raise ValueError("En-tête CSV invalide")
    agency = user["agency"]
    batch = db.execute("INSERT INTO imports(author,agency) VALUES (?,?)",(user["id"],agency)).lastrowid
    count = duplicates = 0
    accounts = {}
    def account(number, owner):
        if number not in accounts:
            existing = db.execute("""SELECT a.id,c.reference FROM accounts a JOIN clients c
                ON c.id=a.client_id WHERE a.agency=? AND a.number=?""",(agency,number)).fetchone()
            if existing:
                accounts[number] = tuple(existing)
            else:
                reference = owner or number
                db.execute("INSERT OR IGNORE INTO clients(agency,reference) VALUES (?,?)",(agency,reference))
                client = db.execute("SELECT id FROM clients WHERE agency=? AND reference=?", (agency,reference)).fetchone()[0]
                account_id = db.execute("INSERT INTO accounts(agency,number,client_id) VALUES (?,?,?)",(agency,number,client)).lastrowid
                accounts[number] = (account_id,reference)
        account_id,reference = accounts[number]
        if owner and reference != owner:
            raise ValueError("Titulaire incohérent")
        return account_id
    for line, row in enumerate(rows, 2):
        try:
            if None in row or None in row.values():
                raise ValueError()
            row = {k:v.strip() for k,v in row.items()}
            src, dst = (row["nameOrig"],row["nameDest"]) if paysim else (row["source"],row["target"])
            if paysim:
                # PaySim step 1 is the first hour of the documented demonstration epoch.
                step = int(row["step"])
                if step < 1:
                    raise ValueError()
                date = timestamp((datetime(2026,11,13) + timedelta(hours=step-1)).isoformat())
                ref = "PS-" + hashlib.sha256(json.dumps([line,row],sort_keys=True).encode()).hexdigest()[:32]
                balances = (_opt_cents(row,"oldbalanceOrg"),_opt_cents(row,"newbalanceOrig"),
                            _opt_cents(row,"oldbalanceDest"),_opt_cents(row,"newbalanceDest"))
            else:
                date, ref = timestamp(row["date"]), row["id"]
                balances = (None,None,None,None)
            amount = Decimal(row["amount"])
            if not amount.is_finite() or not 0 < amount <= Decimal("999999999999") or amount != amount.quantize(Decimal(".01")):
                raise ValueError()
            if not all(0 < len(v) <= 128 for v in (src,dst,ref,row["type"])):
                raise ValueError()
            values = (account(src,row.get("source_client")),account(dst,row.get("target_client")),int(amount*100),date,row["type"])
            existing = db.execute("SELECT source,target,cents,occurred,kind FROM transactions WHERE agency=? AND ref=?",(agency,ref)).fetchone()
            if existing:
                if tuple(existing) != values:
                    raise ValueError("Identifiant déjà utilisé")
                duplicates += 1
            else:
                db.execute("""INSERT INTO transactions(agency,ref,source,target,cents,occurred,kind,batch,
                    old_org_cents,new_org_cents,old_dst_cents,new_dst_cents) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)""",
                    (agency,ref,*values,batch,*balances))
                count += 1
        except (ValueError, InvalidOperation, OverflowError) as error:
            raise ValueError(f"Ligne {line} invalide : {error}") from error
    if count + duplicates == 0:
        raise ValueError("Aucune transaction")
    db.execute("UPDATE imports SET count=? WHERE id=?",(count,batch))
    return {"id":batch,"inserted":count,"duplicates":duplicates}


def detect(db, agency):
    configured = db.execute("SELECT threshold FROM settings WHERE agency=?", (agency,)).fetchone()
    threshold = configured[0] if configured else 75
    ml_artifact = load_ml_artifact()
    if ml_artifact is not None:
        db.execute("INSERT OR IGNORE INTO models VALUES ('xgboost-hybrid-v1','xgboost')")

    rows = db.execute("""SELECT t.*, s.number AS src_num, d.number AS dst_num
        FROM transactions t
        JOIN accounts s ON s.id=t.source
        JOIN accounts d ON d.id=t.target
        WHERE t.agency=? AND NOT EXISTS
        (SELECT 1 FROM results r WHERE r.tx=t.id AND r.model='baseline-v1')
        ORDER BY t.occurred, t.id""", (agency,)).fetchall()
    processed = flagged = ml_scored = 0

    # Pré-chargement des compteurs causaux existants en mémoire (rapide même sur 5 000+ lignes PaySim)
    orig_cnt = defaultdict(int)
    dest_cnt = defaultdict(int)
    dest_sum = defaultdict(float)
    dest_last = {}
    dest_in_set = defaultdict(set)
    orig_out_set = defaultdict(set)
    pair_cnt = defaultdict(int)
    if ml_artifact is not None and rows:
        first_dt = rows[0]["occurred"]
        prior = db.execute(
            "SELECT source, target, cents, occurred FROM transactions WHERE agency=? AND occurred<? ORDER BY occurred, id",
            (agency, first_dt),
        )
        for p in prior:
            s_id, d_id, amt, occ = p["source"], p["target"], p["cents"] / 100.0, p["occurred"]
            orig_cnt[s_id] += 1
            dest_cnt[d_id] += 1
            dest_sum[d_id] += amt
            dest_last[d_id] = occ
            dest_in_set[d_id].add(s_id)
            orig_out_set[s_id].add(d_id)
            pair_cnt[(s_id, d_id)] += 1

    for tx in rows:
        occurred = tx["occurred"]
        start = timestamp((datetime.fromisoformat(occurred) - timedelta(hours=1)).isoformat())
        window = (tx["source"], start, occurred)
        sent = db.execute("SELECT count(*) FROM transactions WHERE source=? AND occurred>=? AND occurred<?", window).fetchone()[0]
        origins = db.execute("SELECT count(DISTINCT source) FROM transactions WHERE target=? AND occurred>=? AND occurred<?", window).fetchone()[0]
        old_org, new_org = tx["old_org_cents"], tx["new_org_cents"]
        old_dst, new_dst = tx["old_dst_cents"], tx["new_dst_cents"]
        drained = (old_org is not None and new_org is not None and tx["kind"] in ("TRANSFER", "CASH_OUT")
                   and old_org > 0 and new_org == 0 and abs(old_org - tx["cents"]) <= 100)
        vanished = (old_dst is not None and new_dst is not None and tx["kind"] == "TRANSFER"
                    and tx["cents"] > 0 and old_dst == 0 and new_dst == 0)
        rules = [(tx["cents"] >= 5_000_000, 40, "Montant ≥ 50 000 MAD"),
                 (sent >= 3, 35, "Au moins trois envois dans l’heure précédente"),
                 (origins >= 2, 45, "Redistribution après réception de plusieurs comptes"),
                 (drained, 50, "Vidage complet du compte émetteur (TRANSFER/CASH_OUT)"),
                 (vanished, 35, "Solde bénéficiaire inchangé après transfert")]
        score = min(100, sum(points for applies, points, _ in rules if applies))
        reasons = [reason for applies, _, reason in rules if applies]
        level = "ELEVE" if score >= threshold else ("MODERE" if score >= 35 else "FAIBLE")
        result = db.execute("INSERT INTO results(tx,model,score,level,reasons) VALUES (?,'baseline-v1',?,?,?)",
                            (tx["id"], score, level, json.dumps(reasons, ensure_ascii=False))).lastrowid
        processed += 1

        if ml_artifact is not None and build_realtime_feature_row is not None:
            s_id, d_id = tx["source"], tx["target"]
            amt_val = tx["cents"] / 100.0
            dt_obj = datetime.fromisoformat(occurred)
            dt_last = -1.0
            if d_id in dest_last:
                dt_last = max(0.0, (dt_obj - datetime.fromisoformat(dest_last[d_id])).total_seconds() / 3600.0)
            dest_mean = (dest_sum[d_id] / dest_cnt[d_id]) if dest_cnt[d_id] > 0 else 0.0
            feat_row = build_realtime_feature_row(
                amount=amt_val,
                tx_type=tx["kind"],
                hour_of_day=dt_obj.hour,
                orig_tx_count_prev=orig_cnt[s_id],
                dest_tx_count_prev=dest_cnt[d_id],
                orig_tx_count_1h_prev=sent,
                dest_tx_count_1h_prev=0,
                time_since_last_dest_tx=dt_last,
                dest_prev_mean_amount=dest_mean,
                dest_in_degree_prev=len(dest_in_set[d_id]),
                orig_in_degree_prev=len(dest_in_set[s_id]),
                orig_out_degree_prev=len(orig_out_set[s_id]),
                pair_tx_count_prev=pair_cnt[(s_id, d_id)],
                orig_received_prev_sum=dest_sum[s_id],
                oldbalance_org=(old_org / 100.0) if old_org is not None else 0.0,
                oldbalance_dest=(old_dst / 100.0) if old_dst is not None else 0.0,
                dest_is_merchant=str(tx["dst_num"]).startswith("M"),
            )
            ml_pred = predict_with_explanation(feat_row)
            if ml_pred is not None:
                ml_sc = ml_pred["ml_score"]
                ml_lvl = "ELEVE" if ml_sc >= threshold else ("MODERE" if ml_sc >= 35 else "FAIBLE")
                db.execute(
                    "INSERT OR IGNORE INTO results(tx,model,score,level,reasons) VALUES (?,'xgboost-hybrid-v1',?,?,?)",
                    (tx["id"], ml_sc, ml_lvl, json.dumps(ml_pred["shap_reasons"], ensure_ascii=False)),
                )
                ml_scored += 1
            # Mise à jour causale APRÈS inférence
            orig_cnt[s_id] += 1
            dest_cnt[d_id] += 1
            dest_sum[d_id] += amt_val
            dest_last[d_id] = occurred
            dest_in_set[d_id].add(s_id)
            orig_out_set[s_id].add(d_id)
            pair_cnt[(s_id, d_id)] += 1

        if score >= threshold:
            alert = db.execute("INSERT INTO alerts(result) VALUES (?)", (result,)).lastrowid
            db.execute("INSERT INTO history(alert,status,observation) VALUES (?,'NOUVELLE','Signalement automatique')", (alert,))
            db.execute("""INSERT INTO notifications(alert,client,message) SELECT ?,client_id,?
                          FROM accounts WHERE id=?""", (alert, f"Votre opération {tx['ref']} nécessite une vérification.", tx["source"]))
            flagged += 1
    return {
        "analyzed": processed,
        "alerts_created": flagged,
        "model": "xgboost-hybrid-v1" if ml_artifact is not None else "baseline-v1",
        "ml_scored": ml_scored,
    }

