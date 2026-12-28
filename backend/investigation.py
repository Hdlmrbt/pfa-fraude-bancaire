import csv
import hashlib
import io
import json
from datetime import datetime, timedelta, timezone
from decimal import Decimal, InvalidOperation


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
    rows = db.execute("""SELECT t.* FROM transactions t WHERE agency=? AND NOT EXISTS
        (SELECT 1 FROM results r WHERE r.tx=t.id AND r.model='baseline-v1') ORDER BY occurred,id""",(agency,)).fetchall()
    processed = flagged = 0
    for tx in rows:
        start = timestamp((datetime.fromisoformat(tx["occurred"]) - timedelta(hours=1)).isoformat())
        window = (tx["source"],start,tx["occurred"])
        sent = db.execute("SELECT count(*) FROM transactions WHERE source=? AND occurred>=? AND occurred<?",window).fetchone()[0]
        origins = db.execute("SELECT count(DISTINCT source) FROM transactions WHERE target=? AND occurred>=? AND occurred<?",window).fetchone()[0]
        old_org, new_org = tx["old_org_cents"], tx["new_org_cents"]
        old_dst, new_dst = tx["old_dst_cents"], tx["new_dst_cents"]
        drained = (old_org is not None and new_org is not None and tx["kind"] in ("TRANSFER","CASH_OUT")
                   and old_org > 0 and new_org == 0 and abs(old_org - tx["cents"]) <= 100)
        vanished = (old_dst is not None and new_dst is not None and tx["kind"] == "TRANSFER"
                    and tx["cents"] > 0 and old_dst == 0 and new_dst == 0)
        rules = [(tx["cents"] >= 5_000_000,40,"Montant ≥ 50 000 MAD"),
                 (sent >= 3,35,"Au moins trois envois dans l’heure précédente"),
                 (origins >= 2,45,"Redistribution après réception de plusieurs comptes"),
                 (drained,50,"Vidage complet du compte émetteur (TRANSFER/CASH_OUT)"),
                 (vanished,35,"Solde bénéficiaire inchangé après transfert")]
        score = min(100,sum(points for applies,points,_ in rules if applies))
        reasons = [reason for applies,_,reason in rules if applies]
        level = "ELEVE" if score >= threshold else ("MODERE" if score >= 35 else "FAIBLE")
        result = db.execute("INSERT INTO results(tx,model,score,level,reasons) VALUES (?,'baseline-v1',?,?,?)",
                            (tx["id"],score,level,json.dumps(reasons,ensure_ascii=False))).lastrowid
        processed += 1
        if score >= threshold:
            alert = db.execute("INSERT INTO alerts(result) VALUES (?)",(result,)).lastrowid
            db.execute("INSERT INTO history(alert,status,observation) VALUES (?,'NOUVELLE','Signalement automatique')",(alert,))
            db.execute("""INSERT INTO notifications(alert,client,message) SELECT ?,client_id,?
                          FROM accounts WHERE id=?""",(alert,f"Votre opération {tx['ref']} nécessite une vérification.",tx["source"]))
            flagged += 1
    return {"analyzed":processed,"alerts_created":flagged,"model":"baseline-v1"}

