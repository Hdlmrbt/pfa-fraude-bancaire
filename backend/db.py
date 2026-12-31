import hashlib
import hmac
import os
import secrets
import sqlite3
from contextlib import contextmanager
from pathlib import Path

ROOT = Path(__file__).resolve().parent
WORKFLOW_DB = ROOT.parent / "data" / "workflow.sqlite3"
DEFAULT_DB = ROOT.parent / "data" / "scamtrace.sqlite3"


def default_db_path() -> Path:
    if os.environ.get("SCAMTRACE_DB"):
        return Path(os.environ["SCAMTRACE_DB"])
    return WORKFLOW_DB if WORKFLOW_DB.exists() else DEFAULT_DB


@contextmanager
def connection():
    path = default_db_path()
    path.parent.mkdir(parents=True, exist_ok=True)
    db = sqlite3.connect(path, timeout=15)
    db.row_factory = sqlite3.Row
    db.execute("PRAGMA foreign_keys=ON")
    try:
        with db:
            yield db
    finally:
        db.close()


def init_db():
    with connection() as db:
        db.executescript((ROOT / "schema.sql").read_text(encoding="utf-8"))
        cols = {r["name"] for r in db.execute("PRAGMA table_info(transactions)")}
        for col in ("old_org_cents", "new_org_cents", "old_dst_cents", "new_dst_cents"):
            if col not in cols:
                db.execute(f"ALTER TABLE transactions ADD COLUMN {col} INTEGER")


def hash_password(password, salt=None):
    salt = salt or secrets.token_hex(16)
    key = hashlib.pbkdf2_hmac("sha256", password.encode(), bytes.fromhex(salt), 600_000)
    return salt + ":" + key.hex()


def check_password(password, encoded):
    return hmac.compare_digest(hash_password(password, encoded.split(":")[0]), encoded)


def audit(db, user, action):
    db.execute("INSERT INTO audit(author,action) VALUES (?,?)", (user, action))


if __name__ == "__main__":
    from getpass import getpass
    init_db()
    email = input("Administrator email: ").strip().lower()
    agency = input("Agency code: ").strip()
    password = getpass("Password (12+ characters): ")
    if not email or not agency or not 12 <= len(password) <= 256:
        raise SystemExit("Email, agency and a password of 12–256 characters required.")
    with connection() as db:
        db.execute("BEGIN IMMEDIATE")
        if db.execute("SELECT 1 FROM users LIMIT 1").fetchone():
            raise SystemExit("Already initialized. Use the authenticated user-management API.")
        db.execute("INSERT INTO users(email,name,password_hash,role,agency) VALUES (?,?,?,'admin',?)",
                   (email, "Administrateur", hash_password(password), agency))

