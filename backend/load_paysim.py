"""Load a representative slice of PaySim (local CSV or embedded seed) into SQLite and bootstrap demo workspace."""
import csv
import gzip
import io
import os
from pathlib import Path

from .db import audit, connection, init_db
from .investigation import detect, import_csv

BACKEND_DIR = Path(__file__).resolve().parent
DATA_DIR = BACKEND_DIR.parent / "data"
EMBEDDED_SEED = BACKEND_DIR / "paysim_seed.csv.gz"
CANDIDATES = ["paysim dataset.csv", "paysim.csv"]
HUB_ACCOUNTS = {
    "C985934102", "C1286084959", "C248609774", "C665576141", "C1590550415",
    "C2083562754", "C977993101", "C1360767589", "C410033330", "C803116137",
    "C904300960", "C1013511446",
}

# PBKDF2-SHA256 hashes of the shared team demo accounts (agency TEST) so teammates share identical test logins
TEAM_DEMO_USERS = [
    ("admin@scamtrace.test", "Administration", "47f62ccd05233481fa42f5bb1943f03a:20712928a0f20ccc70a70fb0fe34ad9d725a9847ff2ad01351b1d524cf7040ea", "admin", "TEST"),
    ("analyst@scamtrace.test", "Analyste", "89bde9134aa756fa71d675912583be20:eb8688322c2ce21abaaa721045f557f1a44d64f5738c2d2fe66861f0af01a771", "analyst", "TEST"),
    ("manager@scamtrace.test", "Responsable", "04833dd9902488bce41747ed2043ee1c:9f39c1dbb515485048dfc51cd9b00f25ed03b4ce363c1300c691e947dee7ccf0", "manager", "TEST"),
]


def find_paysim_file() -> Path:
    for name in CANDIDATES:
        candidate = DATA_DIR / name
        if candidate.is_file():
            return candidate
    for candidate in sorted(DATA_DIR.glob("*.csv")):
        return candidate
    if EMBEDDED_SEED.is_file():
        return EMBEDDED_SEED
    raise FileNotFoundError("Aucun fichier CSV PaySim trouvé dans data/.")


def extract_paysim_slice(csv_path: Path, limit: int = 5000, max_step: int = 168) -> str:
    """Select active account networks, fraud cases, and representative traffic across steps 1..max_step."""
    if csv_path.suffix == ".gz":
        raw = gzip.decompress(csv_path.read_bytes()).decode("utf-8")
        if limit >= 5000:
            return raw
        lines = raw.splitlines(keepends=True)
        return "".join(lines[: limit + 1])

    limit = max(100, min(limit, 25000))
    fraud_quota = min(350, limit // 5)
    hub_quota = min(1200, limit // 2)
    selected = []
    frauds = 0
    hubs = 0

    with csv_path.open("r", encoding="utf-8", newline="") as handle:
        reader = csv.DictReader(handle)
        fieldnames = reader.fieldnames
        if not fieldnames or not {"step", "nameOrig", "nameDest", "type", "amount"} <= set(fieldnames):
            raise ValueError(f"{csv_path.name} n'est pas un fichier PaySim valide.")

        for idx, row in enumerate(reader):
            step = int(row["step"])
            if step > max_step:
                break
            amt = float(row["amount"])
            if amt <= 0:
                continue
            is_fraud = row.get("isFraud") == "1"
            is_hub = row["nameOrig"] in HUB_ACCOUNTS or row["nameDest"] in HUB_ACCOUNTS

            take = False
            if is_fraud and frauds < fraud_quota:
                take = True
                frauds += 1
            elif is_hub and hubs < hub_quota:
                take = True
                hubs += 1
            elif len(selected) < limit and idx % 350 == 0:
                take = True

            if take:
                selected.append(row)
                if len(selected) >= limit and frauds >= min(150, fraud_quota) and hubs >= min(400, hub_quota):
                    break

    selected = selected[:limit]
    buf = io.StringIO(newline="")
    writer = csv.DictWriter(buf, fieldnames=fieldnames)
    writer.writeheader()
    writer.writerows(selected)
    return buf.getvalue()


def load_into_db(db, user: dict, limit: int = 5000, run_detect: bool = False) -> dict:
    csv_path = find_paysim_file()
    raw_slice = extract_paysim_slice(csv_path, limit=limit)
    result = import_csv(db, raw_slice, user)
    audit(db, user["id"], f"import.paysim {csv_path.name} ({result['inserted']})")
    out = {**result, "file": csv_path.name}
    if run_detect:
        det = detect(db, user["agency"])
        audit(db, user["id"], f"detection {det['analyzed']}")
        out.update(det)
    return out


def bootstrap_workspace_if_empty():
    """Auto-seed shared team accounts and PaySim slice on fresh git clone when SCAMTRACE_DB is not overridden."""
    if os.environ.get("SCAMTRACE_DB"):
        return
    with connection() as db:
        has_user = db.execute("SELECT 1 FROM users LIMIT 1").fetchone()
        if not has_user:
            for email, name, pw_hash, role, agency in TEAM_DEMO_USERS:
                db.execute(
                    "INSERT INTO users(email,name,password_hash,role,agency) VALUES (?,?,?,?,?)",
                    (email, name, pw_hash, role, agency),
                )
        has_tx = db.execute("SELECT 1 FROM transactions LIMIT 1").fetchone()
        if not has_tx:
            admin = db.execute(
                "SELECT id,email,name,role,agency,active FROM users WHERE role='admin' AND active=1 ORDER BY id LIMIT 1"
            ).fetchone()
            if admin:
                try:
                    load_into_db(db, dict(admin), limit=5000, run_detect=True)
                except FileNotFoundError:
                    pass


def main():
    init_db()
    with connection() as db:
        admin = db.execute("SELECT id,email,name,role,agency,active FROM users WHERE role='admin' AND active=1 ORDER BY id LIMIT 1").fetchone()
        if not admin:
            raise SystemExit("Aucun administrateur actif dans la base SQLite.")
        summary = load_into_db(db, dict(admin), limit=5000, run_detect=True)
    print(f"PaySim chargé depuis {summary['file']} : {summary['inserted']} transactions insérées, "
          f"{summary['duplicates']} doublons, {summary['analyzed']} analysées, {summary['alerts_created']} alertes créées.")


if __name__ == "__main__":
    main()
