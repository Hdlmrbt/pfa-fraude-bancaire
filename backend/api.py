"""ScamTrace HTTP API. Run from the repository root with uvicorn backend.api:app."""
import csv
import hashlib
import json
import re
import secrets
import sqlite3
import time
from contextlib import asynccontextmanager
from datetime import datetime
from pathlib import Path
from typing import Literal

from fastapi import Depends, FastAPI, HTTPException, Query, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from fastapi.responses import FileResponse
from starlette.concurrency import run_in_threadpool
from pydantic import BaseModel, Field, SecretStr

from .db import audit, check_password, connection, hash_password, init_db
from .investigation import detect, import_csv, timestamp
from .llm import generate_fraud_answer
from .load_paysim import find_paysim_file, load_into_db


@asynccontextmanager
async def lifespan(app):
    init_db()
    yield


app = FastAPI(title="ScamTrace", version="0.1.0", lifespan=lifespan)
FRONTEND = Path(__file__).resolve().parents[1] / "frontend"
PUBLIC_FILES = {"index.html","workspace.js","workspace.css","logo.svg","styles.css","scamtrace.css"}


@app.get("/", include_in_schema=False)
def frontend_home():
    return FileResponse(FRONTEND / "index.html")


@app.get("/{asset}", include_in_schema=False)
def frontend_asset(asset: str):
    if asset not in PUBLIC_FILES:
        raise HTTPException(404)
    return FileResponse(FRONTEND / asset)

bearer = HTTPBearer(auto_error=False)
Role = Literal["admin", "analyst", "manager"]
Status = Literal["NOUVELLE","EN_COURS","CONFIRMEE","REJETEE","CLOTUREE"]
PUBLIC = "id,email,name,role,agency,active"


class Login(BaseModel):
    email: str = Field(min_length=1,max_length=254)
    password: SecretStr = Field(min_length=1,max_length=256)


class NewUser(Login):
    name: str = Field(min_length=1,max_length=128)
    password: SecretStr = Field(min_length=12,max_length=256)
    role: Role


class UserUpdate(BaseModel):
    role: Role
    active: bool


class Settings(BaseModel):
    threshold: int = Field(ge=1,le=100)


class Decision(BaseModel):
    status: Status
    expected_status: Status
    observation: str = Field(min_length=1,max_length=1500,pattern=r"\S")


class Question(BaseModel):
    question: str = Field(min_length=1,max_length=600)
    transaction_id: str | None = Field(default=None,max_length=128)


def digest(token):
    return hashlib.sha256(token.encode()).hexdigest()


def one(db, query, params):
    row = db.execute(query,params).fetchone()
    if row is None:
        raise HTTPException(404,"Ressource introuvable")
    return dict(row)


def many(db, query, params):
    return [dict(r) for r in db.execute(query,params)]


def current(credentials: HTTPAuthorizationCredentials | None = Depends(bearer)):
    with connection() as db:
        row = credentials and db.execute("""SELECT u.* FROM sessions s JOIN users u ON u.id=s.user_id
            WHERE digest=? AND expires>? AND active=1""",(digest(credentials.credentials),int(time.time()))).fetchone()
    if not row:
        raise HTTPException(401,"Session invalide",headers={"WWW-Authenticate":"Bearer"})
    return {k:row[k] for k in PUBLIC.split(",")}


def roles(*allowed):
    def check(user=Depends(current)):
        if user["role"] not in allowed:
            raise HTTPException(403,"Rôle non autorisé")
        return user
    return Depends(check)


admin = roles("admin")
investigator = roles("analyst","manager")
analyst = roles("analyst")
manager = roles("manager")


@app.post("/api/auth/login")
def login(body: Login):
    with connection() as db:
        user = db.execute("SELECT * FROM users WHERE email=? AND active=1",(body.email.strip(),)).fetchone()
        if not user or not check_password(body.password.get_secret_value(),user["password_hash"]):
            raise HTTPException(401,"Identifiants invalides")
        token = secrets.token_urlsafe(32)
        db.execute("INSERT INTO sessions VALUES (?,?,?)",(digest(token),user["id"],int(time.time())+28800))
        audit(db,user["id"],"login")
        return {"access_token":token,"token_type":"bearer","expires_in":28800}


@app.get("/api/auth/me")
def me(user=Depends(current)):
    return user


@app.post("/api/auth/logout")
def logout(user=Depends(current), credentials=Depends(bearer)):
    with connection() as db:
        db.execute("DELETE FROM sessions WHERE digest=?",(digest(credentials.credentials),))
        audit(db,user["id"],"logout")
    return {"logged_out":True}


@app.get("/api/users")
def users(user=admin):
    with connection() as db:
        return many(db,f"SELECT {PUBLIC} FROM users WHERE agency=? ORDER BY id",(user["agency"],))


@app.post("/api/users",status_code=201)
def add_user(body: NewUser,user=admin):
    with connection() as db:
        try:
            uid = db.execute("INSERT INTO users(email,name,password_hash,role,agency) VALUES (?,?,?,?,?)",
                (body.email.strip(),body.name,hash_password(body.password.get_secret_value()),body.role,user["agency"])).lastrowid
        except sqlite3.IntegrityError as exc:
            raise HTTPException(409,"Adresse indisponible") from exc
        audit(db,user["id"],f"user.create {uid}")
        return one(db,f"SELECT {PUBLIC} FROM users WHERE id=?",(uid,))


@app.patch("/api/users/{uid}")
def update_user(uid:int,body:UserUpdate,user=admin):
    if uid==user["id"]:
        raise HTTPException(409,"Modification de votre propre rôle interdite")
    with connection() as db:
        changed=db.execute("UPDATE users SET role=?,active=? WHERE id=? AND agency=?",
            (body.role,body.active,uid,user["agency"])).rowcount
        if not changed:
            raise HTTPException(404,"Utilisateur introuvable")
        db.execute("DELETE FROM sessions WHERE user_id=?",(uid,))
        audit(db,user["id"],f"user.update {uid}")
        return one(db,f"SELECT {PUBLIC} FROM users WHERE id=?",(uid,))


@app.get("/api/settings")
def get_settings(user=admin):
    with connection() as db:
        row=db.execute("SELECT threshold FROM settings WHERE agency=?",(user["agency"],)).fetchone()
        return {"threshold":row[0] if row else 75}


@app.patch("/api/settings")
def configure(body:Settings,user=admin):
    with connection() as db:
        db.execute("INSERT OR REPLACE INTO settings VALUES (?,?)",(user["agency"],body.threshold))
        audit(db,user["id"],f"threshold {body.threshold}")
    return body


@app.get("/api/audit")
def journal(user=admin):
    with connection() as db:
        return many(db,"SELECT a.* FROM audit a JOIN users u ON u.id=a.author WHERE u.agency=? ORDER BY a.id DESC LIMIT 200",(user["agency"],))


@app.post("/api/imports",status_code=201,openapi_extra={"requestBody":{
    "required":True,"content":{"text/csv":{"schema":{"type":"string"}}}}})
async def upload(request:Request,user=admin):
    """Raw UTF-8 CSV body. Standard transaction columns or PaySim."""
    buf=bytearray()
    async for chunk in request.stream():
        if len(buf)+len(chunk)>5*1024*1024:
            raise HTTPException(413,"Maximum 5 Mo par import")
        buf.extend(chunk)
    return await run_in_threadpool(store_import,buf,user)


def store_import(buf,user):
    with connection() as db:
        try:
            result=import_csv(db,buf.decode("utf-8-sig"),user)
        except (ValueError,csv.Error) as exc:
            raise HTTPException(422,str(exc)) from exc
        audit(db,user["id"],f"import {result['id']}")
        return result


@app.get("/api/imports/{batch}")
def import_status(batch:int,user=admin):
    with connection() as db:
        return one(db,"SELECT * FROM imports WHERE id=? AND agency=?",(batch,user["agency"]))


@app.post("/api/imports/paysim-local",status_code=201)
def import_local_paysim(limit:int=Query(5000,ge=100,le=25000),user=admin):
    """Import a representative slice directly from data/paysim dataset.csv on the server."""
    def _run():
        with connection() as db:
            try:
                return load_into_db(db,user,limit=limit,run_detect=True)
            except (FileNotFoundError,ValueError,csv.Error) as exc:
                raise HTTPException(422,str(exc)) from exc
    return _run()


@app.post("/api/detections")
def analyze(user=analyst):
    with connection() as db:
        db.execute("BEGIN IMMEDIATE")
        summary=detect(db,user["agency"])
        audit(db,user["id"],f"detection {summary['analyzed']}")
        return summary


TX = """SELECT t.ref AS id,s.number AS source,d.number AS target,t.cents/100.0 AS amount,
 t.occurred AS date,t.kind AS type,r.score,r.level AS risk,r.reasons,r.model
 FROM transactions t JOIN accounts s ON s.id=t.source JOIN accounts d ON d.id=t.target
 LEFT JOIN results r ON r.tx=t.id AND r.model='baseline-v1' WHERE t.agency=?"""
ALERT = """SELECT a.id,a.status,a.analyst,a.manager,a.created,r.score,r.level AS risk,r.reasons,t.ref AS transaction_id
 FROM alerts a JOIN results r ON r.id=a.result JOIN transactions t ON t.id=r.tx WHERE t.agency=?"""


def decode_record(row):
    if row.get("reasons") is not None:
        row["reasons"]=json.loads(row["reasons"])
    return row


def period(start:datetime|None,end:datetime|None):
    lo=timestamp(start.isoformat()) if start else ""
    hi=timestamp(end.isoformat()) if end else "Z"
    if lo>=hi:
        raise HTTPException(422,"Période invalide")
    return lo,hi


@app.get("/api/transactions")
def transactions(q:str="",risk:str="",kind:str=Query("",alias="type"),start:datetime|None=Query(None,alias="from"),end:datetime|None=Query(None,alias="to"),
                 page:int=Query(1,ge=1),user=investigator):
    with connection() as db:
        rows=many(db,TX+""" AND t.occurred>=? AND t.occurred<? AND (?='' OR r.level=?) AND (?='' OR t.kind=?)
            AND (instr(t.ref,?) OR instr(s.number,?) OR instr(d.number,?))
            ORDER BY t.occurred DESC,t.id DESC LIMIT 100 OFFSET ?""",
            (user["agency"],*period(start,end),risk,risk,kind,kind,q,q,q,(page-1)*100))
        return [decode_record(r) for r in rows]


@app.get("/api/transactions/{ref}")
def transaction(ref:str,user=investigator):
    with connection() as db:
        return decode_record(one(db,TX+" AND t.ref=?",(user["agency"],ref)))


@app.get("/api/accounts")
def top_accounts(user=investigator):
    with connection() as db:
        return many(db,"""SELECT a.number, count(t.id) AS operations,
            round(coalesce(sum(t.cents),0)/100.0, 2) AS volume
            FROM accounts a JOIN transactions t ON (t.source=a.id OR t.target=a.id)
            WHERE a.agency=? GROUP BY a.id ORDER BY operations DESC, a.number LIMIT 30""",(user["agency"],))


@app.get("/api/accounts/{account}/timeline")
def timeline(account:str,start:datetime|None=Query(None,alias="from"),end:datetime|None=Query(None,alias="to"),user=investigator):
    with connection() as db:
        one(db,"SELECT id FROM accounts WHERE agency=? AND number=?",(user["agency"],account))
        rows=many(db,TX+""" AND (s.number=? OR d.number=?) AND t.occurred>=? AND t.occurred<?
            ORDER BY t.occurred,t.id LIMIT 501""",(user["agency"],account,account,*period(start,end)))
        return {"transactions":[decode_record(r) for r in rows[:500]],"truncated":len(rows)>500}


@app.get("/api/accounts/{account}/graph")
def graph(account:str,start:datetime|None=Query(None,alias="from"),end:datetime|None=Query(None,alias="to"),user=investigator):
    data=timeline(account,start,end,user)
    edges=data["transactions"]
    nodes={account}
    for row in edges:
        nodes.update([row["source"],row["target"]])
    return {"nodes":sorted(nodes),"edges":edges,"truncated":data["truncated"]}


@app.get("/api/alerts")
def alert_list(status:Status|None=None,user=investigator,page:int=Query(1,ge=1)):
    with connection() as db:
        rows=many(db,ALERT+" AND (? IS NULL OR a.status=?) ORDER BY r.score DESC,a.id DESC LIMIT 100 OFFSET ?",
            (user["agency"],status,status,(page-1)*100))
        return [decode_record(r) for r in rows]


@app.get("/api/alerts/{aid}/history")
def history(aid:int,user=investigator):
    with connection() as db:
        one(db,ALERT+" AND a.id=?",(user["agency"],aid))
        return many(db,"SELECT * FROM history WHERE alert=? ORDER BY id",(aid,))


@app.get("/api/alerts/{aid}")
def alert_detail(aid:int,user=investigator):
    with connection() as db:
        return decode_record(one(db,ALERT+" AND a.id=?",(user["agency"],aid)))


@app.patch("/api/alerts/{aid}")
def decide(aid:int,body:Decision,user=investigator):
    with connection() as db:
        db.execute("BEGIN IMMEDIATE")
        case=one(db,ALERT+" AND a.id=?",(user["agency"],aid))
        before=case["status"]
        if before!=body.expected_status:
            raise HTTPException(409,"Statut modifié, rechargez le dossier")
        allowed={"NOUVELLE":{"EN_COURS"},"EN_COURS":{"EN_COURS","REJETEE","CONFIRMEE"},
                 "CONFIRMEE":{"CLOTUREE"},"REJETEE":{"CLOTUREE"}}
        if body.status not in allowed.get(before,set()):
            raise HTTPException(409,"Transition invalide")
        field="manager" if user["role"]=="manager" else "analyst"
        if body.status in {"CONFIRMEE","CLOTUREE"} and field!="manager":
            raise HTTPException(403,"Décision réservée au responsable d’agence")
        db.execute(f"UPDATE alerts SET status=?, {field}=? WHERE id=?",(body.status,user["id"],aid))
        db.execute("INSERT INTO history(alert,author,previous,status,observation) VALUES (?,?,?,?,?)",
            (aid,user["id"],before,body.status,body.observation))
        return decode_record(one(db,ALERT+" AND a.id=?",(user["agency"],aid)))


@app.get("/api/notifications")
def notifications(user=investigator):
    with connection() as db:
        return many(db,"""SELECT n.*,c.reference AS recipient FROM notifications n JOIN clients c ON n.client=c.id
            WHERE c.agency=? ORDER BY n.id DESC LIMIT 200""",(user["agency"],))


def statistics(db,agency):
    base = one(db,"""SELECT count(*) AS transactions,count(r.id) AS analyzed,count(a.id) AS alerts,
        coalesce(sum(CASE WHEN a.id IS NOT NULL THEN cents END),0)/100.0 AS flagged_amount
        FROM transactions t LEFT JOIN results r ON t.id=r.tx AND r.model='baseline-v1'
        LEFT JOIN alerts a ON a.result=r.id WHERE t.agency=?""",(agency,))
    base["by_type"] = many(db,"""SELECT t.kind AS type, count(*) AS count,
        round(coalesce(sum(t.cents),0)/100.0, 2) AS volume,
        count(a.id) AS alerts
        FROM transactions t LEFT JOIN results r ON t.id=r.tx AND r.model='baseline-v1'
        LEFT JOIN alerts a ON a.result=r.id
        WHERE t.agency=? GROUP BY t.kind ORDER BY count DESC""",(agency,))
    base["by_risk"] = many(db,"""SELECT r.level AS risk, count(*) AS count
        FROM transactions t JOIN results r ON t.id=r.tx AND r.model='baseline-v1'
        WHERE t.agency=? GROUP BY r.level ORDER BY count DESC""",(agency,))
    base["by_day"] = many(db,"""SELECT substr(t.occurred,1,10) AS day, count(*) AS total,
        count(a.id) AS alerts, round(coalesce(sum(t.cents),0)/100.0, 2) AS volume
        FROM transactions t LEFT JOIN results r ON t.id=r.tx AND r.model='baseline-v1'
        LEFT JOIN alerts a ON a.result=r.id
        WHERE t.agency=? GROUP BY day ORDER BY day LIMIT 14""",(agency,))
    base["by_day_type"] = many(db,"""SELECT substr(t.occurred,1,10) AS day, t.kind AS type,
        count(*) AS count, round(coalesce(sum(t.cents),0)/100.0, 2) AS volume, count(a.id) AS alerts
        FROM transactions t LEFT JOIN results r ON t.id=r.tx AND r.model='baseline-v1'
        LEFT JOIN alerts a ON a.result=r.id
        WHERE t.agency=? GROUP BY day, t.kind ORDER BY day""",(agency,))
    base["by_status"] = many(db,"SELECT status,count(*) AS count FROM ("+ALERT+") GROUP BY status",(agency,))
    base["top_accounts"] = many(db,"""SELECT a.number AS account, count(t.id) AS operations,
        round(coalesce(sum(t.cents),0)/100.0, 2) AS volume, count(al.id) AS alerts
        FROM accounts a JOIN transactions t ON (t.source=a.id OR t.target=a.id)
        LEFT JOIN results r ON r.tx=t.id AND r.model='baseline-v1'
        LEFT JOIN alerts al ON al.result=r.id
        WHERE a.agency=? GROUP BY a.id ORDER BY operations DESC, a.number LIMIT 10""",(agency,))
    try:
        base["dataset"] = find_paysim_file().name
    except FileNotFoundError:
        base["dataset"] = None
    return base


@app.get("/api/dashboard")
def dashboard(user=Depends(current)):
    with connection() as db:
        return statistics(db,user["agency"])


@app.get("/api/reports")
def report(user=manager):
    with connection() as db:
        return {"agency":user["agency"],**statistics(db,user["agency"])}


@app.post("/api/assistant/messages")
def ask(body:Question,user=investigator):
    with connection() as db:
        match=re.search(r"\b(?:TX|PS)-[\w-]+",body.question,re.I)
        acc_match=re.search(r"\b[CM]\d{4,}\b",body.question,re.I)
        ref=body.transaction_id or (match.group() if match else None)

        # Build factual SQLite context for Gemini + fallback deterministic answer
        stats=statistics(db,user["agency"])
        recent_alerts=[decode_record(r) for r in many(db,ALERT+" ORDER BY r.score DESC,a.id DESC LIMIT 6",(user["agency"],))]
        prior_history=many(db,"SELECT question,answer FROM exchanges WHERE author=? ORDER BY id DESC LIMIT 4",(user["id"],))
        context={
            "investigator":{"name":user["name"],"role":user["role"],"agency":user["agency"]},
            "agency_summary":{
                "transactions":stats["transactions"],
                "analyzed":stats["analyzed"],
                "alerts":stats["alerts"],
                "flagged_amount_mad":round(stats["flagged_amount"],2),
                "by_type":stats["by_type"],
                "by_risk":stats["by_risk"],
                "by_status":stats["by_status"],
                "top_accounts":stats["top_accounts"][:5],
            },
            "top_open_alerts":recent_alerts,
        }

        if ref:
            row=db.execute(TX+" AND t.ref=?",(user["agency"],ref)).fetchone()
            if row is None:
                fallback,ref="Transaction introuvable dans les données accessibles.",None
                context["queried_transaction"]=None
            else:
                tx_dict=decode_record(dict(row))
                context["queried_transaction"]=tx_dict
                if row["score"] is None:
                    fallback=f"{ref} : analyse en attente."
                else:
                    reasons=", ".join(tx_dict["reasons"]) or "aucun indicateur déclenché"
                    fallback=f"{ref} ({row['type']} · {row['amount']:,.2f} MAD) : score {row['score']}/100, niveau {row['risk']}. Émetteur {row['source']} → Bénéficiaire {row['target']}. Indices : {reasons}."
        elif acc_match:
            acc=acc_match.group().upper()
            rows=[decode_record(r) for r in many(db,TX+" AND (s.number=? OR d.number=?) ORDER BY t.occurred DESC LIMIT 200",(user["agency"],acc,acc))]
            if not rows:
                fallback,ref=f"Aucune opération trouvée pour le compte {acc}.",None
                context["queried_account"]=None
            else:
                inc=sum(r["amount"] for r in rows if r["target"]==acc)
                out=sum(r["amount"] for r in rows if r["source"]==acc)
                flg=sum(1 for r in rows if (r["score"] or 0)>=75)
                context["queried_account"]={
                    "account":acc,"total_operations":len(rows),
                    "incoming_mad":round(inc,2),"outgoing_mad":round(out,2),
                    "high_risk_operations":flg,"sample_operations":rows[:10],
                }
                fallback=f"Compte {acc} : {len(rows)} opération(s) liée(s) · Flux entrants : {inc:,.2f} MAD · Flux sortants : {out:,.2f} MAD · Opérations à risque élevé : {flg}."
                ref=acc
        elif any(word in body.question.lower() for word in ("alerte","synthèse","résumé","type","stat")):
            fallback=f"{stats['alerts']} alertes détectées sur {stats['analyzed']} opérations analysées (volume signalé : {stats['flagged_amount']:,.2f} MAD)."
            ref="dashboard"
        else:
            fallback="Précisez un identifiant de transaction (PS-… / TX-…), un compte (ex. C985934102) ou demandez une synthèse des alertes."

        llm_result=None
        if not (ref is None and (match or acc_match)):
            llm_result=generate_fraud_answer(body.question,context,prior_history)
        if llm_result:
            answer,model_used=llm_result
            mode=f"gemini ({model_used})"
        else:
            answer,mode=fallback,"structured"

        db.execute("INSERT INTO exchanges(author,question,answer,reference) VALUES (?,?,?,?)",(user["id"],body.question,answer,ref))
        return {"answer":answer,"reference":ref,"mode":mode}


@app.get("/api/assistant/history")
def exchanges(user=investigator):
    with connection() as db:
        return many(db,"SELECT * FROM exchanges WHERE author=? ORDER BY id DESC LIMIT 100",(user["id"],))

