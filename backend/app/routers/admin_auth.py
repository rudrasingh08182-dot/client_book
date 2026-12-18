"""
Admin authentication.

* NO registration endpoint exists. Admin accounts are created only by
  scripts/create_admins.py (service role, run by the owner).
* Login = username + password. The username is mapped server-side to a
  Supabase Auth account through public.admin_users; the internal login
  e-mail is never sent to the browser.
* Every failure returns the same generic message.
"""
import random
import time

from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import BaseModel, Field

from app.core import ratelimit
from app.core.auth import get_service_client, get_supabase_client, require_admin

router = APIRouter(prefix="/admin", tags=["Admin Auth"])

GENERIC_ERROR = "Invalid username or password"


class AdminLoginRequest(BaseModel):
    username: str = Field(min_length=1, max_length=64)
    password: str = Field(min_length=1, max_length=256)


class AdminSession(BaseModel):
    access_token: str
    refresh_token: str
    expires_in: int
    username: str


def _fail(key: str, started: float):
    ratelimit.record_failure(key)
    # keep failed responses ~equally slow so "unknown user" is not distinguishable
    elapsed = time.time() - started
    time.sleep(max(0.0, random.uniform(0.5, 0.8) - elapsed))
    raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail=GENERIC_ERROR)


@router.post("/login", response_model=AdminSession)
def admin_login(payload: AdminLoginRequest, request: Request):
    started = time.time()
    username = payload.username.strip().lower()
    ip = request.client.host if request.client else "unknown"
    key = f"{ip}|{username}"

    ratelimit.check(key)

    try:
        svc = get_service_client()
        row = (
            svc.table("admin_users")
            .select("user_id, username")
            .eq("username", username)
            .limit(1)
            .execute()
        )
        if not row.data:
            _fail(key, started)

        admin_user_id = row.data[0]["user_id"]
        auth_user = svc.auth.admin.get_user_by_id(admin_user_id)
        email = auth_user.user.email if auth_user and auth_user.user else None
        if not email:
            _fail(key, started)

        # separate throw-away anon client: signing in on it touches nothing else
        result = get_supabase_client().auth.sign_in_with_password(
            {"email": email, "password": payload.password}
        )
        session = result.session
        if not session or not result.user or str(result.user.id) != str(admin_user_id):
            _fail(key, started)
    except HTTPException:
        raise
    except Exception:
        _fail(key, started)

    ratelimit.reset(key)
    return AdminSession(
        access_token=session.access_token,
        refresh_token=session.refresh_token,
        expires_in=session.expires_in,
        username=row.data[0]["username"],
    )


@router.get("/me")
def admin_me(admin: dict = Depends(require_admin)):
    """Used by the frontend to confirm - server side - that the session is an admin."""
    return {"user_id": admin["id"], "username": admin["username"], "is_admin": True}
