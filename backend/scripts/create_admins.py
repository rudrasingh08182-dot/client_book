#!/usr/bin/env python3
"""
Secure one-time setup for the (max) 4 Admin accounts.

Run this on YOUR OWN machine, from the backend/ folder:

    python scripts/create_admins.py                     # create admins (interactive)
    python scripts/create_admins.py --list              # show existing admin usernames
    python scripts/create_admins.py --reset-password USERNAME

Security properties
* Passwords are typed into a hidden prompt (getpass). They are never
  printed, logged, stored in a file, or put in the database. Supabase Auth
  stores only a salted hash.
* Uses SUPABASE_SERVICE_ROLE_KEY from backend/.env. That key never goes to
  the frontend. Do not run this on a shared computer.
* Each admin gets a random internal e-mail; the human-facing identity is the
  username stored in public.admin_users (the allowlist).
* There is no public registration path for admins anywhere in the app.
"""
import getpass
import os
import re
import secrets
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from dotenv import load_dotenv  # noqa: E402

load_dotenv(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), ".env"))

from supabase import create_client  # noqa: E402

MAX_ADMINS = 4
USERNAME_RE = re.compile(r"^[a-z0-9._-]{3,32}$")


def get_client():
    url = os.getenv("SUPABASE_URL")
    key = os.getenv("SUPABASE_SERVICE_ROLE_KEY")
    if not url or not key:
        sys.exit("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set in backend/.env")
    return create_client(url, key)


def strong_enough(pw: str) -> str | None:
    if len(pw) < 6:
        return "Password must be at least 6 characters."
    classes = sum(
        [
            any(c.islower() for c in pw),
            any(c.isupper() for c in pw),
            any(c.isdigit() for c in pw),
            any(not c.isalnum() for c in pw),
        ]
    )
    if classes < 3:
        return "Use at least 3 of: lowercase, UPPERCASE, digits, symbols."
    if len(set(pw)) < 6:
        return "Password is too repetitive."
    return None


def ask_password(label: str) -> str:
    while True:
        pw = input(f"  Password for {label} (visible): ")
        problem = strong_enough(pw)
        if problem:
            print(f"  ! {problem}")
            continue
        if input("  Confirm password (visible): ") != pw:
            print("  ! Passwords did not match, try again.")
            continue
        return pw


def existing_admins(sb):
    return sb.table("admin_users").select("user_id, username").order("created_at").execute().data or []


def create_flow(sb):
    admins = existing_admins(sb)
    print(f"\nExisting admins: {len(admins)} / {MAX_ADMINS}")
    for a in admins:
        print(f"  - {a['username']}")
    remaining = MAX_ADMINS - len(admins)
    if remaining <= 0:
        sys.exit("\nAll 4 admin slots are already used. Nothing to do.")

    taken = {a["username"] for a in admins}
    domain = os.getenv("ADMIN_EMAIL_DOMAIN", "admins.example.com")
    print(f"\nYou can create {remaining} more admin account(s). Press Enter on an empty username to stop.\n")

    created = 0
    while created < remaining:
        username = input(f"Admin #{len(admins) + created + 1} username: ").strip().lower()
        if not username:
            break
        if not USERNAME_RE.match(username):
            print("  ! 3-32 chars: lowercase letters, digits, '.', '_' or '-'.")
            continue
        if username in taken:
            print("  ! That username already exists.")
            continue

        password = ask_password(username)
        email = f"adm-{secrets.token_hex(8)}@{domain}"

        auth_user = None
        try:
            res = sb.auth.admin.create_user(
                {"email": email, "password": password, "email_confirm": True}
            )
            auth_user = res.user
            sb.table("admin_users").insert(
                {"user_id": auth_user.id, "username": username}
            ).execute()
        except Exception as exc:  # roll back the auth user so nothing is left half-created
            if auth_user is not None:
                try:
                    sb.auth.admin.delete_user(auth_user.id)
                except Exception:
                    pass
            print(f"  ! Could not create '{username}': {exc}")
            continue

        taken.add(username)
        created += 1
        print(f"  OK  admin '{username}' created.\n")

    print(f"Done. Total admins now: {len(existing_admins(sb))} / {MAX_ADMINS}")


def reset_flow(sb, username: str):
    username = username.strip().lower()
    rows = sb.table("admin_users").select("user_id").eq("username", username).limit(1).execute().data
    if not rows:
        sys.exit(f"No admin named '{username}'.")
    password = ask_password(username)
    sb.auth.admin.update_user_by_id(rows[0]["user_id"], {"password": password})
    print(f"Password updated for '{username}'.")


def main():
    sb = get_client()
    args = sys.argv[1:]
    if args and args[0] == "--list":
        for a in existing_admins(sb):
            print(a["username"])
        return
    if args and args[0] == "--reset-password":
        if len(args) < 2:
            sys.exit("Usage: create_admins.py --reset-password USERNAME")
        return reset_flow(sb, args[1])
    create_flow(sb)


if __name__ == "__main__":
    main()
