"""Create or reset the admin account (there is no public sign-up).

Usage:
    python -m scripts.create_admin --username admin --password 'S3cure-Pass!'
    python -m scripts.create_admin --if-missing      # uses ADMIN_USERNAME / ADMIN_PASSWORD env vars

start.sh runs the --if-missing form on every boot, so on hosts without a shell (Render free tier)
the admin is created automatically from environment variables, and an existing password is never overwritten.
"""

import argparse
import asyncio
import getpass
import os
import sys

from sqlalchemy import select

from app.core.db import SessionLocal, engine
from app.core.security import hash_password
from app.models import Admin


async def upsert_admin(username: str, password: str, if_missing: bool = False) -> str:
    username = username.strip().lower()
    async with SessionLocal() as db:
        admin = await db.scalar(select(Admin).where(Admin.username == username))
        if admin is not None and if_missing:
            await engine.dispose()
            return "already exists (unchanged)"
        if admin is None:
            db.add(Admin(username=username, password_hash=hash_password(password)))
            action = "created"
        else:
            admin.password_hash = hash_password(password)
            action = "password reset"
        await db.commit()
    await engine.dispose()
    return action


def main() -> None:
    parser = argparse.ArgumentParser(description="Create or reset the TravelBuddy admin")
    parser.add_argument("--username", default=os.getenv("ADMIN_USERNAME", "admin"))
    parser.add_argument("--password", default=os.getenv("ADMIN_PASSWORD"))
    parser.add_argument("--if-missing", action="store_true", help="only create; never reset an existing password")
    args = parser.parse_args()
    if args.if_missing and not args.password:
        print("ADMIN_PASSWORD not set; skipping admin bootstrap.")
        return
    password = args.password or getpass.getpass("Admin password (min 8 chars): ")
    if len(password) < 8:
        sys.exit("Password must be at least 8 characters")
    action = asyncio.run(upsert_admin(args.username, password, args.if_missing))
    print(f"Admin '{args.username.lower()}' {action}.")


if __name__ == "__main__":
    main()
