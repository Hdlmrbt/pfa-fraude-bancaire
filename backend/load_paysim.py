"""Load a representative slice of the local PaySim CSV into SQLite and optionally run detection."""
import csv
import io
from pathlib import Path

from .db import audit, connection, init_db
from .investigation import detect, import_csv

DATA_DIR = Path(__file__).resolve().parents[1] / "data"
CANDIDATES = ["paysim dataset.csv", "paysim.csv"]
HUB_ACCOUNTS = {
    "C985934102", "C1286084959", "C248609774", "C665576141", "C1590550415",
    "C2083562754", "C977993101", "C1360767589", "C410033330", "C803116137",
    "C904300960", "C1013511446",
}


def find_paysim_file() -> Path:
    for name in CANDIDATES:
        candidate = DATA_DIR / name
        if candidate.is_file():
            return candidate
    for candidate in sorted(DATA_DIR.glob("*.csv")):
        return candidate
    raise FileNotFoundError("Aucun fichier CSV PaySim trouvé dans data/.")


def extract_paysim_slice(csv_path: Path, limit: int = 5000, max_step: int = 168) -> str:
    """Select active account networks, fraud cases, and representative traffic across steps 1..max_step."""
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
