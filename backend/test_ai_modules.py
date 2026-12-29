"""Tests unitaires et d'intégration pour les modules IA, graphes, temporel et assistant RAG."""

import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import httpx

from backend.api import app
from backend.db import connection, hash_password, init_db
from src.graph_analysis import analyze_graph_patterns


class GraphPatternsTest(unittest.TestCase):
    def test_detects_all_five_suspicious_structures(self):
        edges = [
            # Concentration vers H + Redistribution H -> X, H -> Y
            {"id": "T1", "source": "A", "target": "H", "amount": 1000, "date": "2026-01-01T09:00:00Z"},
            {"id": "T2", "source": "B", "target": "H", "amount": 2000, "date": "2026-01-01T09:01:00Z"},
            {"id": "T3", "source": "H", "target": "X", "amount": 1500, "date": "2026-01-01T09:02:00Z"},
            {"id": "T4", "source": "H", "target": "Y", "amount": 1400, "date": "2026-01-01T09:03:00Z"},
            # Chaîne + Cycle chronologique : X -> Z -> W -> H (revient vers H)
            {"id": "T5", "source": "X", "target": "Z", "amount": 1400, "date": "2026-01-01T09:04:00Z"},
            {"id": "T6", "source": "Z", "target": "W", "amount": 1300, "date": "2026-01-01T09:05:00Z"},
            {"id": "T7", "source": "W", "target": "H", "amount": 1200, "date": "2026-01-01T09:06:00Z"},
            # Interactions répétitives A -> B (3 fois)
            {"id": "R1", "source": "A", "target": "B", "amount": 100, "date": "2026-01-01T10:00:00Z"},
            {"id": "R2", "source": "A", "target": "B", "amount": 100, "date": "2026-01-01T10:05:00Z"},
            {"id": "R3", "source": "A", "target": "B", "amount": 100, "date": "2026-01-01T10:10:00Z"},
        ]
        res = analyze_graph_patterns(edges)
        types = {p["type"] for p in res["patterns"]}
        self.assertIn("CONCENTRATION", types)
        self.assertIn("REDISTRIBUTION", types)
        self.assertIn("CYCLE", types)
        self.assertIn("CHAINE", types)
        self.assertIn("REPETITION", types)


class ExtendedPlatformFlowTest(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.enterContext(patch.dict(os.environ, {"SCAMTRACE_DB": str(Path(tmp.name) / "ai_test.db")}))
        init_db()
        self.password = "local-test-passphrase"
        with connection() as db:
            for email, role, agency in [
                ("admin", "admin", "AG1"),
                ("analyst", "analyst", "AG1"),
                ("manager", "manager", "AG1"),
            ]:
                db.execute(
                    "INSERT INTO users(email,name,password_hash,role,agency) VALUES (?,?,?,?,?)",
                    (email, email, hash_password(self.password), role, agency),
                )
        self.http = await self.enterAsyncContext(
            httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test")
        )
        self.auth = {}
        for name in ["admin", "analyst", "manager"]:
            res = await self.http.post("/api/auth/login", json={"email": name, "password": self.password})
            self.auth[name] = {"Authorization": "Bearer " + res.json()["access_token"]}

    async def test_graph_timeline_assistant_and_dashboard_extensions(self):
        admin, analyst = self.auth["admin"], self.auth["analyst"]
        raw = (
            "id,source,target,amount,type,date\n"
            "TX-1,A,H,100,TRANSFER,2026-01-01T09:01:00Z\n"
            "TX-2,B,H,200,TRANSFER,2026-01-01T09:02:00Z\n"
            "TX-3,H,X,60000,TRANSFER,2026-01-01T09:03:00Z\n"
            "TX-4,X,A,55000,TRANSFER,2026-01-01T09:04:00Z\n"
        )
        self.assertEqual((await self.http.post("/api/imports", content=raw, headers=admin)).status_code, 201)
        det = (await self.http.post("/api/detections", headers=analyst)).json()
        self.assertEqual(det["analyzed"], 4)

        # Dashboard enrichi
        dash = (await self.http.get("/api/dashboard", headers=analyst)).json()
        self.assertIn("by_risk", dash)
        self.assertIn("by_type", dash)
        self.assertIn("by_day", dash)

        # Graphe + motifs structurels (concentration / redistribution sur H)
        g = (await self.http.get("/api/accounts/H/graph", headers=analyst)).json()
        self.assertIn("patterns", g)
        pat_types = {p["type"] for p in g["patterns"]}
        self.assertIn("CONCENTRATION", pat_types)
        self.assertIn("REDISTRIBUTION", pat_types)

        # Indicateurs temporels
        tl = (await self.http.get("/api/accounts/H/timeline", headers=analyst)).json()
        self.assertEqual(tl["metrics"]["in_count"], 2)
        self.assertEqual(tl["metrics"]["out_count"], 1)

        # Assistant IA (F10.1, F10.2, F10.3, F10.5, F10.6 + anti-hallucination)
        r_tx = (await self.http.post("/api/assistant/messages", json={"question": "Pourquoi TX-3 ?"}, headers=analyst)).json()
        self.assertEqual(r_tx["reference"], "TX-3")
        r_acc = (await self.http.post("/api/assistant/messages", json={"question": "Analyse le compte H"}, headers=analyst)).json()
        self.assertEqual(r_acc["reference"], "account:H")
        r_tmp = (await self.http.post("/api/assistant/messages", json={"question": "Activité sur les dernières 24 heures ?"}, headers=analyst)).json()
        self.assertEqual(r_tmp["reference"], "timeline")
        r_exp = (await self.http.post("/api/assistant/messages", json={"question": "Explique comment le score SHAP fonctionne"}, headers=analyst)).json()
        self.assertEqual(r_exp["reference"], "methodology")
        r_miss = (await self.http.post("/api/assistant/messages", json={"question": "Pourquoi TX-999999 ?"}, headers=analyst)).json()
        self.assertIsNone(r_miss["reference"])

        # Endpoint /api/models
        mod = (await self.http.get("/api/models", headers=analyst)).json()
        self.assertIn("baseline-v1", mod["active_models"])
