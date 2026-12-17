"""Create three staff accounts in an empty, explicitly selected local test database."""
import os
import secrets
from pathlib import Path

from .db import connection, hash_password, init_db


def main():
    if not os.environ.get("SCAMTRACE_DB"):
        raise SystemExit("Set SCAMTRACE_DB to a new test database first.")
    path = Path(os.environ["SCAMTRACE_DB"]).resolve()
    credentials = path.with_suffix(".logins.txt")
    init_db()
    with connection() as db:
        db.execute("BEGIN IMMEDIATE")
        if db.execute("SELECT 1 FROM users LIMIT 1").fetchone():
            raise SystemExit("Database already contains users. Existing logins are unchanged.")
        lines = []
        for role, name in [("admin","Administration"), ("analyst","Analyste"), ("manager","Responsable")]:
            email = f"{role}@scamtrace.test"
            password = secrets.token_urlsafe(18)
            db.execute("INSERT INTO users(email,name,password_hash,role,agency) VALUES (?,?,?,?,?)",
                       (email,name,hash_password(password),role,"TEST"))
            lines.append(f"{role}   {email}   {password}")
        with credentials.open("x", encoding="utf-8") as output:
            output.write("\n".join(lines)+"\n")
    print(f"Local test logins: {credentials}")


if __name__ == "__main__":
    main()

