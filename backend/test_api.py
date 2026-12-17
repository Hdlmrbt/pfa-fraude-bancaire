import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import httpx

from backend.api import app
from backend.db import connection, hash_password, init_db


class InvestigationFlow(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.enterContext(patch.dict(os.environ, {"SCAMTRACE_DB": str(Path(tmp.name)/"test.db")}))
        init_db()
        self.password = "local-test-passphrase"
        with connection() as db:
            for email,role,agency in [("admin","admin","A"),("analyst","analyst","A"),("manager","manager","A"),("other","manager","B")]:
                db.execute("INSERT INTO users(email,name,password_hash,role,agency) VALUES (?,?,?,?,?)",
                           (email,email,hash_password(self.password),role,agency))
        self.http = await self.enterAsyncContext(httpx.AsyncClient(transport=httpx.ASGITransport(app=app),base_url="http://test"))
        self.auth = {}
        for name in ["admin","analyst","manager","other"]:
            res=await self.http.post("/api/auth/login",json={"email":name,"password":self.password})
            self.auth[name]={"Authorization":"Bearer "+res.json()["access_token"]}

    async def test_import_to_decision(self):
        admin,analyst,manager,other=(self.auth[k] for k in ("admin","analyst","manager","other"))
        raw = ("id,source,target,amount,type,date\n"
               "TX-1,A,H,100,TRANSFER,2026-01-01T09:01:00Z\n"
               "TX-2,B,H,200,TRANSFER,2026-01-01T09:02:00Z\n"
               "TX-3,H,X,60000,TRANSFER,2026-01-01T09:03:00Z\n"
               "TX-4,X,Y,60000,TRANSFER,2025-12-31T18:00:00Z")
        self.assertEqual((await self.http.get("/api/dashboard")).status_code,401)
        self.assertEqual((await self.http.post("/api/imports",content=raw,headers=analyst)).status_code,403)
        bad=await self.http.post("/api/imports",content=raw+"\nBROKEN",headers=admin)
        self.assertEqual(bad.status_code,422)
        self.assertEqual((await self.http.get("/api/dashboard",headers=admin)).json()["transactions"],0)
        self.assertEqual((await self.http.post("/api/imports",content=raw,headers=admin)).json()["inserted"],4)
        self.assertEqual((await self.http.post("/api/imports",content=raw,headers=admin)).json()["duplicates"],4)
        summary=(await self.http.post("/api/detections",headers=analyst)).json()
        self.assertEqual(summary["alerts_created"],1)
        self.assertEqual((await self.http.post("/api/detections",headers=analyst)).json()["analyzed"],0)
        self.assertEqual((await self.http.get("/api/transactions/TX-4",headers=analyst)).json()["score"],40)
        self.assertEqual(len((await self.http.get("/api/accounts/H/graph",headers=analyst)).json()["edges"]),3)
        alerts=(await self.http.get("/api/alerts",headers=analyst)).json()
        self.assertEqual(alerts[0]["score"],85)
        path=f"/api/alerts/{alerts[0]['id']}"
        inspect={"status":"EN_COURS","expected_status":"NOUVELLE","observation":"Vérification des transferts"}
        confirm={"status":"CONFIRMEE","expected_status":"EN_COURS","observation":"Dossier vérifié"}
        self.assertEqual((await self.http.patch(path,json=inspect,headers=analyst)).status_code,200)
        self.assertEqual((await self.http.patch(path,json=inspect,headers=analyst)).status_code,409)
        self.assertEqual((await self.http.patch(path,json=confirm,headers=analyst)).status_code,403)
        self.assertEqual((await self.http.patch(path,json=confirm,headers=other)).status_code,404)
        self.assertEqual((await self.http.patch(path,json=confirm,headers=manager)).json()["status"],"CONFIRMEE")
        close={"status":"CLOTUREE","expected_status":"CONFIRMEE","observation":"Dossier clos"}
        self.assertEqual((await self.http.patch(path,json=close,headers=manager)).status_code,200)
        history=(await self.http.get(path+"/history",headers=analyst)).json()
        self.assertEqual([x["status"] for x in history],["NOUVELLE","EN_COURS","CONFIRMEE","CLOTUREE"])
        self.assertEqual(len((await self.http.get("/api/notifications",headers=manager)).json()),1)
        self.assertEqual((await self.http.get("/api/reports",headers=other)).json()["transactions"],0)
        question={"question":"Pourquoi TX-3 ?"}
        self.assertEqual((await self.http.post("/api/assistant/messages",json=question,headers=manager)).json()["reference"],"TX-3")
        self.assertIsNone((await self.http.post("/api/assistant/messages",json=question,headers=other)).json()["reference"])
        await self.http.post("/api/auth/logout",headers=manager)
        self.assertEqual((await self.http.get("/api/auth/me",headers=manager)).status_code,401)

